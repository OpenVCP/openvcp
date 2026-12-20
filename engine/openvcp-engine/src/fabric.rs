//! Local Directory and isolated Linux Bridge drivers. No device or path input.
use serde_json::{json, Value};
use std::{
    fs,
    io::{self, Read, Write},
    os::unix::{
        fs::{DirBuilderExt, PermissionsExt},
        net::{UnixListener, UnixStream},
    },
    path::Path,
    process::Command,
    time::Duration,
};

const POOLS: &str = "/var/lib/openvcp/pools";
const SWITCHES: &str = "/var/lib/openvcp/switches";
const SOCKET: &str = "/run/openvcp-driver/control.sock";

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, "unsupported local operation")
}
fn valid(name: &str) -> bool {
    (1..=10).contains(&name.len())
        && name.as_bytes()[0].is_ascii_lowercase()
        && name
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
fn ip(args: &[&str]) -> io::Result<Vec<u8>> {
    let binary = ["/sbin/ip", "/usr/sbin/ip", "/bin/ip", "/usr/bin/ip"]
        .into_iter()
        .find(|p| Path::new(p).is_file())
        .ok_or_else(invalid)?;
    let out = Command::new(binary)
        .env_clear()
        .env("LC_ALL", "C")
        .args(args)
        .output()?;
    if !out.status.success() {
        return Err(invalid());
    }
    Ok(out.stdout)
}
fn interfaces(raw: &Value) -> io::Result<Vec<Value>> {
    let mut rows = Vec::new();
    for link in raw.as_array().ok_or_else(invalid)? {
        let name = link["ifname"].as_str().ok_or_else(invalid)?;
        if name == "lo" {
            continue;
        }
        if name.contains('/') || name == "." || name == ".." {
            return Err(invalid());
        }
        let state = link["operstate"].as_str().unwrap_or("UNKNOWN");
        let master = link["master"].as_str().unwrap_or("");
        let addresses = link["addr_info"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|a| a["local"].as_str())
            .collect::<Vec<_>>();
        let speed = fs::read_to_string(Path::new("/sys/class/net").join(name).join("speed"))
            .ok()
            .and_then(|s| s.trim().parse::<u64>().ok())
            .filter(|v| *v > 0);
        rows.push(json!({"name":name,"state":state,"operstate":state.to_ascii_lowercase(),"mac":link["address"],"mtu":link["mtu"],"master":master,"speed":speed,"bondable":false,"addresses":addresses}));
    }
    Ok(rows)
}

fn names(dir: &Path) -> io::Result<Vec<String>> {
    let mut list = Vec::new();
    for file in fs::read_dir(dir)? {
        let file = file?;
        let name = file.file_name().into_string().map_err(|_| invalid())?;
        if file.file_type()?.is_dir() && valid(&name) {
            list.push(name)
        }
    }
    list.sort();
    Ok(list)
}

fn create_pool(dir: &Path, name: &str) -> io::Result<()> {
    if !valid(name) {
        return Err(invalid());
    }
    fs::DirBuilder::new().mode(0o700).create(dir.join(name))
}
fn bridge(name: &str) -> io::Result<()> {
    if !valid(name) {
        return Err(invalid());
    }
    let interface = format!("ovcp-{name}");
    // Never reuse an existing interface, attach uplinks, add IPs or modify routes.
    ip(&["link", "add", "name", &interface, "type", "bridge"])?;
    ip(&["link", "set", "dev", &interface, "up"])?;
    Ok(())
}
fn create_switch(name: &str) -> io::Result<()> {
    if !valid(name) {
        return Err(invalid());
    }
    let record = Path::new(SWITCHES).join(name);
    fs::create_dir(&record)?;
    if let Err(error) = bridge(name) {
        fs::remove_dir(record)?;
        return Err(error);
    }
    Ok(())
}
pub fn inventory(kind: &str) -> io::Result<Value> {
    let mut data = Vec::new();
    match kind {
        "pools" => {
            for name in names(Path::new(POOLS))? {
                data.push(json!({"id":name,"name":name,"driver":"dir","type":"local","status":"created","source":format!("{POOLS}/{name}"),"capabilities":{"snapshot":false,"clone":false,"resize":false,"shared":false,"thin":false,"migration":false,"backup":false,"encryption":false}}))
            }
        }
        "interfaces" | "networks" => {
            let links: Value = serde_json::from_slice(&ip(&["-j", "-d", "address", "show"])?)?;
            if kind == "interfaces" {
                data = interfaces(&links)?
            } else {
                let rows = links.as_array().ok_or_else(invalid)?;
                for name in names(Path::new(SWITCHES))? {
                    let iface = format!("ovcp-{name}");
                    let link = rows
                        .iter()
                        .find(|v| v["ifname"] == iface && v["linkinfo"]["info_kind"] == "bridge");
                    let up = link
                        .and_then(|v| v["flags"].as_array())
                        .is_some_and(|flags| flags.iter().any(|f| f == "UP"));
                    data.push(json!({"id":name,"name":name,"interface":iface,"driver":"linux","type":"bridge","managed":true,"status":if up{"created"}else{"degraded"},"mtu":link.map(|v|&v["mtu"]),"usedBy":rows.iter().filter(|r|r["master"]==iface).count(),"dhcp":false,"nat":false}));
                }
            }
        }
        _ => return Err(invalid()),
    }
    Ok(json!({"data":data}))
}
fn request(stream: &mut UnixStream) -> io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(2)))?;
    let mut buf = String::new();
    stream.take(64).read_to_string(&mut buf)?;
    let (kind, name) = buf.split_once(' ').ok_or_else(invalid)?;
    match kind {
        "pool" => create_pool(Path::new(POOLS), name),
        "switch" => create_switch(name),
        _ => Err(invalid()),
    }
}

pub fn serve() -> io::Result<()> {
    let listener = UnixListener::bind(SOCKET)?;
    fs::set_permissions(SOCKET, fs::Permissions::from_mode(0o660))?;
    for name in names(Path::new(SWITCHES))? {
        if let Err(err) = bridge(&name) {
            eprintln!("bridge restore {name}: {err}");
        }
    }
    for peer in listener.incoming() {
        let mut peer = peer?;
        let reply = match request(&mut peer) {
            Ok(()) => "created",
            Err(err) if err.kind() == io::ErrorKind::AlreadyExists => "conflict",
            Err(_) => "failed",
        };
        let _ = peer.write_all(reply.as_bytes());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn directory_driver_is_exclusive() {
        let dir = std::env::temp_dir().join(format!("openvcp-pool-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        for name in [
            "",
            "../x",
            "/dev/vda",
            "-link",
            "abc;ip",
            "AB",
            "a b",
            "longlonglong",
        ] {
            assert!(create_pool(&dir, name).is_err());
        }
        create_pool(&dir, "lab").unwrap();
        assert_eq!(
            create_pool(&dir, "lab").unwrap_err().kind(),
            io::ErrorKind::AlreadyExists
        );
        assert_eq!(names(&dir).unwrap(), ["lab"]);
        fs::remove_dir(dir.join("lab")).unwrap();
        fs::remove_dir(dir).unwrap();
    }
    #[test]
    fn projects_real_link_fields() {
        let r=interfaces(&json!([{"ifname":"lo"},{"ifname":"example0","mtu":1400,"operstate":"DOWN","addr_info":[{"local":"192.0.2.1"}]}])).unwrap();
        assert_eq!(r.len(), 1);
        assert_eq!(r[0]["addresses"], json!(["192.0.2.1"]));
        assert_eq!(r[0]["operstate"], "down");
        assert_eq!(r[0]["speed"], Value::Null);
    }
}
