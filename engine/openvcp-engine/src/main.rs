//! Local diagnostics and operator-controlled machine lifecycle.
mod capabilities;
mod ceph;
mod disks;
mod fabric;
mod firewall;
mod images;
mod metrics;
mod mounts;
mod packages;
mod routing;
mod services;
mod storage;
mod system;
mod templates;
mod workload;
mod zfs;
use std::fs;
use std::io;
use std::os::unix::fs::{FileTypeExt, PermissionsExt};
use std::path::Path;
use std::process::ExitCode;

fn controllers(root: &Path) -> io::Result<bool> {
    let text = fs::read_to_string(root.join("sys/fs/cgroup/cgroup.controllers"))?;
    Ok(["cpu", "memory", "pids"]
        .iter()
        .all(|name| text.split_whitespace().any(|item| item == *name)))
}

fn executable(root: &Path, path: &str) -> io::Result<bool> {
    let meta = fs::metadata(root.join(path))?;
    Ok(meta.is_file() && meta.permissions().mode() & 0o111 != 0)
}

fn checks(root: &Path) -> Vec<(&'static str, io::Result<bool>)> {
    let mut results = vec![
        (
            "linux-x86_64-musl-build",
            Ok(cfg!(all(
                target_os = "linux",
                target_arch = "x86_64",
                target_env = "musl"
            ))),
        ),
        (
            "alpine-release",
            root.join("etc/alpine-release").try_exists(),
        ),
        ("openrc", executable(root, "sbin/rc-service")),
        ("apk", executable(root, "sbin/apk")),
        (
            "machine-engine",
            executable(root, "usr/bin/qemu-system-x86_64"),
        ),
        ("nft", executable(root, "usr/sbin/nft")),
        (
            "kvm-char-device",
            fs::metadata(root.join("dev/kvm")).map(|m| m.file_type().is_char_device()),
        ),
        ("cgroup-v2-cpu-memory-pids", controllers(root)),
    ];
    for ns in ["user", "net", "pid", "mnt", "uts", "ipc", "cgroup"] {
        results.push((ns, root.join("proc/self/ns").join(ns).try_exists()));
    }
    results
}

