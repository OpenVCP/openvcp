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
const SNAPSHOTS: &str = "/var/lib/openvcp/snapshots";
const IMAGES: &str = "/usr/share/openvcp/images";

struct Spec<'a> {
    image: Name<'a>,
    cpus: u64,
    memory: u64,
    disk_mib: Option<u64>,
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
            disk_mib: None,
        })
    }

    fn with_disk(mut self, size: Option<u64>) -> io::Result<Self> {
        if size.is_some_and(|n| !(16..=1048576).contains(&n)) {
            return Err(invalid());
        }
        self.disk_mib = size;
        Ok(self)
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
        let disk = path.with_extension("raw");
        if let Some(mib) = self.disk_mib {
            let volume = OpenOptions::new()
                .write(true)
                .create_new(true)
                .mode(0o600)
                .open(&disk);
            let volume = match volume {
                Ok(v) => v,
                Err(e) => {
                    let _ = fs::remove_file(path);
                    return Err(e);
                }
            };
            if let Err(e) = volume.set_len(mib << 20).and_then(|_| volume.sync_all()) {
                let _ = fs::remove_file(&disk);
                let _ = fs::remove_file(path);
                return Err(e);
            }
        }
        let record = json!({"image":self.image.0, "cpus":self.cpus, "memory_mib":self.memory,"disk_mib":self.disk_mib});
        if let Err(e) = writeln!(file, "{record}").and_then(|_| file.sync_all()) {
            if self.disk_mib.is_some() {
                let _ = fs::remove_file(&disk);
            }
            let _ = fs::remove_file(path);
            return Err(e);
        }
        Ok(())
    }
}

fn start(name: &Name<'_>, spec: &Spec<'_>, socket: &Path, disk: &Path) -> io::Result<()> {
    let dir = spec.validate_image(Path::new(IMAGES))?;
    if socket.try_exists()? {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "machine socket in use",
        ));
    }
    let mut cmd = Command::new("/usr/bin/qemu-system-x86_64");
    if let Some(mib) = spec.disk_mib {
        let meta = fs::symlink_metadata(disk)?;
        if !meta.is_file()
            || meta.len() != mib << 20
            || meta.nlink() != 1
            || meta.mode() & 0o077 != 0
            || meta.uid() != fs::metadata("/proc/self")?.uid()
        {
            return Err(invalid());
        }
        cmd.args([
            "-drive",
            &format!("file={},format=raw,if=none,id=data0", disk.display()),
            "-device",
            "virtio-blk-pci,drive=data0",
        ]);
    }
    let mut child = cmd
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
            "-serial",
            &format!(
                "unix:{},server=on,wait=off",
                super::console_path(name).display()
            ),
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
                Ok(stream) => return qmp::control_with_disk(stream, "start", spec.disk_mib),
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
fn state(name: &Name<'_>) -> io::Result<String> {
    match UnixStream::connect(super::socket_path(name)) {
        Ok(socket) => qmp::status(socket),
        Err(error) if error.kind() == io::ErrorKind::NotFound => inactive(name),
        Err(error) => Err(error),
    }
}

fn snapshot_name(raw: &str) -> io::Result<Name<'_>> {
    Name::parse(raw)
}
fn snapshot_root(machine: &Name<'_>) -> std::path::PathBuf {
    Path::new(SNAPSHOTS).join(machine.0)
}

pub(crate) fn snapshots(raw: &str) -> io::Result<serde_json::Value> {
    let machine = Name::parse(raw)?;
    let root = snapshot_root(&machine);
    if !root.is_dir() {
        return Ok(json!({"data":[]}));
    }
    let mut data = Vec::new();
    for entry in fs::read_dir(root)? {
        let path = entry?.path();
        if path.extension().and_then(|v| v.to_str()) != Some("raw") {
            continue;
        }
        let name = path
            .file_stem()
            .and_then(|v| v.to_str())
            .ok_or_else(invalid)?;
        snapshot_name(name)?;
        let meta = fs::metadata(&path)?;
        data.push(json!({"name":name,"machine":machine.0,"sizeBytes":meta.len(),"type":"offline-copy","state":"available"}));
    }
    data.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    Ok(json!({"data":data}))
}

