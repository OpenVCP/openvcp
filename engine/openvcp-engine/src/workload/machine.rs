//! Local, foreground KVM machines. The operator provisions boot images separately.
use super::{qmp, Name};
use serde_json::json;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::os::unix::fs::{MetadataExt, OpenOptionsExt};
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

const STORE: &str = "/var/lib/openvcp/machines";
const IMAGES: &str = "/usr/share/openvcp/images";

struct Spec<'a> {
    image: Name<'a>,
    cpus: u64,
    memory: u64,
}

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, "invalid machine definition")
}

impl<'a> Spec<'a> {
    fn new(image: &'a str, cpus: u64, memory: u64) -> io::Result<Self> {
        if !(1..=16).contains(&cpus) || !(256..=32768).contains(&memory) {
            return Err(invalid());
        }
        Ok(Self {
            image: Name::parse(image)?,
            cpus,
            memory,
        })
    }

    fn validate_image(&self, base: &Path) -> io::Result<PathBuf> {
        let dir = base.join(self.image.0);
        for path in [base, &dir, &dir.join("kernel"), &dir.join("initrd")] {
            let meta = fs::symlink_metadata(path)?;
            let directory = path == base || path == dir;
            if meta.uid() != 0
                || meta.mode() & 0o022 != 0
                || (directory && !meta.is_dir())
                || (!directory && (!meta.is_file() || meta.len() == 0))
            {
                return Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "unsafe boot image",
                ));
            }
        }
        Ok(dir)
    }

    fn save(&self, path: &Path) -> io::Result<()> {
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .mode(0o600)
            .open(path)?;
        let record = json!({"image":self.image.0, "cpus":self.cpus, "memory_mib":self.memory});
        if let Err(e) = writeln!(file, "{record}").and_then(|_| file.sync_all()) {
            let _ = fs::remove_file(path);
            return Err(e);
        }
        Ok(())
    }
}

fn start(spec: &Spec<'_>, socket: &Path) -> io::Result<()> {
    let dir = spec.validate_image(Path::new(IMAGES))?;
    if socket.try_exists()? {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "machine socket in use",
        ));
    }
    let mut child = Command::new("/usr/bin/qemu-system-x86_64")
        .env_clear()
        .args([
            "-machine",
            "q35,accel=kvm",
            "-cpu",
            "host",
            "-m",
            &spec.memory.to_string(),
            "-smp",
            &spec.cpus.to_string(),
            "-nodefaults",
            "-no-user-config",
            "-no-reboot",
            "-display",
            "none",
            "-monitor",
            "none",
            "-nic",
            "none",
            "-serial",
            "stdio",
            "-qmp",
            &format!("unix:{},server=on,wait=off", socket.display()),
            "-S",
        ])
        .arg("-kernel")
        .arg(dir.join("kernel"))
        .arg("-initrd")
        .arg(dir.join("initrd"))
        .args(["-append", "console=ttyS0 quiet rdinit=/init panic=-1"])
        .stdin(Stdio::null())
        .spawn()?;
    let launch = (|| {
        for _ in 0..200 {
            if child.try_wait()?.is_some() {
                return Err(io::Error::other("machine exited during launch"));
            }
            match UnixStream::connect(socket) {
                Ok(stream) => return qmp::control(stream, "start"),
                Err(e)
                    if matches!(
                        e.kind(),
                        io::ErrorKind::NotFound | io::ErrorKind::ConnectionRefused
                    ) =>
                {
                    std::thread::sleep(Duration::from_millis(50))
                }
                Err(e) => return Err(e),
            }
        }
        Err(io::Error::new(
            io::ErrorKind::TimedOut,
            "machine launch timed out",
        ))
    })();
    if let Err(err) = launch {
        let _ = child.kill();
        let _ = child.wait();
        return Err(err);
    }
    if !child.wait()?.success() {
        return Err(io::Error::other("machine exited with error"));
    }
    Ok(())
}

pub(super) fn inactive(name: &Name<'_>) -> io::Result<String> {
    let file = File::open(Path::new(STORE).join(format!("{}.json", name.0)))?;
    file.try_lock()?;
    Ok("stopped".into())
}

pub(crate) fn manage(args: &[String]) -> io::Result<()> {
    let [op, raw, rest @ ..] = args else {
        return Err(invalid());
    };
    let name = Name::parse(raw)?;
    let store = Path::new(STORE);
    let uid = fs::metadata("/proc/self")?.uid();
    for dir in [store, Path::new(super::QMP_DIR)] {
        let meta = fs::symlink_metadata(dir)?;
        if uid == 0 || !meta.is_dir() || meta.uid() != uid || meta.mode() & 0o077 != 0 {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "use the dedicated machine account",
            ));
        }
    }
    let path = store.join(format!("{}.json", name.0));
    let socket = super::socket_path(&name);
    let lock = File::open(store)?;
    lock.lock()?;
    if let ("create", [image, cpus, memory]) = (op.as_str(), rest) {
        let spec = Spec::new(
            image,
            cpus.parse().map_err(|_| invalid())?,
            memory.parse().map_err(|_| invalid())?,
        )?;
        spec.validate_image(Path::new(IMAGES))?;
        return spec.save(&path);
    }
    if !rest.is_empty() || !fs::symlink_metadata(&path)?.is_file() {
        return Err(invalid());
    }
    if op == "start" {
        let file = File::open(&path)?;
        file.try_lock()?;
        let data: serde_json::Value = serde_json::from_reader(&file)?;
        let spec = Spec::new(
            data["image"].as_str().ok_or_else(invalid)?,
            data["cpus"].as_u64().ok_or_else(invalid)?,
            data["memory_mib"].as_u64().ok_or_else(invalid)?,
        )?;
        drop(lock);
        return start(&spec, &socket);
    }
    qmp::control(UnixStream::connect(socket)?, op)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_resources_and_image_ids() {
        for (name, cpu, ram) in [
            ("../x", 1, 512),
            ("a,b", 1, 1024),
            ("x", 0, 512),
            ("x", 17, 512),
            ("x", 1, 255),
            ("x", 1, 32769),
        ] {
            assert!(Spec::new(name, cpu, ram).is_err());
        }
        assert!(Spec::new("openvcp", 1, 960).is_ok());
    }
    #[test]
    fn refuses_overwrite() {
        let path = std::env::temp_dir().join(format!("ovcp-spec-{}", std::process::id()));
        let spec = Spec::new("test", 1, 512).unwrap();
        spec.save(&path).unwrap();
        assert_eq!(
            spec.save(&path).unwrap_err().kind(),
            io::ErrorKind::AlreadyExists
        );
        fs::remove_file(path).unwrap();
    }
}
