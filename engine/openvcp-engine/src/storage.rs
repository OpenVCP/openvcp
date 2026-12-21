//! Explicit storage-driver capability declarations.
use serde_json::{json, Value};

pub fn capabilities() -> Value {
    json!({"drivers":[
        {"name":"dir","type":"local","capabilities":{"snapshot":false,"clone":false,"resize":false,"shared":false,"thin":false,"migration":false,"backup":false,"encryption":false}},
        {"name":"lvm-thin","type":"local","capabilities":{"snapshot":true,"clone":true,"resize":true,"shared":false,"thin":true,"migration":false,"backup":false,"encryption":false}},
        {"name":"nfs","type":"shared","capabilities":{"snapshot":false,"clone":false,"resize":false,"shared":true,"thin":false,"migration":true,"backup":true,"encryption":false}},
        {"name":"ceph-rbd","type":"distributed","capabilities":{"snapshot":true,"clone":true,"resize":true,"shared":true,"thin":true,"migration":true,"backup":true,"encryption":true}}
    ]})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn capabilities_are_explicit_and_not_fabricated() {
        let value = capabilities();
        let drivers = value["drivers"].as_array().unwrap();
        assert_eq!(drivers.len(), 4);
        assert_eq!(drivers[0]["name"], "dir");
        assert_eq!(drivers[0]["capabilities"]["snapshot"], false);
        assert_eq!(drivers[3]["name"], "ceph-rbd");
    }
}
