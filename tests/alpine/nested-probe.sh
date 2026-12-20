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
install -d -m 0700 -o openvcp-agent -g openvcp-agent /run/l2 /run/openvcp/qmp /var/lib/openvcp/machines
mkdir -p /usr/share/openvcp/images/lab
mv /nested/kernel /nested/initrd /usr/share/openvcp/images/lab/
su openvcp-agent -s /bin/sh -c '
    set -eu
    cd /run/l2
    if ovc mc create bad missing 1 960 2>/dev/null; then exit 1; fi
    ovc mc create nested --image lab --cpu 1 --memory 960 --disk 16
    if ovc mc create nested lab 1 960 2>/dev/null; then exit 1; fi
    test "$(ovc mc status nested)" = stopped
    ovc mc start nested >serial.log &
    pid=$!
    wait_state() {
        for i in $(seq 1 80); do
            if [ "$(ovc mc status nested 2>/dev/null || true)" = "$1" ]; then
                echo "Engine state $1"
                return 0
            fi
            sleep 0.1
        done
        return 1
    }
    wait_state running
    ovc mc list --output json | grep -F nested
    ovc mc pause nested
    wait_state paused
    if ovc mc start nested 2>/dev/null; then exit 1; fi
    ovc mc resume nested
    wait_state running
    wait "$pid"
    wait_state stopped
    test "$(stat -c %s /var/lib/openvcp/machines/nested.raw)" = 16777216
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
trap 'exit 0' PWR TERM
echo ready >/ready
while :; do /bin/busybox sleep 1; done
INIT
chmod 0755 "$root/init"
chown -R 100000:100000 "$root"
ovc ct create lab
if ovc ct create lab 2>/dev/null; then exit 1; fi
test "$(ovc ct status lab)" = stopped
cp "$dir/config" "$dir/expected"
echo "# changed" >> "$dir/config"
if ovc ct start lab 2>/dev/null; then exit 1; fi
mv "$dir/expected" "$dir/config"
ovc ct start lab
for i in 1 2 3 4 5; do
    test -f "$root/ready" && break
    sleep 1
done
test "$(cat "$root/ready")" = ready
test "$(ovc ct status lab)" = running
pid=$(lxc-info -P "$base" -n lab -pH)
test "$(awk '/^Uid:/ {print $2}' /proc/"$pid"/status)" = 100000
cg=/sys/fs/cgroup$(cut -d: -f3 /proc/"$pid"/cgroup)
test "$(cat "$cg/memory.max")" = 67108864
test "$(cat "$cg/pids.max")" = 32
test "$(cat "$cg/cpu.max")" = '50000 100000'
ovc ct shutdown lab
test "$(ovc ct status lab)" = stopped
ovc ct start lab
test "$(ovc ct status lab)" = running
if ovc ct force-stop lab 2>/dev/null; then exit 1; fi
ovc ct list --output yaml | grep -F "name: lab"
ovc sys uptime
ovc hw memory info
ovc ct force-stop lab --yes
test "$(ovc ct status lab)" = stopped
echo 'Openvcp unprivileged LXC lifecycle passed'
