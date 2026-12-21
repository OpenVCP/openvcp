//! Native nftables inventory and per-network firewall management.
use serde_json::{json, Value};
use std::{
    fs, io,
    path::Path,
    process::{Command, Stdio},
};

const STATE: &str = "/var/lib/openvcp/firewall.json";

fn valid_name(name: &str) -> bool {
    (1..=63).contains(&name.len())
        && name.as_bytes().first().is_some_and(u8::is_ascii_lowercase)
        && name
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
fn read_state() -> io::Result<Value> {
    match fs::read_to_string(STATE) {
        Ok(raw) => serde_json::from_str(&raw)
            .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "invalid firewall state")),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(json!({})),
        Err(e) => Err(e),
    }
}
fn validate_rule(rule: &Value) -> io::Result<()> {
    let action = rule
        .get("action")
        .and_then(Value::as_str)
        .unwrap_or("accept");
    if !matches!(action, "accept" | "drop" | "reject") {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid firewall action",
        ));
    }
    if let Some(p) = rule.get("protocol").and_then(Value::as_str) {
        if !matches!(p, "tcp" | "udp" | "icmp" | "icmpv6") {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "invalid firewall protocol",
            ));
        }
    }
    for key in ["source", "dport", "sport"] {
        if let Some(v) = rule.get(key) {
            let text = v.as_str().ok_or_else(|| {
                io::Error::new(io::ErrorKind::InvalidInput, "firewall match must be text")
            })?;
            if text.is_empty()
                || text.len() > 128
                || !text
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b".:/_,-".contains(&b))
            {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "invalid firewall match",
                ));
            }
        }
    }
    Ok(())
}
fn render(name: &str, value: &Value) -> io::Result<String> {
    let policy = value
        .get("defaultPolicy")
        .and_then(Value::as_str)
        .unwrap_or("drop");
    if !matches!(policy, "accept" | "drop" | "reject") {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid firewall policy",
        ));
    }
    let enabled = value
        .get("enabled")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let mut script=String::from("table inet openvcp {\n chain forward { type filter hook forward priority filter; policy accept;\n");
    if enabled {
        script.push_str(&format!(
            " iifname \"{}\" jump fw_{}\n oifname \"{}\" jump fw_{}\n",
            name, name, name, name
        ));
    }
    script.push_str(" }\n");
    script.push_str(&format!(" chain fw_{} {{\n", name));
    if let Some(rules) = value.get("rules").and_then(Value::as_array) {
        for rule in rules {
            validate_rule(rule)?;
            let protocol = rule.get("protocol").and_then(Value::as_str).unwrap_or("");
            let mut line = String::from("  ");
            if let Some(source) = rule.get("source").and_then(Value::as_str) {
                line.push_str(&format!("ip saddr {} ", source));
            }
            if let Some(port) = rule.get("dport").and_then(Value::as_str) {
                if matches!(protocol, "tcp" | "udp") {
                    line.push_str(&format!("{} dport {} ", protocol, port));
                }
            }
            line.push_str(
                rule.get("action")
                    .and_then(Value::as_str)
                    .unwrap_or("accept"),
            );
            line.push_str(";\n");
            script.push_str(&line);
        }
    }
    if policy != "accept" {
        script.push_str(&format!("  {};\n", policy));
    }
    script.push_str(" }\n}\n");
    Ok(script)
}
fn render_all(state: &Value) -> io::Result<String> {
    let mut script = String::from("table inet openvcp {\n chain forward { type filter hook forward priority filter; policy accept;\n");
    let Some(map) = state.as_object() else {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "invalid firewall state",
        ));
    };
    for (name, value) in map {
        if name.starts_with('_') {
            continue;
        }
        if value
            .get("enabled")
            .and_then(Value::as_bool)
            .unwrap_or(true)
        {
            script.push_str(&format!(
                " iifname \\\"{name}\\\" jump fw_{name}\n oifname \\\"{name}\\\" jump fw_{name}\n"
            ));
        }
    }
    script.push_str(" }\n");
    for (name, value) in map {
        if name.starts_with('_') {
            continue;
        }
        let rendered = render(name, value)?;
        let marker = format!(" chain fw_{name} {{");
        if let Some(start) = rendered.find(&marker) {
            let end = rendered.rfind("\n}\n").unwrap_or(rendered.len());
            script.push_str(&rendered[start..end]);
            script.push('\n');
        }
    }
    script.push_str("}\n");
    Ok(script)
}
fn apply_ruleset(script: &str) -> io::Result<()> {
    let binary = ["/usr/sbin/nft", "/sbin/nft", "/usr/bin/nft"]
        .into_iter()
        .find(|p| Path::new(p).is_file())
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "nft unavailable"))?;
    let mut child = Command::new(binary)
        .env_clear()
        .env("LC_ALL", "C")
        .arg("-f")
        .arg("-")
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()?;
    std::io::Write::write_all(
        child
            .stdin
            .as_mut()
            .ok_or_else(|| io::Error::other("nft stdin unavailable"))?,
        script.as_bytes(),
    )?;
    let output = child.wait_with_output()?;
    if !output.status.success() {
        return Err(io::Error::other(
            String::from_utf8_lossy(&output.stderr).to_string(),
        ));
    }
    Ok(())
}
pub fn inventory() -> io::Result<Value> {
    let binary = ["/usr/sbin/nft", "/sbin/nft", "/usr/bin/nft"]
        .into_iter()
        .find(|p| Path::new(p).is_file())
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "nft unavailable"))?;
    let output = Command::new(binary)
        .env_clear()
        .env("LC_ALL", "C")
        .args(["-j", "list", "ruleset"])
        .output()?;
    if !output.status.success() || output.stdout.len() > 4 * 1024 * 1024 {
        return Err(io::Error::other("nft inventory failed"));
    }
    serde_json::from_slice(&output.stdout)
        .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "invalid nft json"))
}
pub fn network(name: &str) -> io::Result<Value> {
    if !valid_name(name) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid network name",
        ));
    }
    Ok(read_state()?.get(name).cloned().unwrap_or_else(
        || json!({"name":name,"enabled":false,"defaultPolicy":"accept","rules":[]}),
    ))
}
pub fn apply(name: &str, value: Value) -> io::Result<Value> {
    if !valid_name(name) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid network name",
        ));
    }
    let mut state = read_state()?;
    state
        .as_object_mut()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "invalid firewall state"))?
        .insert(name.to_owned(), value);
    apply_ruleset(&render_all(&state)?)?;
    fs::create_dir_all(Path::new(STATE).parent().unwrap())?;
    let tmp = format!("{}.tmp", STATE);
    fs::write(
        &tmp,
        serde_json::to_vec_pretty(&state)
            .map_err(|_| io::Error::other("serialize firewall state"))?,
    )?;
    fs::rename(tmp, STATE)?;
    Ok(json!({"name":name,"status":"applied"}))
}
pub fn remove(name: &str) -> io::Result<Value> {
    if !valid_name(name) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid network name",
        ));
    }
    let mut state = read_state()?;
    if let Some(map) = state.as_object_mut() {
        map.remove(name);
    }
    apply_ruleset(&render_all(&state)?)?;
    fs::write(
        STATE,
        serde_json::to_vec_pretty(&state)
            .map_err(|_| io::Error::other("serialize firewall state"))?,
    )?;
    Ok(json!({"name":name,"status":"removed"}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_bad_rules() {
        assert!(validate_rule(&json!({"action":"exec"})).is_err());
        assert!(validate_rule(&json!({"action":"drop","protocol":"tcp","dport":"443"})).is_ok());
    }
}
