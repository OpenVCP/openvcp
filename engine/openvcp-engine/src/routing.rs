//! Native Alpine routing control for the managed FRR configuration.
//!
//! The engine owns only the marked OpenVCP section in `/etc/frr/frr.conf` and
//! uses OpenRC when the service is available. No shell interpolation is used.
use serde_json::{json, Value};
use std::{fs, io, path::Path, process::Command};

const FRR_CONF: &str = "/etc/frr/frr.conf";
const DAEMONS: &str = "/etc/frr/daemons";
const STATE: &str = "/etc/frr/openvcp-state.json";
const MARKER: &str = "! OpenVCP managed routing configuration";

fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message)
}

fn ipv4(value: &str) -> bool {
    let parts = value.split('.').collect::<Vec<_>>();
    parts.len() == 4
        && parts
            .iter()
            .all(|part| !part.is_empty() && part.len() <= 3 && part.parse::<u8>().is_ok())
}

fn asn(value: &Value, field: &str) -> io::Result<u64> {
    let number = value
        .get(field)
        .and_then(Value::as_u64)
        .ok_or_else(|| invalid("ASN must be an integer"))?;
    if !(1..=4_294_967_294).contains(&number) {
        return Err(invalid("ASN is outside the valid range"));
    }
    Ok(number)
}

fn peers(value: &Value) -> io::Result<Vec<(String, u64, bool)>> {
    let Some(items) = value.get("peers") else {
        return Ok(Vec::new());
    };
    let items = items
        .as_array()
        .ok_or_else(|| invalid("peers must be an array"))?;
    items
        .iter()
        .map(|peer| {
            let address = peer
                .get("address")
                .and_then(Value::as_str)
                .ok_or_else(|| invalid("peer address is required"))?;
            if !ipv4(address) {
                return Err(invalid("peer address must be IPv4"));
            }
            let remote_asn = asn(peer, "asn")?;
            Ok((
                address.to_owned(),
                remote_asn,
                peer.get("multihop")
                    .and_then(Value::as_bool)
                    .unwrap_or(false),
            ))
        })
        .collect()
}

fn read(path: &str) -> String {
    fs::read_to_string(path).unwrap_or_default()
}

fn write_atomic(path: &str, content: &str) -> io::Result<()> {
    let target = Path::new(path);
    let parent = target
        .parent()
        .ok_or_else(|| invalid("invalid managed path"))?;
    fs::create_dir_all(parent)?;
    let tmp = parent.join(format!(
        ".{}.tmp",
        target.file_name().unwrap().to_string_lossy()
    ));
    fs::write(&tmp, content)?;
    fs::rename(tmp, target)
}

fn daemon(enabled: bool) -> io::Result<()> {
    let mut lines = read(DAEMONS).lines().map(str::to_owned).collect::<Vec<_>>();
    let value = format!("bgpd={}", if enabled { "yes" } else { "no" });
    if let Some(line) = lines
        .iter_mut()
        .find(|line| line.trim_start().starts_with("bgpd="))
    {
        *line = value;
    } else {
        lines.push(value);
    }
    write_atomic(DAEMONS, &(lines.join("\n") + "\n"))
}

fn render(config: &Value) -> io::Result<String> {
    let local_asn = asn(config, "asn")?;
    let router_id = config
        .get("routerId")
        .and_then(Value::as_str)
        .unwrap_or("10.124.0.1");
    if !ipv4(router_id) {
        return Err(invalid("router-id must be IPv4"));
    }
    let evpn = config.get("evpn").and_then(Value::as_bool).unwrap_or(true);
    let peers = peers(config)?;
    let mut output = format!("{MARKER}\n! Modifications are overwritten by the OpenVCP manager.\nrouter bgp {local_asn}\n bgp router-id {router_id}\n");
    for (address, remote_asn, multihop) in &peers {
        output.push_str(&format!(" neighbor {address} remote-as {remote_asn}\n"));
        if *multihop {
            output.push_str(&format!(" neighbor {address} ebgp-multihop 2\n"));
        }
    }
    output.push_str(" !\n address-family ipv4 unicast\n");
    for (address, _, _) in &peers {
        output.push_str(&format!("  neighbor {address} activate\n"));
    }
    output.push_str(" exit-address-family\n");
    if evpn {
        output.push_str(" !\n address-family l2vpn evpn\n");
        for (address, _, _) in &peers {
            output.push_str(&format!("  neighbor {address} activate\n"));
        }
        output.push_str("  advertise-all-vni\n exit-address-family\n");
    }
    Ok(output)
}

fn update_frr(config: &str) -> io::Result<()> {
    let current = read(FRR_CONF);
    let base = current.split(MARKER).next().unwrap_or(&current).trim_end();
    let output = if config.is_empty() {
        format!("{base}\n")
    } else {
        format!("{base}\n\n{config}")
    };
    write_atomic(FRR_CONF, &output)
}

fn restart() -> io::Result<()> {
    let status = Command::new("rc-service")
        .args(["frr", "restart"])
        .status()?;
    if status.success() {
        Ok(())
    } else {
        Err(io::Error::other("OpenRC frr restart failed"))
    }
}

pub fn info() -> io::Result<Value> {
    let mut state: Value =
        serde_json::from_str(&read(STATE)).unwrap_or_else(|_| json!({"enabled": false}));
    let active = Command::new("rc-service")
        .args(["frr", "status"])
        .status()
        .is_ok_and(|s| s.success());
    state["frrActive"] = json!(if active { "active" } else { "unknown" });
    Ok(state)
}

pub fn apply(mut config: Value) -> io::Result<Value> {
    if !config
        .get("enabled")
        .and_then(Value::as_bool)
        .unwrap_or(true)
    {
        return disable();
    }
    let _ = asn(&config, "asn")?;
    let _ = render(&config)?;
    config["enabled"] = json!(true);
    config["_updated"] = json!(format!(
        "{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis()
    ));
    daemon(true)?;
    update_frr(&render(&config)?)?;
    write_atomic(STATE, &serde_json::to_string_pretty(&config)?)?;
    restart()?;
    Ok(
        json!({"message":"Routing applied","enabled":true,"asn":config["asn"],"routerId":config["routerId"]}),
    )
}

pub fn disable() -> io::Result<Value> {
    daemon(false)?;
    update_frr("")?;
    let mut state: Value = serde_json::from_str(&read(STATE)).unwrap_or_else(|_| json!({}));
    state["enabled"] = json!(false);
    state["_updated"] = json!(format!(
        "{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis()
    ));
    write_atomic(STATE, &serde_json::to_string_pretty(&state)?)?;
    restart()?;
    Ok(json!({"message":"Routing disabled","enabled":false}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_ipv4() {
        assert!(ipv4("10.0.0.1"));
        assert!(!ipv4("10.0.0.999"));
    }
    #[test]
    fn renders_valid_bgp() {
        let value = json!({"asn":65000,"routerId":"10.0.0.1","evpn":true,"peers":[{"address":"10.0.0.2","asn":65001,"multihop":true}]});
        let text = render(&value).unwrap();
        assert!(text.contains("router bgp 65000"));
        assert!(text.contains("ebgp-multihop 2"));
    }
    #[test]
    fn rejects_invalid_peer() {
        assert!(render(&json!({"asn":65000,"peers":[{"address":"bad","asn":1}]})).is_err());
    }
}