fn main() -> ExitCode {
    let args = std::env::args_os().skip(1).collect::<Vec<_>>();
    let driver = match args.first().and_then(|arg| arg.to_str()) {
        Some("machine") => Some("machine"),
        #[cfg(feature = "lxc")]
        Some("container") => Some("container"),
        _ => None,
    };
    if let Some(driver) = driver {
        let Ok(tail) = args
            .into_iter()
            .skip(1)
            .map(|arg| arg.into_string())
            .collect::<Result<Vec<_>, _>>()
        else {
            return ExitCode::from(2);
        };
        let result = match driver {
            #[cfg(feature = "lxc")]
            "container" => workload::container::manage(&tail),
            _ => workload::machine::manage(&tail),
        };
        return match result {
            Ok(()) => ExitCode::SUCCESS,
            Err(e) => {
                eprintln!("{driver}: {e}");
                ExitCode::FAILURE
            }
        };
    }
    if let [cmd, driver, name] = args.as_slice() {
        if cmd == "status" {
            return match workload::status(
                driver.to_str().unwrap_or_default(),
                name.to_str().unwrap_or_default(),
            ) {
                Ok(state) => {
                    println!("{state}");
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("status: {e}");
                    ExitCode::FAILURE
                }
            };
        }
    }
    if args == ["driver"] {
        return match fabric::serve() {
            Ok(()) => ExitCode::SUCCESS,
            Err(err) => {
                eprintln!("driver: {err}");
                ExitCode::FAILURE
            }
        };
    }
    if let [cmd] = args.as_slice() {
        if let Some(kind @ ("interfaces" | "networks" | "pools" | "routes")) = cmd.to_str() {
            return match fabric::inventory(kind) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "pool-resources" {
            return match fabric::resources(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, pool] = args.as_slice() {
        if cmd == "volumes" {
            return match storage::volumes(pool.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, pool, name] = args.as_slice() {
        if cmd == "volume-info" {
            return match storage::volume_info(
                pool.to_str().unwrap_or_default(),
                name.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [driver, op, pool, name, size] = args.as_slice() {
        if driver == "volume" && op == "create" {
            return match storage::volume_create(
                pool.to_str().unwrap_or_default(),
                name.to_str().unwrap_or_default(),
                size.to_str().unwrap_or_default().parse().unwrap_or(0),
            ) {
                Ok(()) => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [driver, op, pool, name] = args.as_slice() {
        if driver == "volume" && op == "delete" {
            return match storage::volume_delete(
                pool.to_str().unwrap_or_default(),
                name.to_str().unwrap_or_default(),
            ) {
                Ok(()) => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [driver, op, pool, name, size] = args.as_slice() {
        if driver == "volume" && op == "resize" {
            return match storage::volume_resize(
                pool.to_str().unwrap_or_default(),
                name.to_str().unwrap_or_default(),
                size.to_str().unwrap_or_default().parse().unwrap_or(0),
            ) {
                Ok(()) => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, operation, name] = args.as_slice() {
        if cmd == "package-action" {
            return match packages::action(
                name.to_str().unwrap_or_default(),
                operation.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["package-update-all"] {
        return match packages::update_all() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["disks"] {
        return match disks::collect() {
            Ok(report) => {
                println!("{report}");
                ExitCode::SUCCESS
            }
            Err(_) => {
                eprintln!("disk inventory unavailable");
                ExitCode::FAILURE
            }
        };
    }
    if args == ["images"] {
        return match images::list(None) {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["templates"] {
        return match templates::list(None) {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "template-delete" {
            return match templates::remove(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name, alias, description] = args.as_slice() {
        if cmd == "template-alias" {
            return match templates::alias(
                name.to_str().unwrap_or_default(),
                alias.to_str().unwrap_or_default(),
                description.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, source, name, os, release, variant, description] = args.as_slice() {
        if cmd == "template-import" {
            return match templates::import(
                source.to_str().unwrap_or_default(),
                name.to_str().unwrap_or_default(),
                os.to_str().unwrap_or_default(),
                release.to_str().unwrap_or_default(),
                variant.to_str().unwrap_or_default(),
                description.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["firewall"] {
        return match firewall::inventory() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["routing-info"] {
        return match routing::info() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["routing-delete"] {
        return match routing::disable() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, body] = args.as_slice() {
        if cmd == "routing-apply" {
            let value = match serde_json::from_str(body.to_str().unwrap_or_default()) {
                Ok(value) => value,
                Err(_) => return ExitCode::from(2),
            };
            return match routing::apply(value) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "firewall-info" {
            return match firewall::network(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
        if cmd == "firewall-delete" {
            return match firewall::remove(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name, body] = args.as_slice() {
        if cmd == "firewall-apply" {
            let value = match serde_json::from_str(body.to_str().unwrap_or_default()) {
                Ok(value) => value,
                Err(_) => return ExitCode::from(2),
            };
            return match firewall::apply(name.to_str().unwrap_or_default(), value) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name, description] = args.as_slice() {
        if cmd == "pool-update" {
            return match fabric::pool_update(
                name.to_str().unwrap_or_default(),
                description.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name, driver, description] = args.as_slice() {
        if cmd == "pool-create" {
            return match fabric::pool_create(
                name.to_str().unwrap_or_default(),
                driver.to_str().unwrap_or_default(),
                description.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["mounts"] {
        return match mounts::inventory() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, op] = args.as_slice() {
        if cmd == "ceph" {
            let args = match op.to_str().unwrap_or_default() {
                "status" => vec!["status"],
                "health" => vec!["health"],
                "mon" => vec!["mon", "stat"],
                "osd" => vec!["osd", "tree"],
                _ => return ExitCode::from(2),
            };
            return match ceph::command(&args) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
        if cmd == "zfs" {
            let result = match op.to_str().unwrap_or_default() {
                "pools" => zfs::pools(),
                "datasets" => zfs::datasets(),
                _ => Err(std::io::Error::other("unsupported zfs operation")),
            };
            return match result {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, filter] = args.as_slice() {
        if cmd == "images" {
            return match images::list(filter.to_str()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "image-delete" {
            return match images::remove(name.to_str().unwrap_or_default()) {
                Ok(()) => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["metrics"] {
        return match metrics::collect(Path::new("/proc")) {
            Ok(data) => {
                print!("{data}");
                ExitCode::SUCCESS
            }
            Err(e) => {
                eprintln!("metrics: {e}");
                ExitCode::FAILURE
            }
        };
    }
    if args == ["metrics-json"] {
        return match metrics::collect_json(Path::new("/proc")) {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["services"] {
        return match services::inventory() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["packages"] {
        return match packages::list() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["system"] {
        return match system::collect(Path::new("/")) {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, action] = args.as_slice() {
        if cmd == "host-action" {
            return match system::host_action(action.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["capabilities"] {
        return match capabilities::collect(Path::new("/")) {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if args == ["storage-capabilities"] {
        println!("{}", storage::capabilities());
        return ExitCode::SUCCESS;
    }
    if args == ["system-processes"] {
        return match system::processes() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, key] = args.as_slice() {
        if cmd == "sysctl-get" {
            return match system::sysctl_get(key.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, key, value] = args.as_slice() {
        if cmd == "sysctl-set" {
            return match system::sysctl_set(
                key.to_str().unwrap_or_default(),
                value.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, hostname] = args.as_slice() {
        if cmd == "hostname-set" {
            return match system::set_hostname(hostname.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["timezone-get"] {
        return match system::timezone_get() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, timezone] = args.as_slice() {
        if cmd == "timezone-set" {
            return match system::timezone_set(timezone.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, pid, signal] = args.as_slice() {
        if cmd == "process-signal" {
            return match system::signal_process(
                pid.to_str().unwrap_or_default(),
                signal.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args == ["machines"] {
        return match workload::machine::list() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    #[cfg(feature = "lxc")]
    if args == ["containers"] {
        return match workload::container::list() {
            Ok(data) => {
                println!("{data}");
                ExitCode::SUCCESS
            }
            Err(_) => ExitCode::FAILURE,
        };
    }
    #[cfg(feature = "lxc")]
    if let [cmd, name] = args.as_slice() {
        if cmd == "container-info" {
            return match workload::container::info(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    #[cfg(feature = "lxc")]
    if let [cmd, name, operation] = args.as_slice() {
        if cmd == "container-exec" {
            return match workload::container::exec(
                name.to_str().unwrap_or_default(),
                operation.to_str().unwrap_or_default(),
            ) {
                Ok(()) => ExitCode::SUCCESS,
                Err(error) => {
                    eprintln!("container-exec: {error}");
                    ExitCode::FAILURE
                }
            };
        }
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "workload-metrics" {
            return match workload::metrics::collect("machine", name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
        if cmd == "machine-info" {
            return match workload::machine::info(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
        if cmd == "machine-snapshots" {
            return match workload::machine::snapshots(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name, snap] = args.as_slice() {
        let result = match cmd.to_str().unwrap_or_default() {
            "machine-snapshot-create" => workload::machine::snapshot_create(
                name.to_str().unwrap_or_default(),
                snap.to_str().unwrap_or_default(),
            ),
            "machine-snapshot-restore" => workload::machine::snapshot_restore(
                name.to_str().unwrap_or_default(),
                snap.to_str().unwrap_or_default(),
            ),
            "machine-snapshot-delete" => workload::machine::snapshot_delete(
                name.to_str().unwrap_or_default(),
                snap.to_str().unwrap_or_default(),
            ),
            _ => return ExitCode::from(2),
        };
        return match result {
            Ok(()) => ExitCode::SUCCESS,
            Err(_) => ExitCode::FAILURE,
        };
    }
    if let [cmd, source, target] = args.as_slice() {
        if cmd == "machine-clone" {
            return match workload::machine::clone_machine(
                source.to_str().unwrap_or_default(),
                target.to_str().unwrap_or_default(),
            ) {
                Ok(()) => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "machine-console" {
            return match workload::machine::console(name.to_str().unwrap_or_default()) {
                Ok(()) => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name] = args.as_slice() {
        if cmd == "package" {
            return match packages::detail(name.to_str().unwrap_or_default()) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if let [cmd, name, operation] = args.as_slice() {
        if cmd == "workload-metrics" {
            return match workload::metrics::collect(
                name.to_str().unwrap_or_default(),
                operation.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
        if cmd == "service-action" {
            return match services::action(
                name.to_str().unwrap_or_default(),
                operation.to_str().unwrap_or_default(),
            ) {
                Ok(data) => {
                    println!("{data}");
                    ExitCode::SUCCESS
                }
                Err(_) => ExitCode::FAILURE,
            };
        }
    }
    if args != ["preflight"] {
        eprintln!(
            "usage: openvcp-engine preflight|metrics|metrics-json|workload-metrics <machine|container> <name>|system|host-action <reboot|reset>|system-processes|sysctl-get <key>|sysctl-set <key> <value>|hostname-set <name>|timezone-get|timezone-set <zone>|packages|package <name>|package-action <action> <name>|services|service-action <name> <action>|disks|images [machine]|templates|template-import <archive> <name> <os> <release> <variant> <description>|template-delete <name>|template-alias <name> <alias> <description>|firewall|firewall-info <network>|firewall-apply <network> <json>|firewall-delete <network>|routing-info|routing-apply <json>|routing-delete|pool-update <name> <description>|mounts|ceph <status|health|mon|osd>|zfs <pools|datasets>|pool-resources <name>|volumes <pool>|volume-info <pool> <name>|volume create <pool> <name> <size_mib>|volume delete <pool> <name>|machines|machine-info <name>|machine-clone <source> <target>|machine-console <name>|machine-snapshots <name>|machine-snapshot-create <name> <snapshot>|machine-snapshot-restore <name> <snapshot>|machine-snapshot-delete <name> <snapshot>|containers|container-info <name>|status <machine|container> <name>"
        );
        return ExitCode::from(2);
    }
    let mut passed = true;
    for (name, result) in checks(Path::new("/")) {
        let status = match result {
            Ok(true) => "present",
            Ok(false) => "missing",
            Err(e) if e.kind() == io::ErrorKind::NotFound => "missing",
            Err(e) => {
                eprintln!("{name}: {e}");
                "unknown"
            }
        };
        println!("{name}={status}");
        passed &= status == "present";
    }
    if passed {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_incomplete_node_and_regular_kvm_file() -> io::Result<()> {
        let root = std::env::temp_dir().join(format!("openvcp-test-{}", std::process::id()));
        fs::create_dir(&root)?;
        let dir = root.join("sys/fs/cgroup");
        fs::create_dir_all(&dir)?;
        let file = dir.join("cgroup.controllers");
        assert_eq!(
            controllers(&root).unwrap_err().kind(),
            io::ErrorKind::NotFound
        );
        fs::write(&file, "cpuset memory pids")?;
        assert!(!controllers(&root)?);
        fs::write(&file, "memory cpu io pids\n")?;
        assert!(controllers(&root)?);
        fs::create_dir(root.join("dev"))?;
        fs::write(root.join("dev/kvm"), "")?;
        assert!(checks(&root)
            .iter()
            .any(|(key, value)| *key == "kvm-char-device" && matches!(value, Ok(false))));
        fs::remove_dir_all(root)
    }
}
