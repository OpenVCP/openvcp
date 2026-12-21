//! Read-only inventory of images installed in the appliance image store.
use serde_json::{json, Value};
use std::{fs, io, os::unix::fs::MetadataExt, path::Path};

const STORE: &str = "/usr/share/openvcp/images";
const MACHINES: &str = "/var/lib/openvcp/machines";

fn valid(name: &str) -> bool {
    (1..=63).contains(&name.len())
        && name.as_bytes().first().is_some_and(u8::is_ascii_lowercase)
        && name
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

pub fn list(filter: Option<&str>) -> io::Result<Value> {
    if let Some(filter) = filter.filter(|v| !v.is_empty()) {
        if filter != "machine" && filter != "virtual-machine" {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "unsupported image type",
            ));
        }
    }
    let root = Path::new(STORE);
    if !root.is_dir() {
        return Ok(json!({"data":[]}));
    }
    let mut data = Vec::new();
    for entry in fs::read_dir(root)? {
        let entry = entry?;
        let path = entry.path();
        let name = entry
            .file_name()
            .into_string()
            .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "invalid image name"))?;
        if !path.is_dir() || !valid(&name) {
            continue;
        }
        let kernel = path.join("kernel");
        let initrd = path.join("initrd");
        let km = fs::symlink_metadata(&kernel);
        let im = fs::symlink_metadata(&initrd);
        let safe =
            |m: &fs::Metadata| m.uid() == 0 && m.is_file() && m.len() > 0 && m.mode() & 0o022 == 0;
        if !km.as_ref().is_ok_and(safe) || !im.as_ref().is_ok_and(safe) {
            continue;
        }
        if filter.is_some_and(|v| v != "machine" && v != "virtual-machine") {
            continue;
        }
        data.push(json!({"id":name,"fingerprint":name,"name":name,"type":"virtual-machine","architecture":"x86_64","format":"kernel-initrd"}));
    }
    data.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    Ok(json!({"data":data}))
}

pub fn remove(name: &str) -> io::Result<()> {
    if !valid(name) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid image name",
        ));
    }
    let root = Path::new(STORE);
    let image = root.join(name);
    let meta = fs::symlink_metadata(&image)?;
    if !meta.is_dir() || meta.uid() != 0 || meta.mode() & 0o022 != 0 {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "unsafe image directory",
        ));
    }
    if let Ok(entries) = fs::read_dir(MACHINES) {
        for entry in entries {
            let path = entry?.path();
            if path.extension().and_then(|v| v.to_str()) != Some("json") {
                continue;
            }
            let manifest: Value = serde_json::from_reader(fs::File::open(path)?)?;
            if manifest["image"].as_str() == Some(name) {
                return Err(io::Error::new(
                    io::ErrorKind::WouldBlock,
                    "image is used by a machine",
                ));
            }
        }
    }
    fs::remove_dir_all(image)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_untrusted_image_filters_and_names() {
        assert!(list(Some("container;rm")).is_err());
        assert!(valid("alpine"));
        assert!(!valid("../alpine"));
        assert!(!valid("Alpine"));
    }
}
