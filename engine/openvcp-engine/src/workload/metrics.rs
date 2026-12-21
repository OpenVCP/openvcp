//! Native workload metrics from procfs and cgroups v2.
use serde_json::{json, Map, Value};
use std::{fs, io, path::Path};

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "invalid workload metrics")
}

fn workload_pid(driver: &str, name: &str) -> io::Result<i32> {
    #[cfg(feature = "lxc")]
    if driver == "container" {
        use std::ffi::{c_char, CString};
        extern "C" {
            fn openvcp_lxc_init_pid(name: *const c_char) -> i32;
        }
        let id = CString::new(name).map_err(|_| invalid())?;
        let pid = unsafe { openvcp_lxc_init_pid(id.as_ptr()) };
        return if pid > 0 {
            Ok(pid)
        } else {
            Err(io::Error::new(
                io::ErrorKind::NotFound,
                "container init unavailable",
            ))
        };
    }
    if driver != "machine" {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "driver unavailable",
        ));
    }
    let needle = format!("/run/openvcp/qmp/{name}.sock");
    for entry in fs::read_dir("/proc")? {
        let entry = entry?;
        let pid = entry.file_name().to_string_lossy().parse::<i32>().ok();
        let Some(pid) = pid else { continue };
        let cmdline = fs::read(entry.path().join("cmdline")).unwrap_or_default();
        if cmdline
            .windows(needle.len())
            .any(|part| part == needle.as_bytes())
        {
            return Ok(pid);
        }
    }
    Err(io::Error::new(
        io::ErrorKind::NotFound,
        "machine process unavailable",
    ))
}

fn cgroup_path(pid: i32) -> io::Result<std::path::PathBuf> {
    let text = fs::read_to_string(format!("/proc/{pid}/cgroup"))?;
    let relative = text
        .lines()
        .find_map(|line| line.strip_prefix("0::"))
        .ok_or_else(invalid)?;
    if relative.contains("..") || relative.contains('\0') {
        return Err(invalid());
    }
    Ok(Path::new("/sys/fs/cgroup").join(relative.trim_start_matches('/')))
}

fn value(path: &Path, key: &str) -> io::Result<u64> {
    let text = fs::read_to_string(path)?;
    text.lines()
        .find_map(|line| {
            let mut fields = line.split_whitespace();
            (fields.next()? == key)
                .then(|| fields.next()?.parse().ok())
                .flatten()
        })
        .ok_or_else(invalid)
}

fn memory_limit(path: &Path) -> u64 {
    fs::read_to_string(path.join("memory.max"))
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .unwrap_or(0)
}

fn io_bytes(path: &Path) -> u64 {
    fs::read_to_string(path.join("io.stat"))
        .ok()
        .map(|text| {
            text.lines()
                .flat_map(|line| line.split_whitespace().skip(1))
                .filter_map(|field| {
                    field
                        .strip_prefix("rbytes=")
                        .or_else(|| field.strip_prefix("wbytes="))
                        .and_then(|v| v.parse::<u64>().ok())
                })
                .sum()
        })
        .unwrap_or(0)
}

fn network(pid: i32) -> Map<String, Value> {
    let mut result = Map::new();
    let Ok(text) = fs::read_to_string(format!("/proc/{pid}/net/dev")) else {
        return result;
    };
    for line in text.lines().skip(2) {
        let Some((name, counters)) = line.split_once(':') else {
            continue;
        };
        let fields = counters.split_whitespace().collect::<Vec<_>>();
        if fields.len() < 9 || name.trim() == "lo" {
            continue;
        }
        let rx = fields[0].parse::<u64>().unwrap_or(0);
        let tx = fields[8].parse::<u64>().unwrap_or(0);
        result.insert(
            name.trim().to_owned(),
            json!({"counters":{"bytesReceived":rx,"bytesSent":tx}}),
        );
    }
    result
}

pub(crate) fn collect(driver: &str, name: &str) -> io::Result<Value> {
    let pid = workload_pid(driver, name)?;
    let cgroup = cgroup_path(pid)?;
    let usage_usec = value(&cgroup.join("cpu.stat"), "usage_usec").unwrap_or(0);
    let memory_usage = fs::read_to_string(cgroup.join("memory.current"))
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .unwrap_or(0);
    Ok(json!({
        "pid": pid,
        "cpu": {"usageNanoseconds": usage_usec.saturating_mul(1000)},
        "memory": {"usageBytes": memory_usage, "limitBytes": memory_limit(&cgroup)},
        "disk": {"io": {"usageBytes": io_bytes(&cgroup), "totalBytes": 0}},
        "network": network(pid)
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    fn metric_module_is_native_only() {
        assert!(!cfg!(target_os = "windows"));
    }
}
