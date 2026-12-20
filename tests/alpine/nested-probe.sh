#!/bin/sh
# Only called from the disposable L1 ramdisk.
set -eu
test "$$" -ne 1
grep -qw "rdinit=/nested-init" /proc/cmdline
test -f /nested-init
test -f /nested/initrd
if grep -qw vmx /proc/cpuinfo; then
    modprobe kvm_intel
elif grep -qw svm /proc/cpuinfo; then
    modprobe kvm_amd
else
    echo 'Nested CPU extensions unavailable'
    exit 1
fi
test -c /dev/kvm
chown openvcp-agent /dev/kvm
chmod 0600 /dev/kvm
mkdir -p /run/openvcp
install -d -m 0700 -o openvcp-agent -g openvcp-agent /run/l2 /run/openvcp/qmp
su openvcp-agent -s /bin/sh -c '
    set -eu
    cd /run/l2
    mkfifo input
    exec 3<>input
    qemu-system-x86_64 -machine q35,accel=kvm -cpu host -m 960 -smp 1 \
        -nodefaults -no-user-config -no-reboot -display none -monitor none -nic none \
        -qmp unix:/run/openvcp/qmp/nested.sock,server=on,wait=off \
        -serial file:serial.log -qmp stdio -S -kernel /nested/kernel -initrd /nested/initrd \
        -append "console=ttyS0 quiet rdinit=/init panic=-1" <input >qmp.log 3>&- &
    pid=$!
    trap "kill $pid 2>/dev/null || true" EXIT
    echo "{\"execute\":\"qmp_capabilities\"}" >&3
    echo "{\"execute\":\"query-kvm\",\"id\":2}" >&3
    for i in $(seq 1 15); do
        grep -q "enabled" qmp.log && break
        kill -0 "$pid"
        sleep 1
    done
    reply=$(tr -d " " <qmp.log | grep -F "\"id\":2")
    echo "$reply" | grep -F "\"present\":true" | grep -F "\"enabled\":true"
    echo "{\"execute\":\"cont\"}" >&3
    for i in 1 2 3; do
        state=$(ovc machine status nested)
        echo "Nested machine state $state"
        test "$state" = running && break
        sleep 1
    done
    test "$state" = running
    wait "$pid"
    trap - EXIT
    grep -F "Kernel $(cat /etc/openvcp/kernel-release)" serial.log
    grep -F "Openvcp standalone boot passed" serial.log
'
echo 'Openvcp nested KVM boot passed'

# Isolated fixture in the guest ramdisk, with no host mounts or interfaces.
mountpoint -q /sys/fs/cgroup || mount -t cgroup2 none /sys/fs/cgroup
echo '+cpu +memory +pids' > /sys/fs/cgroup/cgroup.subtree_control
base=/var/lib/openvcp/lxc
dir=$base/lab
root=$dir/rootfs
mkdir "$dir"
mkdir -p "$root/bin" "$root/lib" "$root/dev" "$root/proc"
cp /bin/busybox "$root/bin/"
cp -L /lib/ld-musl-x86_64.so.1 "$root/lib/"
ln -s busybox "$root/bin/sh"
cat > "$root/init" <<'INIT'
#!/bin/sh
echo ready >/ready
exec /bin/busybox sleep 120
INIT
chmod 0755 "$root/init"
chown -R 100000:100000 "$root"
cat > "$dir/config" <<CONFIG
lxc.uts.name = lab
lxc.rootfs.path = dir:$root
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
CONFIG
test "$(ovc container status lab)" = stopped
lxc-start -P "$base" -n lab -d -l DEBUG -o /run/lab.log || {
    tail -12 /run/lab.log
    exit 1
}
for i in 1 2 3 4 5; do
    test -f "$root/ready" && break
    sleep 1
done
test "$(cat "$root/ready")" = ready
test "$(ovc container status lab)" = running
pid=$(lxc-info -P "$base" -n lab -pH)
test "$(awk '/^Uid:/ {print $2}' /proc/"$pid"/status)" = 100000
cg=/sys/fs/cgroup$(cut -d: -f3 /proc/"$pid"/cgroup)
test "$(cat "$cg/memory.max")" = 67108864
test "$(cat "$cg/pids.max")" = 32
test "$(cat "$cg/cpu.max")" = '50000 100000'
lxc-stop -P "$base" -n lab -k
test "$(ovc container status lab)" = stopped
echo 'Openvcp unprivileged LXC lifecycle passed'
