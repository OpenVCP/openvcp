fn main() {
    #[cfg(feature = "lxc")]
    {
        println!("cargo:rerun-if-changed=src/lxc.c");
        let lxc = pkg_config::Config::new()
            .cargo_metadata(false)
            .probe("lxc")
            .expect("install liblxc headers and pkgconf");
        cc::Build::new()
            .file("src/lxc.c")
            .includes(lxc.include_paths)
            .compile("openvcp_lxc");
        pkg_config::probe_library("lxc").expect("link liblxc");
    }
}