pub(crate) fn snapshot_create(machine_raw: &str, snap_raw: &str) -> io::Result<()> {
    let machine = Name::parse(machine_raw)?;
    let snap = snapshot_name(snap_raw)?;
    if state(&machine)? != "stopped" {
        return Err(io::Error::new(
            io::ErrorKind::WouldBlock,
            "machine must be stopped",
        ));
    }
    let disk = Path::new(STORE).join(format!("{}.raw", machine.0));
    let meta = fs::metadata(&disk)
        .map_err(|_| io::Error::new(io::ErrorKind::Unsupported, "snapshots require a data disk"))?;
    if !meta.is_file() || meta.mode() & 0o077 != 0 {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "unsafe machine disk",
        ));
    }
    let root = snapshot_root(&machine);
    fs::create_dir_all(&root)?;
    let target = root.join(format!("{}.raw", snap.0));
    let tmp = root.join(format!(".{}.tmp", snap.0));
    if target.exists() || tmp.exists() {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    fs::copy(&disk, &tmp)?;
    let file = OpenOptions::new().write(true).open(&tmp)?;
    file.sync_all()?;
    fs::rename(tmp, target)
}

pub(crate) fn snapshot_restore(machine_raw: &str, snap_raw: &str) -> io::Result<()> {
    let machine = Name::parse(machine_raw)?;
    let snap = snapshot_name(snap_raw)?;
    if state(&machine)? != "stopped" {
        return Err(io::Error::new(
            io::ErrorKind::WouldBlock,
            "machine must be stopped",
        ));
    }
    let source = snapshot_root(&machine).join(format!("{}.raw", snap.0));
    let target = Path::new(STORE).join(format!("{}.raw", machine.0));
    if !source.is_file() || !target.is_file() {
        return Err(io::ErrorKind::NotFound.into());
    }
    let tmp = target.with_extension("restore.tmp");
    fs::copy(source, &tmp)?;
    let file = OpenOptions::new().write(true).open(&tmp)?;
    file.sync_all()?;
    fs::rename(tmp, target)
}

pub(crate) fn snapshot_delete(machine_raw: &str, snap_raw: &str) -> io::Result<()> {
    let machine = Name::parse(machine_raw)?;
    let snap = snapshot_name(snap_raw)?;
    fs::remove_file(snapshot_root(&machine).join(format!("{}.raw", snap.0)))
}

pub(crate) fn clone_machine(source_raw: &str, target_raw: &str) -> io::Result<()> {
    let source = Name::parse(source_raw)?;
    let target = Name::parse(target_raw)?;
    if state(&source)? != "stopped" {
        return Err(io::Error::new(
            io::ErrorKind::WouldBlock,
            "machine must be stopped",
        ));
    }
    let source_manifest = Path::new(STORE).join(format!("{}.json", source.0));
    let target_manifest = Path::new(STORE).join(format!("{}.json", target.0));
    let source_disk = Path::new(STORE).join(format!("{}.raw", source.0));
    let target_disk = Path::new(STORE).join(format!("{}.raw", target.0));
    if target_manifest.exists() || target_disk.exists() {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    let manifest: serde_json::Value = serde_json::from_reader(File::open(&source_manifest)?)?;
    if source_disk.exists() {
        let tmp = target_disk.with_extension("clone.tmp");
        fs::copy(&source_disk, &tmp)?;
        let file = OpenOptions::new().write(true).open(&tmp)?;
        file.sync_all()?;
        fs::rename(tmp, &target_disk)?;
    }
    let tmp = target_manifest.with_extension("clone.tmp");
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&tmp)?;
    writeln!(file, "{manifest}")?;
    file.sync_all()?;
    fs::rename(tmp, target_manifest)
}

pub(crate) fn console(raw: &str) -> io::Result<()> {
    let name = Name::parse(raw)?;
    let stream = UnixStream::connect(super::console_path(&name))?;
    stream.set_read_timeout(None)?;
    stream.set_write_timeout(None)?;
    let mut input = stream.try_clone()?;
    std::thread::spawn(move || {
        let _ = io::copy(&mut io::stdin(), &mut input);
    });
    let mut output = io::stdout();
    io::copy(&mut &stream, &mut output)?;
    Ok(())
}
pub(crate) fn list() -> io::Result<serde_json::Value> {
    let dir = Path::new(STORE);
    let mut data = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.extension().and_then(|v| v.to_str()) != Some("json") {
            continue;
        }
        let name = path
            .file_stem()
            .and_then(|v| v.to_str())
            .ok_or_else(invalid)?;
        let parsed: serde_json::Value = serde_json::from_reader(File::open(&path)?)?;
        data.push(json!({"name":name,"type":"machine","status":state(&Name::parse(name)?)?,"image":parsed["image"],"cpus":parsed["cpus"],"memory_mib":parsed["memory_mib"],"disk_mib":parsed["disk_mib"]}));
    }
    data.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    Ok(json!({"data":data}))
}
pub(crate) fn info(raw: &str) -> io::Result<serde_json::Value> {
    let name = Name::parse(raw)?;
    let path = Path::new(STORE).join(format!("{}.json", name.0));
    let parsed: serde_json::Value = serde_json::from_reader(File::open(path)?)?;
    Ok(
        json!({"name":name.0,"type":"machine","status":state(&name)?,"image":parsed["image"],"cpus":parsed["cpus"],"memory_mib":parsed["memory_mib"],"disk_mib":parsed["disk_mib"]}),
    )
}

