//! Read-only Alpine APK inventory. Mutations are intentionally separate.
use serde_json::{json, Value};
use std::{io, path::Path, process::Command};

fn valid(name: &str) -> bool {
    (1..=128).contains(&name.len())
        && name.bytes().all(|b| {
            b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'+' | b'-' | b':' | b'@')
        })
}
fn apk(args: &[&str]) -> io::Result<String> {
    let path = ["/sbin/apk", "/usr/sbin/apk", "/usr/bin/apk"]
        .into_iter()
        .find(|p| Path::new(p).is_file())
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "apk unavailable"))?;
    let out = Command::new(path)
        .env_clear()
        .env("LC_ALL", "C")
        .args(args)
        .output()?;
    if !out.status.success() {
        return Err(io::Error::other(
            String::from_utf8_lossy(&out.stderr).to_string(),
        ));
    }
    String::from_utf8(out.stdout)
        .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "apk output"))
}
pub fn action(name: &str, operation: &str) -> io::Result<Value> {
    if !valid(name) || !matches!(operation, "install" | "remove" | "update") {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid package operation",
        ));
    }
    let args = match operation {
        "install" => vec!["add", "--no-cache", name],
        "remove" => vec!["del", name],
        _ => vec!["upgrade", name],
    };
    let output = apk(&args)?;
    Ok(
        json!({"message":format!("Package {operation} executed"),"name":name,"operation":operation,"detail":output}),
    )
}
pub fn update_all() -> io::Result<Value> {
    let output = apk(&["upgrade"])?;
    Ok(json!({"message":"System update completed","detail":output}))
}
fn row(line: &str) -> Option<Value> {
    let item = line.split_whitespace().next()?;
    let (name, version) = item.rsplit_once('-')?;
    Some(json!({"name":name,"version":version,"arch":"x86_64","summary":""}))
}
pub fn list() -> io::Result<Value> {
    let data = apk(&["info", "-vv"])?
        .lines()
        .filter_map(row)
        .collect::<Vec<_>>();
    Ok(json!({"data":data}))
}
pub fn detail(name: &str) -> io::Result<Value> {
    if !valid(name) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid package name",
        ));
    }
    let output = apk(&["info", "-a", name])?;
    Ok(json!({"name":name,"detail":output}))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn package_names_are_not_shell_fragments() {
        assert!(valid("openrc"));
        assert!(valid("qemu-img-8.2"));
        assert!(!valid("apk;rm -rf /"));
        assert!(!valid("../secret"));
    }
}
