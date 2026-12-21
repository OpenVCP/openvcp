//! Explicit storage-driver capability declarations.
use serde_json::{json, Value};
use std::{
    fs::{self, OpenOptions},
    io,
    os::unix::fs::{MetadataExt, OpenOptionsExt},
    path::Path,
};

const POOLS: &str = "/var/lib/openvcp/pools";

fn valid(raw: &str) -> bool {
    (1..=63).contains(&raw.len())
        && raw.as_bytes().first().is_some_and(u8::is_ascii_lowercase)
        && raw
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, "invalid storage volume")
}
fn volume_path(pool: &str, name: &str) -> io::Result<std::path::PathBuf> {
    if !valid(pool) || !valid(name) {
        return Err(invalid());
    }
    let root = Path::new(POOLS).join(pool);
    if !root.is_dir() {
        return Err(io::Error::new(io::ErrorKind::NotFound, "pool not found"));
    }
    let volumes = root.join("volumes");
    fs::create_dir_all(&volumes)?;
    Ok(volumes.join(name).with_extension("raw"))
}

pub fn volumes(pool: &str) -> io::Result<Value> {
    if !valid(pool) {
        return Err(invalid());
    }
    let root = Path::new(POOLS).join(pool).join("volumes");
    if !root.is_dir() {
        return Ok(json!({"data":[]}));
    }
    let mut data = Vec::new();
    for entry in fs::read_dir(root)? {
        let entry = entry?;
        let path = entry.path();
        if path.extension().and_then(|v| v.to_str()) != Some("raw") {
            continue;
        }
        let name = path
            .file_stem()
            .and_then(|v| v.to_str())
            .ok_or_else(invalid)?;
        let meta = entry.metadata()?;
        data.push(
            json!({"name":name,"pool":pool,"driver":"dir","sizeBytes":meta.len(),"sparse":true}),
        );
    }
    data.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    Ok(json!({"data":data}))
}
pub fn volume_info(pool: &str, name: &str) -> io::Result<Value> {
    let path = volume_path(pool, name)?;
    let meta = fs::metadata(path)?;
    Ok(json!({"name":name,"pool":pool,"driver":"dir","sizeBytes":meta.len(),"sparse":true}))
}
pub fn volume_create(pool: &str, name: &str, size: u64) -> io::Result<()> {
    if !(16..=1_048_576).contains(&size) {
        return Err(invalid());
    }
    let path = volume_path(pool, name)?;
    let file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(path)?;
    file.set_len(size << 20)?;
    file.sync_all()
}
pub fn volume_delete(pool: &str, name: &str) -> io::Result<()> {
    let path = volume_path(pool, name)?;
    fs::remove_file(path)
}

pub fn volume_resize(pool: &str, name: &str, size: u64) -> io::Result<()> {
    if !(16..=1_048_576).contains(&size) {
        return Err(invalid());
    }
    let path = volume_path(pool, name)?;
    let file = OpenOptions::new().write(true).open(&path)?;
    let meta = file.metadata()?;
    if !meta.is_file() || meta.uid() != 0 || meta.mode() & 0o077 != 0 {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "volume ownership or mode is unsafe",
        ));
    }
    let current = meta.len();
    let requested = size << 20;
    if requested < current {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "volume shrink is not supported",
        ));
    }
    if requested == current {
        return Ok(());
    }
    file.set_len(requested)?;
    file.sync_all()
}

pub fn capabilities() -> Value {
    json!({"drivers":[
        {"name":"dir","type":"local","capabilities":{"snapshot":false,"clone":false,"resize":true,"shared":false,"thin":false,"migration":false,"backup":false,"encryption":false}},
        {"name":"lvm-thin","type":"local","capabilities":{"snapshot":true,"clone":true,"resize":true,"shared":false,"thin":true,"migration":false,"backup":false,"encryption":false}},
        {"name":"nfs","type":"shared","capabilities":{"snapshot":false,"clone":false,"resize":false,"shared":true,"thin":false,"migration":true,"backup":true,"encryption":false}},
        {"name":"ceph-rbd","type":"distributed","capabilities":{"snapshot":true,"clone":true,"resize":true,"shared":true,"thin":true,"migration":true,"backup":true,"encryption":true}}
    ]})
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn volume_names_and_sizes_are_strict() {
        assert!(valid("pool-1"));
        assert!(!valid("../pool"));
        assert!(!valid("Pool"));
        assert!(!valid("a/b"));
        assert!(volume_create("pool", "vol", 15).is_err());
        assert!(volume_create("pool", "vol", 1_048_577).is_err());
    }

    #[test]
    fn capabilities_are_explicit_and_not_fabricated() {
        let value = capabilities();
        let drivers = value["drivers"].as_array().unwrap();
        assert_eq!(drivers.len(), 4);
        assert_eq!(drivers[0]["name"], "dir");
        assert_eq!(drivers[0]["capabilities"]["snapshot"], false);
        assert_eq!(drivers[0]["capabilities"]["resize"], true);
        assert_eq!(drivers[3]["name"], "ceph-rbd");
    }
}
