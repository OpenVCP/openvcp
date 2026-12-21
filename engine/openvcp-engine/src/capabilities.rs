//! Compute-node capability discovery for Manager enrollment.
use serde_json::{json, Value};
use std::{fs, io, os::unix::fs::FileTypeExt, path::Path};

fn memory(text: &str) -> u64 {
    text.lines()
        .find_map(|l| l.strip_prefix("MemTotal:"))
        .and_then(|v| v.split_whitespace().next())
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0)
        .saturating_mul(1024)
}
pub fn collect(root: &Path) -> io::Result<Value> {
    let stat = fs::read_to_string(root.join("proc/stat"))?;
    let cpus = stat
        .lines()
        .filter_map(|l| {
            l.split_whitespace()
                .next()?
                .strip_prefix("cpu")?
                .parse::<u32>()
                .ok()
        })
        .count();
    let mem = memory(&fs::read_to_string(root.join("proc/meminfo"))?);
    let kvm = fs::metadata(root.join("dev/kvm"))
        .map(|m| m.file_type().is_char_device())
        .unwrap_or(false);
    let namespaces = ["user", "net", "pid", "mnt", "uts", "ipc", "cgroup"]
        .iter()
        .all(|n| root.join("proc/self/ns").join(n).exists());
    let cgroups = fs::read_to_string(root.join("sys/fs/cgroup/cgroup.controllers"))
        .map(|v| {
            ["cpu", "memory", "pids"]
                .iter()
                .all(|n| v.split_whitespace().any(|x| x == *n))
        })
        .unwrap_or(false);
    if cpus == 0 || mem == 0 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "incomplete node capabilities",
        ));
    }
    Ok(
        json!({"cpuCores":cpus,"memoryBytes":mem,"kvm":kvm,"lxc":namespaces && cgroups,"namespaces":namespaces,"cgroupsV2":cgroups,"architecture":"x86_64","libc":"musl-compatible"}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn discovers_capabilities_without_fabricating_kvm() -> io::Result<()> {
        let root = std::env::temp_dir().join(format!("openvcp-cap-{}", std::process::id()));
        fs::create_dir_all(root.join("proc/self/ns"))?;
        fs::create_dir_all(root.join("sys/fs/cgroup"))?;
        fs::create_dir_all(root.join("dev"))?;
        fs::write(root.join("proc/stat"), "cpu0 1\ncpu1 2\n")?;
        fs::write(root.join("proc/meminfo"), "MemTotal: 8 kB\n")?;
        fs::write(
            root.join("sys/fs/cgroup/cgroup.controllers"),
            "cpu memory pids\n",
        )?;
        let v = collect(&root)?;
        assert_eq!(v["cpuCores"], 2);
        assert_eq!(v["kvm"], false);
        assert_eq!(v["cgroupsV2"], true);
        fs::remove_dir_all(root)
    }
}
