//! Native template catalog and archive storage.
use serde_json::{json, Value};
use std::{
    fs, io,
    path::{Path, PathBuf},
};

const STORE: &str = "/var/lib/openvcp/templates";

fn valid(value: &str) -> bool {
    (1..=63).contains(&value.len())
        && value
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        && value.as_bytes().first().is_some_and(u8::is_ascii_lowercase)
}
fn reject() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, "invalid template name")
}
fn paths(name: &str) -> io::Result<(PathBuf, PathBuf)> {
    if !valid(name) {
        return Err(reject());
    }
    let root = Path::new(STORE);
    Ok((
        root.join(format!("{name}.json")),
        root.join(format!("{name}.archive")),
    ))
}
fn metadata(path: &Path, name: &str, archive: &Path) -> Value {
    let mut value: Value = fs::read(path)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_else(|| json!({}));
    value["id"] = json!(name);
    value["name"] = json!(name);
    value["type"] = json!("container");
    value["size"] = json!(fs::metadata(archive).map(|m| m.len()).unwrap_or(0));
    value
}
pub fn list(kind: Option<&str>) -> io::Result<Value> {
    if let Some(kind) = kind.filter(|v| !v.is_empty()) {
        if kind != "container" && kind != "virtual-machine" {
            return Err(reject());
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
        if path.extension().and_then(|v| v.to_str()) != Some("json") {
            continue;
        }
        let Some(name) = path.file_stem().and_then(|v| v.to_str()) else {
            continue;
        };
        let archive = root.join(format!("{name}.archive"));
        if !valid(name) || !archive.is_file() {
            continue;
        }
        let item = metadata(&path, name, &archive);
        if kind.is_some_and(|value| item["type"].as_str() != Some(value)) {
            continue;
        }
        data.push(item);
    }
    data.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    Ok(json!({"data":data}))
}
pub fn import(
    source: &str,
    name: &str,
    os: &str,
    release: &str,
    variant: &str,
    description: &str,
) -> io::Result<Value> {
    let (meta, archive) = paths(name)?;
    let source = Path::new(source);
    let source_meta = fs::metadata(source)?;
    if !source_meta.is_file()
        || source_meta.len() == 0
        || source_meta.len() > 512 * 1024 * 1024 * 1024
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid template archive",
        ));
    }
    fs::create_dir_all(STORE)?;
    let tmp = Path::new(STORE).join(format!(".{name}.archive.tmp"));
    fs::copy(source, &tmp)?;
    fs::rename(tmp, &archive)?;
    let value = json!({"id":name,"name":name,"type":"container","os":os,"release":release,"variant":variant,"description":description,"aliases":[],"size":source_meta.len()});
    let tmp_meta = Path::new(STORE).join(format!(".{name}.json.tmp"));
    fs::write(&tmp_meta, serde_json::to_vec_pretty(&value)?)?;
    fs::rename(tmp_meta, &meta)?;
    Ok(value)
}
pub fn remove(name: &str) -> io::Result<Value> {
    let (meta, archive) = paths(name)?;
    if !meta.is_file() || !archive.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            "template not found",
        ));
    }
    fs::remove_file(meta)?;
    fs::remove_file(archive)?;
    Ok(json!({"message":"Template deleted","name":name}))
}
pub fn alias(name: &str, alias: &str, description: &str) -> io::Result<Value> {
    if !valid(alias) {
        return Err(reject());
    }
    let (meta, archive) = paths(name)?;
    if !meta.is_file() || !archive.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            "template not found",
        ));
    }
    let mut value: Value = serde_json::from_slice(&fs::read(&meta)?)?;
    let aliases = value["aliases"]
        .as_array_mut()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "invalid template metadata"))?;
    if !aliases.iter().any(|v| v["name"].as_str() == Some(alias)) {
        aliases.push(json!({"name":alias,"description":description}));
    }
    fs::write(&meta, serde_json::to_vec_pretty(&value)?)?;
    Ok(json!({"message":"Alias created","name":alias}))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn names_are_strict() {
        assert!(valid("alpine"));
        assert!(!valid("../alpine"));
        assert!(!valid("Alpine"));
    }
}
