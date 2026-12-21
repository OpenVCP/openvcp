use std::io;
use std::os::unix::net::UnixStream;
use std::path::Path;

#[cfg(feature = "lxc")]
pub(crate) mod container;
pub(crate) mod machine;
pub(crate) mod metrics;
mod qmp;
const QMP_DIR: &str = "/run/openvcp/qmp";
const CONSOLE_DIR: &str = "/run/openvcp/console";
fn socket_path(name: &Name<'_>) -> std::path::PathBuf {
    Path::new(QMP_DIR).join(format!("{}.sock", name.0))
}
fn console_path(name: &Name<'_>) -> std::path::PathBuf {
    Path::new(CONSOLE_DIR).join(format!("{}.sock", name.0))
}

struct Name<'a>(&'a str);
impl<'a> Name<'a> {
    fn parse(raw: &'a str) -> io::Result<Self> {
        if !(1..=63).contains(&raw.len())
            || !raw.as_bytes()[0].is_ascii_alphanumeric()
            || !raw
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "invalid workload name",
            ));
        }
        Ok(Self(raw))
    }
}

// Only expose the capability actually implemented by both drivers.
trait WorkloadDriver {
    fn status(&self, name: Name<'_>) -> io::Result<String>;
}

struct QemuDriver;
impl WorkloadDriver for QemuDriver {
    fn status(&self, name: Name<'_>) -> io::Result<String> {
        let path = socket_path(&name);
        match UnixStream::connect(path) {
            Ok(stream) => qmp::status(stream),
            Err(e) if e.kind() == io::ErrorKind::NotFound => machine::inactive(&name),
            Err(e) => Err(e),
        }
    }
}

#[cfg(feature = "lxc")]
struct LxcDriver;
#[cfg(feature = "lxc")]
impl WorkloadDriver for LxcDriver {
    fn status(&self, name: Name<'_>) -> io::Result<String> {
        use std::ffi::{c_char, c_int, CStr, CString};
        extern "C" {
            fn openvcp_lxc_status(name: *const c_char, buffer: *mut c_char, size: usize) -> c_int;
        }
        let name = CString::new(name.0)?;
        let mut buffer = [0u8; 64];
        // SAFETY: the C shim borrows the terminated name and the writable
        // buffer only during this call. It always releases its container.
        let code =
            unsafe { openvcp_lxc_status(name.as_ptr(), buffer.as_mut_ptr().cast(), buffer.len()) };
        match code {
            0 => CStr::from_bytes_until_nul(&buffer)
                .ok()
                .and_then(|s| s.to_str().ok())
                .map(str::to_ascii_lowercase)
                .ok_or_else(|| io::Error::other("invalid liblxc state")),
            1 => Err(io::Error::new(
                io::ErrorKind::NotFound,
                "container not defined or inaccessible",
            )),
            _ => Err(io::Error::other("liblxc state unavailable")),
        }
    }
}

pub fn status(driver: &str, name: &str) -> io::Result<String> {
    let name = Name::parse(name)?;
    match driver {
        "machine" | "qemu" => QemuDriver.status(name),
        #[cfg(feature = "lxc")]
        "container" | "lxc" => LxcDriver.status(name),
        _ => Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "driver unavailable",
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_names_before_driver_access() {
        for name in [
            "",
            "../x",
            "a/b",
            ".",
            "-n",
            "x\0y",
            "a b",
            "a.b",
            &"a".repeat(64),
        ] {
            assert!(Name::parse(name).is_err());
        }
        assert!(Name::parse("node_1-a").is_ok());
    }
}
