//! Local administrator controls for pre-provisioned, UID-shifted root filesystems.
use super::Name;
use serde_json::json;
use std::ffi::{c_char, c_int, CString};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::os::unix::fs::{MetadataExt, OpenOptionsExt};
use std::os::unix::io::FromRawFd;
use std::path::Path;

extern "C" {
    fn openvcp_lxc_control(name: *const c_char, operation: c_int) -> c_int;
    fn openvcp_lxc_exec(name: *const c_char, operation: c_int, output_fd: c_int) -> c_int;
}

fn lxc_state(name: &Name<'_>) -> io::Result<String> {
    use std::ffi::CStr;
    extern "C" {
        fn openvcp_lxc_status(name: *const c_char, buffer: *mut c_char, size: usize) -> c_int;
    }
    let id = CString::new(name.0)?;
    let mut buffer = [0u8; 64];
    // SAFETY: liblxc writes only to the bounded buffer and owns no Rust data.
    let code = unsafe { openvcp_lxc_status(id.as_ptr(), buffer.as_mut_ptr().cast(), buffer.len()) };
    match code {
        0 => CStr::from_bytes_until_nul(&buffer)
            .ok()
            .and_then(|v| v.to_str().ok())
            .map(str::to_ascii_lowercase)
            .ok_or_else(|| io::Error::other("invalid liblxc state")),
        1 => Err(io::Error::new(
            io::ErrorKind::NotFound,
            "container not defined",
        )),
        _ => Err(io::Error::other("liblxc state unavailable")),
    }
}

pub(crate) fn list() -> io::Result<serde_json::Value> {
    let root = Path::new("/var/lib/openvcp/lxc");
    let mut data = Vec::new();
    for entry in fs::read_dir(root)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_dir() || !path.join("config").is_file() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let parsed = Name::parse(&name)?;
        data.push(json!({"name": name, "type": "container", "status": lxc_state(&parsed)?}));
    }
    data.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    Ok(json!({"data": data}))
}

pub(crate) fn info(raw: &str) -> io::Result<serde_json::Value> {
    let name = Name::parse(raw)?;
    let config = Path::new("/var/lib/openvcp/lxc").join(raw).join("config");
    if !config.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            "container not defined",
        ));
    }
    Ok(json!({"name": name.0, "type": "container", "status": lxc_state(&name)?}))
}

fn profile(name: &Name<'_>, cpus: u64, memory_mib: u64, processes: u64) -> String {
    let id = name.0;
    format!(
        "lxc.uts.name = {id}
lxc.rootfs.path = dir:/var/lib/openvcp/lxc/{id}/rootfs
lxc.init.cmd = /init
lxc.idmap = u 0 100000 65536
lxc.idmap = g 0 100000 65536
lxc.net.0.type = empty
lxc.tty.max = 0
lxc.console.path = none
lxc.no_new_privs = 1
lxc.cgroup2.memory.max = {memory_mib}M
lxc.cgroup2.pids.max = {processes}
lxc.cgroup2.cpu.max = {cpus}00000 100000
"
    )
}

fn write_profile(config: &Path, profile: &str) -> io::Result<()> {
    let tmp = config.with_extension("config.tmp");
    let mut out = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&tmp)?;
    out.write_all(profile.as_bytes())?;
    out.sync_all()?;
    fs::rename(tmp, config)
}

fn denied() -> io::Error {
    io::Error::new(
        io::ErrorKind::PermissionDenied,
        "requires administrator and isolated OpenVCP profile",
    )
}

fn managed_dir(name: &Name<'_>) -> io::Result<std::path::PathBuf> {
    let dir = Path::new("/var/lib/openvcp/lxc").join(name.0);
    if fs::metadata("/proc/self")?.uid() != 0 {
        return Err(denied());
    }
    for path in dir.ancestors() {
        let meta = fs::symlink_metadata(path)?;
        if !meta.is_dir() || meta.uid() != 0 || meta.mode() & 0o022 != 0 {
            return Err(denied());
        }
    }
    let root = fs::symlink_metadata(dir.join("rootfs"))?;
    if !root.is_dir() || root.uid() != 100000 || root.gid() != 100000 {
        return Err(denied());
    }
    Ok(dir)
}

fn copy_rootfs(source: &Path, destination: &Path) -> io::Result<()> {
    let source = fs::canonicalize(source)?;
    let allowed = fs::canonicalize("/var/lib/openvcp/templates")
        .unwrap_or_else(|_| Path::new("/var/lib/openvcp/templates").to_path_buf());
    if !source.starts_with(&allowed) || !source.is_dir() {
        return Err(denied());
    }
    fn copy_dir(source: &Path, destination: &Path) -> io::Result<()> {
        fs::create_dir_all(destination)?;
        for entry in fs::read_dir(source)? {
            let entry = entry?;
            let kind = entry.file_type()?;
            let target = destination.join(entry.file_name());
            if kind.is_symlink() {
                return Err(denied());
            }
            if kind.is_dir() {
                copy_dir(&entry.path(), &target)?;
            } else if kind.is_file() {
                fs::copy(entry.path(), target)?;
            } else {
                return Err(denied());
            }
        }
        Ok(())
    }
    copy_dir(&source, destination)?;
    let status = std::process::Command::new("chown")
        .args([
            "-R",
            "100000:100000",
            destination.to_str().ok_or_else(denied)?,
        ])
        .status()?;
    if !status.success() {
        return Err(denied());
    }
    let root = fs::symlink_metadata(destination)?;
    if root.uid() != 100000 || root.gid() != 100000 || root.mode() & 0o022 != 0 {
        return Err(denied());
    }
    Ok(())
}

