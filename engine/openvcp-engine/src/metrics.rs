//! Local host gauges in Prometheus text format, without an Incus connection.
use serde_json::json;
use std::{fs, io, path::Path};

fn invalid() -> io::Error {
    io::Error::new(
        io::ErrorKind::InvalidData,
        "invalid or incomplete procfs counters",
    )
}

fn memory(text: &str, key: &str) -> io::Result<u64> {
    let mut fields = text
        .lines()
        .find_map(|line| line.strip_prefix(key))
        .ok_or_else(invalid)?
        .split_whitespace();
    let n = fields
        .next()
        .and_then(|s| s.parse::<u64>().ok())
        .ok_or_else(invalid)?;
    if fields.next() != Some("kB") || fields.next().is_some() {
        return Err(invalid());
    }
    n.checked_mul(1024).ok_or_else(invalid)
}

fn render(host: &str, mem: &str, stat: &str, load: &str) -> io::Result<String> {
    let host = host.trim();
    if host.is_empty() || host.chars().any(char::is_control) {
        return Err(invalid());
    }
    let host = host.replace('\\', "\\\\").replace('"', "\\\"");
    let total = memory(mem, "MemTotal:")?;
    let available = memory(mem, "MemAvailable:")?;
    let used = total.checked_sub(available).ok_or_else(invalid)?;
    let cpus = stat
        .lines()
        .filter_map(|s| {
            s.split_whitespace()
                .next()?
                .strip_prefix("cpu")?
                .parse::<u32>()
                .ok()
        })
        .count();
    let load = load
        .split_whitespace()
        .next()
        .and_then(|s| s.parse::<f64>().ok())
        .ok_or_else(invalid)?;
    if cpus == 0 || total == 0 || !load.is_finite() || load < 0.0 {
        return Err(invalid());
    }
    let mut output = String::new();
    for (key, value) in [
        ("cpu_cores_total", cpus.to_string()),
        ("memory_bytes", total.to_string()),
        ("memory_used_bytes", used.to_string()),
        ("load1", load.to_string()),
    ] {
        output.push_str(&format!("# TYPE openvcp_host_{key} gauge\nopenvcp_host_{key}{{host=\"{host}\",node=\"{host}\"}} {value}\n"));
    }
    Ok(output)
}

/// Structured host sample consumed by the Go Manager. This is intentionally
/// derived from the same procfs sample as the Prometheus renderer so the two
/// APIs cannot report different CPU or memory values.
pub fn collect_json(root: &Path) -> io::Result<serde_json::Value> {
    let read = |path: &str| fs::read_to_string(root.join(path));
    let host = read("sys/kernel/hostname")?;
    let host = host.trim();
    if host.is_empty() || host.chars().any(char::is_control) {
        return Err(invalid());
    }
    let mem = read("meminfo")?;
    let total = memory(&mem, "MemTotal:")?;
    let available = memory(&mem, "MemAvailable:")?;
    let used = total.checked_sub(available).ok_or_else(invalid)?;
    let cpus = read("stat")?
        .lines()
        .filter_map(|line| {
            line.split_whitespace()
                .next()?
                .strip_prefix("cpu")?
                .parse::<u32>()
                .ok()
        })
        .count();
    let load = read("loadavg")?
        .split_whitespace()
        .next()
        .and_then(|value| value.parse::<f64>().ok())
        .ok_or_else(invalid)?;
    if cpus == 0 || total == 0 || !load.is_finite() || load < 0.0 {
        return Err(invalid());
    }
    Ok(json!({
        "host": host,
        "cpuCores": cpus,
        "memoryTotalBytes": total,
        "memoryAvailableBytes": available,
        "memoryUsedBytes": used,
        "load1": load
    }))
}

pub fn collect(root: &Path) -> io::Result<String> {
    let read = |path: &str| fs::read_to_string(root.join(path));
    render(
        &read("sys/kernel/hostname")?,
        &read("meminfo")?,
        &read("stat")?,
        &read("loadavg")?,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    const MEM: &str = "MemTotal: 8 kB\nMemAvailable: 3 kB\n";
    #[test]
    fn counts_logical_cpus_and_converts_kib() {
        let output = render("node-a\n", MEM, "cpu 1\ncpu0 2\ncpu2 3\nintr 9", "0.25 0 0").unwrap();
        assert!(
            output.contains("openvcp_host_cpu_cores_total{host=\"node-a\",node=\"node-a\"} 2\n")
        );
        assert!(output
            .contains("openvcp_host_memory_used_bytes{host=\"node-a\",node=\"node-a\"} 5120\n"));
    }
    #[test]
    fn rejects_invalid_samples() {
        for data in [
            "",
            "MemTotal: 1 kB",
            "MemTotal: 1 kB\nMemAvailable: 2 kB",
            "MemTotal: 5 MB\nMemAvailable: 2 kB",
        ] {
            assert!(render("a", data, "cpu0 1", "1").is_err());
        }
        assert!(render("a", MEM, "cpu0 1", "NaN").is_err());
        assert!(render("a", MEM, "cpu 1", "0").is_err());
    }

    #[test]
    fn structured_sample_uses_the_same_procfs_values() -> io::Result<()> {
        let root = std::env::temp_dir().join(format!("openvcp-metrics-{}", std::process::id()));
        fs::create_dir_all(root.join("sys/kernel"))?;
        fs::write(root.join("sys/kernel/hostname"), "node-a\n")?;
        fs::write(root.join("meminfo"), MEM)?;
        fs::write(root.join("stat"), "cpu 1\ncpu0 2\ncpu1 3\n")?;
        fs::write(root.join("loadavg"), "0.25 0 0\n")?;
        let value = collect_json(&root)?;
        assert_eq!(value["host"], "node-a");
        assert_eq!(value["cpuCores"], 2);
        assert_eq!(value["memoryTotalBytes"], 8192);
        assert_eq!(value["memoryUsedBytes"], 5120);
        fs::remove_dir_all(root)
    }
}
