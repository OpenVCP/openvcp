//! OpenRC service inventory and controlled lifecycle operations.
use serde_json::{json, Value};
use std::{io, path::Path, process::Command};

const SERVICES: &[(&str, &str)] = &[
    ("openvcp-manager", "OpenVCP Manager"),
    ("openvcp-agent", "OpenVCP Agent"),
    ("openvcp-driver", "OpenVCP Engine driver"),
    ("openvcp-nginx", "OpenVCP Console"),
];
const ACTIONS: &[&str] = &["start", "stop", "restart", "reload"];

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, "unsupported service operation")
}
fn service(name: &str) -> Option<&'static str> {
    SERVICES
        .iter()
        .find(|(id, _)| *id == name)
        .map(|(_, label)| *label)
}
fn command(binary: &str, args: &[&str]) -> io::Result<(bool, String)> {
    let path = [format!("/sbin/{binary}"), format!("/usr/sbin/{binary}")]
        .into_iter()
        .find(|candidate| Path::new(candidate).is_file())
        .ok_or_else(invalid)?;
    let output = Command::new(path)
        .env_clear()
        .env("LC_ALL", "C")
        .args(args)
        .output()?;
    Ok((
        output.status.success(),
        String::from_utf8_lossy(&output.stdout).trim().to_owned(),
    ))
}
fn status(name: &str) -> io::Result<&'static str> {
    if service(name).is_none() {
        return Err(invalid());
    }
    let (active, _) = command("rc-service", &[name, "status"])?;
    Ok(if active { "active" } else { "inactive" })
}
pub fn inventory() -> io::Result<Value> {
    let data = SERVICES
        .iter()
        .map(|(name, label)| json!({"id":name,"name":name,"component":label,"active":status(name).unwrap_or("unknown"),"enabled":"unknown","result":"openrc"}))
        .collect::<Vec<_>>();
    Ok(json!({"data":data}))
}
pub fn action(name: &str, operation: &str) -> io::Result<Value> {
    if service(name).is_none() || !ACTIONS.contains(&operation) {
        return Err(invalid());
    }
    let (ok, output) = command("rc-service", &[name, operation])?;
    if !ok {
        return Err(io::Error::other(output));
    }
    Ok(
        json!({"message":format!("Service {operation} executed"),"active":status(name)?,"detail":output}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_openrc_allowlist_is_accepted() {
        assert_eq!(service("openvcp-manager"), Some("OpenVCP Manager"));
        assert!(service("sshd").is_none());
        assert!(ACTIONS.contains(&"restart"));
        assert!(!ACTIONS.contains(&"enable"));
    }
}