pub(crate) fn exec(raw: &str, operation: &str) -> io::Result<()> {
    let name = Name::parse(raw)?;
    let dir = managed_dir(&name)?;
    let config = dir.join("config");
    if !config.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            "container not defined",
        ));
    }
    let operation = match operation {
        "hostname" => 1,
        "id" => 2,
        "uptime" => 3,
        "ps" => 4,
        _ => {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "command is not allowlisted",
            ))
        }
    };
    let id = CString::new(raw)?;
    let (reader, writer) = std::os::unix::net::UnixStream::pair()?;
    let fd = std::os::unix::io::IntoRawFd::into_raw_fd(writer);
    let output = std::thread::spawn(move || {
        let mut reader = reader;
        let mut output = Vec::new();
        io::copy(&mut reader, &mut output).map(|_| output)
    });
    let result = unsafe { openvcp_lxc_exec(id.as_ptr(), operation, fd) };
    // Reclaim the descriptor after liblxc has completed the synchronous attach.
    let _writer = unsafe { std::fs::File::from_raw_fd(fd) };
    if result < 0 {
        return Err(io::Error::other("liblxc attach failed"));
    }
    let output = output
        .join()
        .map_err(|_| io::Error::other("liblxc output reader panicked"))??;
    io::Write::write_all(&mut io::stdout(), &output)?;
    if result != 0 {
        return Err(io::Error::other(format!(
            "container command exited with {result}"
        )));
    }
    Ok(())
}

pub(crate) fn manage(args: &[String]) -> io::Result<()> {
    let [op, raw, rest @ ..] = args else {
        return Err(denied());
    };
    let name = Name::parse(raw)?;
    let dir = Path::new("/var/lib/openvcp/lxc").join(raw);
    if op == "delete" {
        let meta = fs::symlink_metadata(&dir)?;
        if !meta.is_dir()
            || meta.uid() != 0
            || meta.mode() & 0o022 != 0
            || lxc_state(&name)? != "stopped"
        {
            return Err(denied());
        }
        let root = fs::symlink_metadata(dir.join("rootfs"))?;
        if !root.is_dir() || root.uid() != 100000 || root.gid() != 100000 {
            return Err(denied());
        }
        return fs::remove_dir_all(dir);
    }
    if op == "create" {
        let rootfs = rest.first().ok_or_else(denied)?;
        if rest.len() != 1 {
            return Err(denied());
        }
        if dir.exists() {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "container already exists",
            ));
        }
        fs::create_dir(&dir)?;
        let root = dir.join("rootfs");
        fs::create_dir(&root)?;
        if let Err(error) = copy_rootfs(Path::new(rootfs), &root) {
            let _ = fs::remove_dir_all(&dir);
            return Err(error);
        }
        let mut out = OpenOptions::new()
            .write(true)
            .create_new(true)
            .mode(0o600)
            .open(dir.join("config"))?;
        out.write_all(profile(&name, 1, 64, 32).as_bytes())?;
        out.sync_all()?;
        return Ok(());
    }
    managed_dir(&name)?;
    let lock = File::open(&dir)?;
    lock.try_lock()?;
    let config = dir.join("config");
    if op == "update" {
        let [cpus, memory_mib, processes] = rest else {
            return Err(denied());
        };
        let cpus: u64 = cpus.parse().map_err(|_| denied())?;
        let memory_mib: u64 = memory_mib.parse().map_err(|_| denied())?;
        let processes: u64 = processes.parse().map_err(|_| denied())?;
        let meta = fs::symlink_metadata(&config)?;
        if !meta.is_file()
            || meta.uid() != 0
            || meta.mode() & 0o022 != 0
            || lxc_state(&name)? != "stopped"
        {
            return Err(denied());
        }
        if !(1..=16).contains(&cpus)
            || !(64..=32768).contains(&memory_mib)
            || !(1..=65536).contains(&processes)
        {
            return Err(denied());
        }
        return write_profile(&config, &profile(&name, cpus, memory_mib, processes));
    }
    if !rest.is_empty() {
        return Err(denied());
    }
    let operation = match op.as_str() {
        "create" => unreachable!(),
        "start" => 1,
        "shutdown" => 2,
        "force-stop" => 3,
        _ => return Err(denied()),
    };
    let meta = fs::symlink_metadata(&config)?;
    if !meta.is_file()
        || meta.uid() != 0
        || meta.mode() & 0o022 != 0
        || !fs::read_to_string(config)?.contains("lxc.rootfs.path = dir:/var/lib/openvcp/lxc/")
    {
        return Err(denied());
    }
    let id = CString::new(raw.as_str())?;
    // SAFETY: The validated NUL-terminated name is borrowed for this call only.
    if unsafe { openvcp_lxc_control(id.as_ptr(), operation) } != 0 {
        return Err(io::Error::other("liblxc operation failed"));
    }
    Ok(())
}
