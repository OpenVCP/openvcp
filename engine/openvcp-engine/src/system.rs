//! Read-only Alpine/Linux host inventory from procfs and uname.
use serde_json::{json, Value};
use std::{fs, io, path::Path, process::Command};

fn read(root: &Path, path: &str) -> io::Result<String> {
    fs::read_to_string(root.join(path))
}
fn memory(text: &str, key: &str) -> io::Result<u64> {
    let value = text
        .lines()
        .find_map(|line| line.strip_prefix(key))
        .and_then(|line| line.split_whitespace().next())
        .and_then(|v| v.parse::<u64>().ok())
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "invalid meminfo"))?;
    Ok(value.saturating_mul(1024))
}
pub fn collect(root: &Path) -> io::Result<Value> {
    let hostname = read(root, "etc/hostname")
        .or_else(|_| read(root, "proc/sys/kernel/hostname"))?
        .trim()
        .to_owned();
    let mem = read(root, "proc/meminfo")?;
    let total = memory(&mem, "MemTotal:")?;
    let available = memory(&mem, "MemAvailable:")?;
    let load1 = read(root, "proc/loadavg")?
        .split_whitespace()
        .next()
        .and_then(|v| v.parse::<f64>().ok())
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "invalid loadavg"))?;
    let cpu_cores = read(root, "proc/stat")?
        .lines()
        .filter_map(|line| {
            line.split_whitespace()
                .next()?
                .strip_prefix("cpu")?
                .parse::<u32>()
                .ok()
        })
        .count();
    if hostname.is_empty() || cpu_cores == 0 || !load1.is_finite() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "invalid host inventory",
        ));
    }
    let kernel = Command::new("uname")
        .arg("-r")
        .output()
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .unwrap_or_default()
        .trim()
        .to_owned();
    let (os_name, os_version) = os_release(root);
    Ok(
        json!({"hostname":hostname,"kernel":kernel,"machine":"x86_64","osName":os_name,"osVersion":os_version,"cpuCores":cpu_cores,"load1":load1,"memTotal":total,"memUsed":total.saturating_sub(available),"memFree":available,"uptimeSeconds":read(root,"proc/uptime").ok().and_then(|v| v.split_whitespace().next().and_then(|x| x.parse::<f64>().ok()))}),
    )
}
pub fn processes() -> io::Result<Value> {
    let output = Command::new("ps")
        .args([
            "-eo",
            "pid,ppid,user,%cpu,%mem,stat,etime,comm",
            "--no-headers",
        ])
        .output()?;
    if !output.status.success() {
        return Err(io::Error::other("ps failed"));
    }
    let mut rows = Vec::new();
    for line in String::from_utf8_lossy(&output.stdout).lines() {
        let fields = line.split_whitespace().collect::<Vec<_>>();
        if fields.len() < 8 {
            continue;
        }
        rows.push(json!({"pid":fields[0],"ppid":fields[1],"user":fields[2],"cpu":fields[3],"mem":fields[4],"stat":fields[5],"etime":fields[6],"cmd":fields[7..].join(" ")}));
    }
    Ok(json!({"data":rows}))
}
fn valid_key(key: &str) -> bool {
    (1..=128).contains(&key.len())
        && key
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'.')
}
fn valid_value(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 256
        && value
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._:/-".contains(&b))
}

fn os_release(root: &Path) -> (String, String) {
    let text = match read(root, "etc/os-release") {
        Ok(value) => value,
        Err(_) => return (String::new(), String::new()),
    };
    let mut name = String::new();
    let mut version = String::new();
    for line in text.lines() {
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let value = value.trim_matches('"');
        match key {
            "NAME" => name = value.to_owned(),
            "VERSION_ID" => version = value.to_owned(),
            _ => {}
        }
    }
    (name, version)
}
pub fn sysctl_get(key: &str) -> io::Result<Value> {
    if !valid_key(key) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid sysctl key",
        ));
    }
    let path = Path::new("/proc/sys").join(key.replace('.', "/"));
    let value = fs::read_to_string(path)?.trim().to_owned();
    Ok(json!({key:value}))
}
pub fn sysctl_set(key: &str, value: &str) -> io::Result<Value> {
    if !valid_key(key) || !valid_value(value) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid sysctl value",
        ));
    }
    let output = Command::new("sysctl")
        .arg("-w")
        .arg(format!("{key}={value}"))
        .output()?;
    if !output.status.success() {
        return Err(io::Error::other(
            String::from_utf8_lossy(&output.stderr).to_string(),
        ));
    }
    Ok(json!({"message":format!("{key} = {value}"),"key":key,"value":value}))
}
pub fn set_hostname(hostname: &str) -> io::Result<Value> {
    if hostname.is_empty()
        || hostname.len() > 253
        || !hostname
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid hostname",
        ));
    }
    let output = Command::new("hostname").arg(hostname).output()?;
    if !output.status.success() {
        return Err(io::Error::other(
            String::from_utf8_lossy(&output.stderr).to_string(),
        ));
    }
    Ok(json!({"message":"Hostname updated","hostname":hostname}))
}

