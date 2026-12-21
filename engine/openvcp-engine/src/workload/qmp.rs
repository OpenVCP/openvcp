use serde_json::{json, Value};
use std::io::{self, BufRead, BufReader, Read, Write};
use std::os::unix::net::UnixStream;
use std::time::Duration;

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "invalid QMP reply")
}

fn receive(reader: &mut BufReader<UnixStream>) -> io::Result<Value> {
    let mut line = Vec::new();
    reader.take(65536).read_until(b'\n', &mut line)?;
    if !line.ends_with(b"\n") {
        return Err(invalid());
    }
    serde_json::from_slice(&line).map_err(|_| invalid())
}

fn command(reader: &mut BufReader<UnixStream>, execute: &str, id: u32) -> io::Result<Value> {
    let request = json!({"execute":execute,"id":id});
    writeln!(reader.get_mut(), "{request}")?;
    for _ in 0..32 {
        let response = receive(reader)?;
        if response.get("event").is_some() {
            continue;
        }
        if response["id"] != id {
            return Err(invalid());
        }
        if response.get("error").is_some() {
            return Err(io::Error::other("QMP command rejected"));
        }
        return response.get("return").cloned().ok_or_else(invalid);
    }
    Err(invalid())
}

fn connect(socket: UnixStream) -> io::Result<BufReader<UnixStream>> {
    let timeout = Some(Duration::from_secs(2));
    socket.set_read_timeout(timeout)?;
    socket.set_write_timeout(timeout)?;
    let mut reader = BufReader::new(socket);
    if !receive(&mut reader)?["QMP"].is_object() {
        return Err(invalid());
    }
    command(&mut reader, "qmp_capabilities", 1)?;
    Ok(reader)
}

pub(super) fn control(socket: UnixStream, op: &str) -> io::Result<()> {
    control_with_disk(socket, op, None)
}

pub(super) fn control_with_disk(
    socket: UnixStream,
    op: &str,
    disk_mib: Option<u64>,
) -> io::Result<()> {
    let cmd = match op {
        "start" | "resume" => "cont",
        "pause" => "stop",
        "shutdown" => "system_powerdown",
        "restart" => "system_reset",
        _ => {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "unsupported operation",
            ))
        }
    };
    let mut reader = connect(socket)?;
    let kvm = command(&mut reader, "query-kvm", 2)?;
    if kvm["enabled"] != true || kvm["present"] != true {
        return Err(io::Error::other("KVM not active"));
    }
    if let Some(mib) = disk_mib {
        let devices = command(&mut reader, "query-block", 3)?;
        if !devices.as_array().ok_or_else(invalid)?.iter().any(|dev| {
            let image = &dev["inserted"]["image"];
            dev["device"] == "data0"
                && image["format"] == "raw"
                && image["virtual-size"] == mib << 20
        }) {
            return Err(io::Error::other("configured data disk missing"));
        }
    }
    command(&mut reader, cmd, if disk_mib.is_some() { 4 } else { 3 })?;
    Ok(())
}

pub(super) fn status(socket: UnixStream) -> io::Result<String> {
    let mut reader = connect(socket)?;
    let reply = command(&mut reader, "query-status", 2)?;
    let state = reply["status"].as_str().ok_or_else(invalid)?;
    if state.is_empty()
        || state.len() > 64
        || !state
            .bytes()
            .all(|c| c.is_ascii_lowercase() || c == b'-' || c.is_ascii_digit())
    {
        return Err(invalid());
    }
    Ok(state.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn negotiates_and_skips_async_events() {
        let (client, server) = UnixStream::pair().unwrap();
        let worker = std::thread::spawn(move || {
            let mut reader = BufReader::new(server);
            writeln!(reader.get_mut(), "{}", json!({"QMP":{}})).unwrap();
            assert_eq!(
                receive(&mut reader).unwrap(),
                json!({"execute":"qmp_capabilities","id":1})
            );
            writeln!(reader.get_mut(), "{}", json!({"return":{},"id":1})).unwrap();
            assert_eq!(
                receive(&mut reader).unwrap(),
                json!({"execute":"query-status","id":2})
            );
            writeln!(reader.get_mut(), "{}", json!({"event":"STOP"})).unwrap();
            writeln!(
                reader.get_mut(),
                "{}",
                json!({"return":{"status":"paused"},"id":2})
            )
            .unwrap();
        });
        assert_eq!(status(client).unwrap(), "paused");
        worker.join().unwrap();
    }
    #[test]
    fn rejects_unrelated_and_failed_replies() {
        for reply in [json!({"id":2,"return":{}}), json!({"id":1,"error":{}})] {
            let (client, mut server) = UnixStream::pair().unwrap();
            writeln!(server, "{}\n{}", json!({"QMP":{}}), reply).unwrap();
            assert!(status(client).is_err());
        }
    }

    #[test]
    fn control_requires_real_kvm() {
        for (operation, expected, enabled) in [
            ("start", "cont", true),
            ("pause", "stop", true),
            ("resume", "cont", true),
            ("shutdown", "system_powerdown", true),
            ("start", "", false),
        ] {
            let (client, server) = UnixStream::pair().unwrap();
            let worker = std::thread::spawn(move || {
                let mut reader = BufReader::new(server);
                writeln!(reader.get_mut(), "{}", json!({"QMP":{}})).unwrap();
                for (id, cmd, reply) in [
                    (1, "qmp_capabilities", json!({})),
                    (2, "query-kvm", json!({"present":true,"enabled":enabled})),
                    (3, expected, json!({})),
                ] {
                    if cmd.is_empty() {
                        assert!(receive(&mut reader).is_err());
                        break;
                    }
                    assert_eq!(
                        receive(&mut reader).unwrap(),
                        json!({"id":id,"execute":cmd})
                    );
                    writeln!(reader.get_mut(), "{}", json!({"id":id,"return":reply})).unwrap();
                }
            });
            assert_eq!(control(client, operation).is_ok(), enabled);
            worker.join().unwrap();
        }
    }
}
