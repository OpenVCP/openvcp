package main

import (
	"os"
	"syscall"
)

// KVM_GET_API_VERSION from linux/kvm.h is a read-only query on the KVM
// system descriptor. It never creates a VM or reserves CPU or memory.
func kvmAvailable(device, monitor string) bool {
	executable, err := os.Stat(monitor)
	if err != nil || !executable.Mode().IsRegular() || syscall.Access(monitor, 1) != nil {
		return false
	}
	const getVersion = 0xae00
	const kvmDevice = 10<<8 | 232 // Linux misc major and KVM minor on x86_64.
	const supportedVersion = 12
	fd, err := syscall.Open(device, syscall.O_RDWR|syscall.O_NOFOLLOW|syscall.O_CLOEXEC|syscall.O_NONBLOCK, 0)
	if err != nil {
		return false
	}
	defer syscall.Close(fd)
	var stat syscall.Stat_t
	if syscall.Fstat(fd, &stat) != nil || stat.Mode&syscall.S_IFMT != syscall.S_IFCHR || stat.Rdev != kvmDevice {
		return false
	}
	version, _, errno := syscall.Syscall(syscall.SYS_IOCTL, uintptr(fd), getVersion, 0)
	return errno == 0 && version == supportedVersion
}

func machineAccess() bool {
	return kvmAvailable("/dev/kvm", "/usr/bin/qemu-system-x86_64")
}
