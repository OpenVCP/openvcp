//! Local administrator controls for pre-provisioned, UID-shifted root filesystems.
use super::Name;
use std::ffi::{c_char, c_int, CString};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::os::unix::fs::{MetadataExt, OpenOptionsExt};
use std::path::Path;

extern "C" {
    fn openvcp_lxc_control(name: *const c_char, operation: c_int) -> c_int;
}

fn profile(name: &Name<'_>) -> String {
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
lxc.cgroup2.memory.max = 67108864
lxc.cgroup2.pids.max = 32
lxc.cgroup2.cpu.max = 50000 100000
"
    )
}

fn denied() -> io::Error {
    io::Error::new(
        io::ErrorKind::PermissionDenied,
        "requires administrator and isolated OpenVCP profile",
    )
}

pub(crate) fn manage(args: &[String]) -> io::Result<()> {
    let [op, raw] = args else {
        return Err(denied());
    };
    let name = Name::parse(raw)?;
    let dir = Path::new("/var/lib/openvcp/lxc").join(raw);
    if fs::metadata("/proc/self")?.uid() != 0 {
        return Err(denied());
    }
    for path in dir.ancestors() {
        let meta = fs::symlink_metadata(path)?;
        if !meta.is_dir() || meta.uid() != 0 || meta.mode() & 0o022 != 0 {
            return Err(denied());
        }
    }
    let lock = File::open(&dir)?;
    lock.try_lock()?;
    let root = fs::symlink_metadata(dir.join("rootfs"))?;
    if !root.is_dir() || root.uid() != 100000 || root.gid() != 100000 {
        return Err(denied());
    }
    let config = dir.join("config");
    let expected = profile(&name);
    let operation = match op.as_str() {
        "create" => {
            let mut out = OpenOptions::new()
                .write(true)
                .create_new(true)
                .mode(0o600)
                .open(config)?;
            out.write_all(expected.as_bytes())?;
            return out.sync_all();
        }
        "start" => 1,
        "shutdown" => 2,
        "force-stop" => 3,
        _ => return Err(denied()),
    };
    let meta = fs::symlink_metadata(&config)?;
    if !meta.is_file()
        || meta.uid() != 0
        || meta.mode() & 0o022 != 0
        || meta.len() != expected.len() as u64
        || fs::read_to_string(config)? != expected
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
