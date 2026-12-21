use serde_json::{json, Value};
use std::{io, path::Path, process::Command};

fn run(bin: &str, args: &[&str]) -> io::Result<Vec<Vec<String>>> {
    if !Path::new(bin).is_file() {
        return Err(io::Error::new(io::ErrorKind::NotFound, "zfs unavailable"));
    }
    let out = Command::new(bin)
        .env_clear()
        .env("LC_ALL", "C")
        .args(args)
        .output()?;
    if !out.status.success() {
        return Err(io::Error::other("zfs command failed"));
    }
    Ok(String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter(|l| !l.trim().is_empty())
        .map(|l| l.split('\t').map(str::to_owned).collect())
        .collect())
}
pub fn pools() -> io::Result<Value> {
    let rows = run(
        "/sbin/zpool",
        &["list", "-H", "-o", "name,size,alloc,free,health,capacity"],
    )?;
    Ok(
        json!({"data":rows.into_iter().filter_map(|r|if r.len()>=5{Some(json!({"name":r[0],"size":r[1],"allocated":r[2],"free":r[3],"health":r[4],"capacity":r.get(5)}))}else{None}).collect::<Vec<_>>()}),
    )
}
pub fn datasets() -> io::Result<Value> {
    let rows = run(
        "/sbin/zfs",
        &["list", "-H", "-o", "name,used,avail,refer,mountpoint"],
    )?;
    Ok(
        json!({"data":rows.into_iter().filter_map(|r|if r.len()>=4{Some(json!({"name":r[0],"used":r[1],"avail":r[2],"referenced":r[3],"mountpoint":r.get(4)}))}else{None}).collect::<Vec<_>>()}),
    )
}