fn update_manifest(path: &Path, spec: &Spec<'_>) -> io::Result<()> {
    let tmp = path.with_extension("json.tmp");
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&tmp)?;
    let record = json!({"image":spec.image.0,"cpus":spec.cpus,"memory_mib":spec.memory,"disk_mib":spec.disk_mib});
    if let Err(error) = writeln!(file, "{record}").and_then(|_| file.sync_all()) {
        let _ = fs::remove_file(&tmp);
        return Err(error);
    }
    fs::rename(tmp, path)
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
    if let ("create", [image, cpus, memory, extra @ ..]) = (op.as_str(), rest) {
        let spec = Spec::new(
            image,
            cpus.parse().map_err(|_| invalid())?,
            memory.parse().map_err(|_| invalid())?,
        )?;
        let spec = spec.with_disk(match extra {
            [] => None,
            [n] => Some(n.parse().map_err(|_| invalid())?),
            _ => return Err(invalid()),
        })?;
        spec.validate_image(Path::new(IMAGES))?;
        return spec.save(&path);
    }
    if let ("update", [cpus, memory]) = (op.as_str(), rest) {
        if state(&name)? != "stopped" {
            return Err(io::Error::new(
                io::ErrorKind::WouldBlock,
                "machine must be stopped",
            ));
        }
        let current: serde_json::Value = serde_json::from_reader(File::open(&path)?)?;
        let spec = Spec::new(
            current["image"].as_str().ok_or_else(invalid)?,
            cpus.parse().map_err(|_| invalid())?,
            memory.parse().map_err(|_| invalid())?,
        )?
        .with_disk(current.get("disk_mib").and_then(serde_json::Value::as_u64))?;
        return update_manifest(&path, &spec);
    }
    if let ("rename", [target]) = (op.as_str(), rest) {
        let target = Name::parse(target)?;
        if target.0 == name.0 {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "machine name is unchanged",
            ));
        }
        if state(&name)? != "stopped" {
            return Err(io::Error::new(
                io::ErrorKind::WouldBlock,
                "machine must be stopped",
            ));
        }
        let target_manifest = store.join(format!("{}.json", target.0));
        let target_disk = store.join(format!("{}.raw", target.0));
        if target_manifest.exists() || target_disk.exists() {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "target machine exists",
            ));
        }
        fs::rename(&path, &target_manifest)?;
        let disk = path.with_extension("raw");
        if disk.exists() {
            if let Err(error) = fs::rename(&disk, &target_disk) {
                let _ = fs::rename(&target_manifest, &path);
                return Err(error);
            }
        }
        return Ok(());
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
        let spec = spec.with_disk(match data.get("disk_mib") {
            Some(v) if !v.is_null() => Some(v.as_u64().ok_or_else(invalid)?),
            _ => None,
        })?;
        drop(lock);
        fs::create_dir_all(super::CONSOLE_DIR)?;
        return start(&name, &spec, &socket, &path.with_extension("raw"));
    }
    if op == "delete" {
        let _ = fs::remove_file(&socket);
        fs::remove_file(&path)?;
        let _ = fs::remove_file(path.with_extension("raw"));
        return Ok(());
    }
    if op == "clone" {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "clone requires source target arguments",
        ));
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
    #[test]
    fn exclusive_sparse_volume() {
        let dir = std::env::temp_dir().join(format!("ovcp-disk-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("lab.json");
        let disk = dir.join("lab.raw");
        let spec = Spec::new("test", 1, 512)
            .unwrap()
            .with_disk(Some(16))
            .unwrap();
        fs::write(&disk, b"existing").unwrap();
        assert!(spec.save(&path).is_err());
        assert_eq!(fs::read(&disk).unwrap(), b"existing");
        assert!(!path.exists());
        fs::remove_file(&disk).unwrap();
        spec.save(&path).unwrap();
        let meta = fs::metadata(&disk).unwrap();
        assert_eq!(meta.len(), 16 << 20);
        assert_eq!(meta.mode() & 0o777, 0o600);
        assert!(Spec::new("test", 1, 512)
            .unwrap()
            .with_disk(Some(u64::MAX))
            .is_err());
        fs::remove_dir_all(dir).unwrap();
    }
}
