use serde_json::{json, Value};
use std::{io, path::Path, process::Command};

pub fn command(args: &[&str]) -> io::Result<Value> {
    let bin = ["/usr/bin/ceph", "/usr/sbin/ceph"]
        .into_iter()
        .find(|p| Path::new(p).is_file())
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "ceph unavailable"))?;
    let output = Command::new(bin)
        .env_clear()
        .env("LC_ALL", "C")
        .args(["-f", "json"])
        .args(args)
        .output()?;
    if !output.status.success() {
        return Err(io::Error::other("ceph command failed"));
    }
    let data: Value = serde_json::from_slice(&output.stdout)
        .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "invalid ceph json"))?;
    Ok(json!({"data":data}))
}