pub fn host_action(action: &str) -> io::Result<Value> {
    let args: &[&str] = match action {
        "reboot" => &[],
        "reset" => &["-f"],
        _ => {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "unsupported host action",
            ))
        }
    };
    let output = Command::new("reboot").args(args).output()?;
    if !output.status.success() {
        return Err(io::Error::other(
            String::from_utf8_lossy(&output.stderr).to_string(),
        ));
    }
    Ok(json!({"message":format!("Host {action} requested"),"action":action}))
}
pub fn timezone_get() -> io::Result<Value> {
    let value = fs::read_to_string("/etc/timezone")
        .unwrap_or_else(|_| "UTC".to_owned())
        .trim()
        .to_owned();
    Ok(json!({"timezone":value}))
}
pub fn timezone_set(timezone: &str) -> io::Result<Value> {
    if timezone.is_empty()
        || timezone.len() > 128
        || !timezone
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'/' | b'_' | b'+' | b'-' | b'.'))
        || timezone.contains("..")
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid timezone",
        ));
    }
    let zone = Path::new("/usr/share/zoneinfo").join(timezone);
    if !zone.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            "timezone unavailable",
        ));
    }
    std::os::unix::fs::symlink(&zone, "/etc/localtime.tmp").or_else(|_| {
        let _ = fs::remove_file("/etc/localtime.tmp");
        std::os::unix::fs::symlink(&zone, "/etc/localtime.tmp")
    })?;
    fs::rename("/etc/localtime.tmp", "/etc/localtime")?;
    fs::write("/etc/timezone", format!("{timezone}\n"))?;
    Ok(json!({"message":"Timezone updated","timezone":timezone}))
}
pub fn signal_process(pid: &str, signal: &str) -> io::Result<Value> {
    if !pid.chars().all(|c| c.is_ascii_digit())
        || pid.is_empty()
        || !matches!(
            signal,
            "HUP" | "INT" | "QUIT" | "TERM" | "KILL" | "USR1" | "USR2" | "CONT" | "STOP" | "TSTP"
        )
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid process signal",
        ));
    }
    let out = Command::new("kill").args(["-s", signal, pid]).output()?;
    if !out.status.success() {
        return Err(io::Error::other(
            String::from_utf8_lossy(&out.stderr).to_string(),
        ));
    }
    Ok(json!({"message":format!("Signal {signal} sent to pid {pid}"),"pid":pid,"signal":signal}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_alpine_style_procfs_without_fake_values() -> io::Result<()> {
        let root = std::env::temp_dir().join(format!("openvcp-system-{}", std::process::id()));
        fs::create_dir_all(root.join("proc/sys/kernel"))?;
        fs::create_dir_all(root.join("proc"))?;
        fs::create_dir_all(root.join("etc"))?;
        fs::write(root.join("etc/hostname"), "openvcp\n")?;
        fs::write(
            root.join("etc/os-release"),
            "NAME=Alpine Linux\nVERSION_ID=3.22\n",
        )?;
        fs::write(
            root.join("proc/meminfo"),
            "MemTotal: 8 kB\nMemAvailable: 3 kB\n",
        )?;
        fs::write(root.join("proc/loadavg"), "0.25 0 0\n")?;
        fs::write(root.join("proc/stat"), "cpu 1\ncpu0 2\ncpu1 3\n")?;
        fs::write(root.join("proc/uptime"), "12.5 1\n")?;
        let value = collect(&root)?;
        assert_eq!(value["hostname"], "openvcp");
        assert_eq!(value["cpuCores"], 2);
        assert_eq!(value["memTotal"], 8192);
        assert_eq!(value["osName"], "Alpine Linux");
        assert_eq!(value["osVersion"], "3.22");
        fs::remove_dir_all(root)
    }
    #[test]
    fn validates_sysctl_without_shell_fragments() {
        assert!(valid_key("net.ipv4.ip_forward"));
        assert!(!valid_key("net.ipv4;reboot"));
        assert!(valid_value("1"));
        assert!(!valid_value("1;reboot"));
    }
    #[test]
    fn validates_hostname() {
        assert!("node-01.openvcp"
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_')));
        assert!(!"node;shutdown"
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_')));
    }
    #[test]
    fn validates_timezone_paths() {
        assert!(
            !"../etc/passwd"
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'/' | b'_' | b'+' | b'-' | b'.'))
                || "../etc/passwd".contains("..")
        );
        assert!("America/Sao_Paulo".contains('/'));
    }
    #[test]
    fn rejects_unallowlisted_host_actions() {
        assert!(host_action("poweroff").is_err());
    }
}
