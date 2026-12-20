//! Read-only v1 projection of the local Linux block tree.
use serde_json::{json, Value};
use std::{io, path::Path, process::Command};

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "invalid block inventory")
}

fn device(node: &Value) -> io::Result<Value> {
    let text = |field: &str| node[field].as_str().unwrap_or_default();
    let name = node["name"]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or_else(invalid)?;
    let size = node["size"].as_u64().ok_or_else(invalid)?;
    let kind = node["type"].as_str().ok_or_else(invalid)?;
    let children = match node.get("children") {
        None => Vec::new(),
        Some(value) => value
            .as_array()
            .ok_or_else(invalid)?
            .iter()
            .map(device)
            .collect::<io::Result<Vec<_>>>()?,
    };
    if !node["mountpoints"].is_array() {
        return Err(invalid());
    }
    Ok(json!({
        "name":name, "kname":text("kname"), "type":kind, "size":size,
        "fstype":text("fstype"), "mountpoints":node["mountpoints"],
        "parent":text("pkname"), "model":text("model"),
        "rota":node["rota"].as_bool().unwrap_or(false),
        "uuid":text("uuid"), "label":text("label"), "children":children
    }))
}

// Block mutations are never exposed. Protect an entire tree when even one
// child is mounted, has a signature, or belongs to the installed boot disk.
fn reason(row: &Value) -> Option<&'static str> {
    if row["name"] == "vda" || row["kname"] == "vda" {
        return Some("boot-device");
    }
    if row["mountpoints"].as_array()?.iter().any(|v| !v.is_null()) {
        return Some("mounted");
    }
    if let Some(reason) = row["children"].as_array()?.iter().find_map(reason) {
        return Some(reason);
    }
    if row["fstype"] != "" || row["uuid"] != "" || row["label"] != "" {
        return Some("signature");
    }
    if !row["children"].as_array()?.is_empty() {
        return Some("in-use");
    }
    None
}
fn protect(row: &mut Value, why: &str) {
    row["protected"] = json!(true);
    row["protectionReason"] = json!(why);
    if let Some(children) = row["children"].as_array_mut() {
        for child in children {
            protect(child, why);
        }
    }
}

fn project(root: &Value) -> io::Result<Value> {
    let mut rows = Vec::new();
    let mut total = 0u64;
    for node in root["blockdevices"].as_array().ok_or_else(invalid)? {
        if matches!(node["type"].as_str(), Some("loop" | "rom")) {
            continue;
        }
        let mut row = device(node)?;
        let why = reason(&row).unwrap_or("unverified");
        protect(&mut row, why);
        total = total
            .checked_add(row["size"].as_u64().ok_or_else(invalid)?)
            .ok_or_else(invalid)?;
        rows.push(row);
    }
    Ok(json!({"summary":{"disks":rows.len(),"totalBytes":total},"data":rows}))
}

pub fn collect() -> io::Result<Value> {
    let binary = ["/usr/bin/lsblk", "/bin/lsblk"]
        .into_iter()
        .find(|p| Path::new(p).is_file())
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "lsblk unavailable"))?;
    // Never forward request parameters or the Manager's environment.
    let output = Command::new(binary)
        .env_clear()
        .env("LC_ALL", "C")
        .args([
            "-J",
            "-b",
            "-o",
            "NAME,KNAME,TYPE,SIZE,FSTYPE,MOUNTPOINTS,PKNAME,MODEL,ROTA,UUID,LABEL",
        ])
        .output()?;
    if !output.status.success() || output.stdout.len() > 8 * 1024 * 1024 {
        return Err(invalid());
    }
    project(&serde_json::from_slice(&output.stdout)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preserves_partitions_without_double_counting() {
        let result=project(&json!({"blockdevices":[{"type":"loop"},{"type":"rom"},
         {"type":"disk","name":"vda","size":4294967296u64,"mountpoints":[null],"rota":true,
          "children":[{"type":"part","name":"vda1","size":1024,"mountpoints":["/state"],"pkname":"vda"}]}]})).unwrap();
        assert_eq!(
            result["summary"],
            json!({"disks":1,"totalBytes":4294967296u64})
        );
        let part = &result["data"][0]["children"][0];
        assert_eq!(part["parent"], "vda");
        assert_eq!(part["children"], json!([]));
        assert_eq!(part["mountpoints"], json!(["/state"]));
        assert_eq!(part["uuid"], "");
        assert_eq!(part["protectionReason"], "boot-device");
    }
    #[test]
    fn propagates_mounts_and_defaults_to_denial() {
        let report = project(&json!({"blockdevices":[
            {"name":"sda","type":"disk","size":42,"mountpoints":[null],"children":[
                {"name":"sda2","type":"part","size":21,"mountpoints":["/state"]}]},
            {"name":"sdb","type":"disk","size":42,"mountpoints":[null]}]}))
        .unwrap();
        assert_eq!(report["data"][0]["protectionReason"], "mounted");
        assert_eq!(report["data"][1]["protectionReason"], "unverified");
        assert_eq!(report["data"][1]["protected"], true);
    }
    #[test]
    fn rejects_partial_or_overflowing_reports() {
        assert!(project(&json!({})).is_err());
        assert!(project(&json!({"blockdevices":[{"type":"disk"}]})).is_err());
        let d = json!({"name":"sda","type":"disk","size":u64::MAX,"mountpoints":[null]});
        assert!(project(&json!({"blockdevices":[d,d]})).is_err());
    }
}
