package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"os/exec"
	"strconv"
	"time"

	api "github.com/OpenVCP/openvcp/control-plane/openvcp-api"
)

// A single read at a time. Neither the request path nor the Manager's
// environment (including database credentials) reaches the Engine.
var diskSlot = make(chan struct{}, 1)

func localDisks(parent context.Context) (json.RawMessage, error) {
	return localInventory(parent, "disks")
}

func localMetrics(parent context.Context) (json.RawMessage, error) {
	return localInventory(parent, "metrics-json")
}

func localPoolResources(parent context.Context, name string) (json.RawMessage, error) {
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "/usr/libexec/openvcp/openvcp-engine", "pool-resources", name)
	cmd.Env = []string{"LC_ALL=C"}
	cmd.WaitDelay = time.Second
	return cmd.Output()
}

func localStorageCapabilities(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "storage-capabilities")
}
func localPoolUpdate(parent context.Context, name, description string) (json.RawMessage, error) {
	return localEngineCommand(parent, "pool-update", name, description)
}
func localPoolCreate(parent context.Context, name, driver, description string) error {
	_, err := localEngineCommand(parent, "pool-create", name, driver, description)
	return err
}

func localVolumes(parent context.Context, pool string) (json.RawMessage, error) {
	return localEngineCommand(parent, "volumes", pool)
}
func localVolume(parent context.Context, pool, name string) (json.RawMessage, error) {
	return localEngineCommand(parent, "volume-info", pool, name)
}
func localVolumeCreate(parent context.Context, pool, name string, size uint64) error {
	_, err := localEngineCommand(parent, "volume", "create", pool, name, strconv.FormatUint(size, 10))
	return err
}
func localVolumeDelete(parent context.Context, pool, name string) error {
	_, err := localEngineCommand(parent, "volume", "delete", pool, name)
	return err
}
func localVolumeResize(parent context.Context, pool, name string, size uint64) error {
	_, err := localEngineCommand(parent, "volume", "resize", pool, name, strconv.FormatUint(size, 10))
	return err
}

func localServices(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "services")
}
func localPackages(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "packages")
}
func localPackage(parent context.Context, name string) (json.RawMessage, error) {
	return localEngineCommand(parent, "package", name)
}
func localPackageAction(parent context.Context, name, operation string) (json.RawMessage, error) {
	return localEngineCommand(parent, "package-action", operation, name)
}
func localPackageUpdateAll(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "package-update-all")
}
func localSystem(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "system")
}
func localProcesses(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "system-processes")
}
func localSysctlGet(parent context.Context, key string) (json.RawMessage, error) {
	return localEngineCommand(parent, "sysctl-get", key)
}
func localSysctlSet(parent context.Context, key, value string) (json.RawMessage, error) {
	return localEngineCommand(parent, "sysctl-set", key, value)
}
func localHostnameSet(parent context.Context, hostname string) (json.RawMessage, error) {
	return localEngineCommand(parent, "hostname-set", hostname)
}
func localTimezoneGet(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "timezone-get")
}
func localTimezoneSet(parent context.Context, timezone string) (json.RawMessage, error) {
	return localEngineCommand(parent, "timezone-set", timezone)
}
func localProcessSignal(parent context.Context, pid, signal string) (json.RawMessage, error) {
	return localEngineCommand(parent, "process-signal", pid, signal)
}

func localMachines(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "machines")
}

func localMachine(parent context.Context, name string) (json.RawMessage, error) {
	payload, err := localEngineCommand(parent, "machine-info", name)
	if err == nil {
		return payload, nil
	}
	return localEngineCommand(parent, "container-info", name)
}

func localMachineCreate(parent context.Context, spec api.MachineSpec) error {
	args := []string{"machine", "create", spec.Name, spec.Image, strconv.FormatUint(spec.CPUs, 10), strconv.FormatUint(spec.MemoryMiB, 10)}
	if spec.DiskMiB != nil {
		args = append(args, strconv.FormatUint(*spec.DiskMiB, 10))
	}
	_, err := localEngineCommand(parent, args...)
	return err
}

func localMachineAction(parent context.Context, name, action string) error {
	if action == "resume" {
		action = "cont"
	}
	if action == "reset" {
		action = "restart"
	}
	_, err := localEngineCommand(parent, "machine", action, name)
	if err == nil {
		return nil
	}
	containerAction := action
	if action == "restart" || action == "reset" {
		containerAction = "shutdown"
	}
	_, containerErr := localEngineCommand(parent, "container", containerAction, name)
	return containerErr
}

func localMachineDelete(parent context.Context, name string) error {
	_, err := localEngineCommand(parent, "machine", "delete", name)
	if err == nil {
		return nil
	}
	_, containerErr := localEngineCommand(parent, "container", "delete", name)
	return containerErr
}
func localMachineRename(parent context.Context, source, target string) error {
	_, err := localEngineCommand(parent, "machine", "rename", source, target)
	return err
}
func localMachineClone(parent context.Context, source, target string) error {
	_, err := localEngineCommand(parent, "machine-clone", source, target)
	return err
}
func localMachineSnapshots(parent context.Context, name string) (json.RawMessage, error) {
	return localEngineCommand(parent, "machine-snapshots", name)
}
func localMachineSnapshotCreate(parent context.Context, name, snap string) error {
	_, err := localEngineCommand(parent, "machine-snapshot-create", name, snap)
	return err
}
func localMachineSnapshotRestore(parent context.Context, name, snap string) error {
	_, err := localEngineCommand(parent, "machine-snapshot-restore", name, snap)
	return err
}
func localMachineSnapshotDelete(parent context.Context, name, snap string) error {
	_, err := localEngineCommand(parent, "machine-snapshot-delete", name, snap)
	return err
}

func localContainers(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "containers")
}

func localInstances(parent context.Context, typeFilter string) (json.RawMessage, error) {
	var machines, containers struct {
		Data []map[string]any `json:"data"`
	}
	machinePayload, err := localMachines(parent)
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(machinePayload, &machines); err != nil {
		return nil, err
	}
	containerPayload, err := localContainers(parent)
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(containerPayload, &containers); err != nil {
		return nil, err
	}
	data := make([]map[string]any, 0, len(machines.Data)+len(containers.Data))
	for _, item := range machines.Data {
		item["type"] = "virtual-machine"
		if typeFilter == "" || typeFilter == "virtual-machine" {
			data = append(data, item)
		}
	}
	for _, item := range containers.Data {
		item["type"] = "container"
		if typeFilter == "" || typeFilter == "container" {
			data = append(data, item)
		}
	}
	return json.Marshal(map[string]any{"data": data})
}

func localInstance(parent context.Context, name string) (json.RawMessage, error) {
	if payload, err := localMachine(parent, name); err == nil {
		return payload, nil
	}
	return localContainer(parent, name)
}

func localInstanceCreate(parent context.Context, spec api.InstanceSpec) error {
	if spec.Type == "container" {
		if spec.Rootfs == "" {
			return errors.New("container rootfs is required")
		}
		_, err := localEngineCommand(parent, "container", "create", spec.Name, spec.Rootfs)
		return err
	}
	return localMachineCreate(parent, spec.MachineSpec)
}

func localInstanceUpdate(parent context.Context, name string, cpus, memory uint64) error {
	_, err := localEngineCommand(parent, "machine", "update", name, strconv.FormatUint(cpus, 10), strconv.FormatUint(memory, 10))
	if err == nil {
		return nil
	}
	_, containerErr := localEngineCommand(parent, "container", "update", name, strconv.FormatUint(cpus, 10), strconv.FormatUint(memory, 10), "32")
	return containerErr
}

func localImages(parent context.Context, imageType string) (json.RawMessage, error) {
	if imageType == "" {
		return localEngineCommand(parent, "images")
	}
	return localEngineCommand(parent, "images", imageType)
}
func localHostRuntime(parent context.Context, _ string) (json.RawMessage, error) {
	return localEngineCommand(parent, "system")
}
func localHostAction(parent context.Context, name, action string) (json.RawMessage, error) {
	payload, err := localHostRuntime(parent, name)
	if err != nil {
		return nil, err
	}
	var report struct {
		Hostname string `json:"hostname"`
	}
	if err := json.Unmarshal(payload, &report); err != nil || report.Hostname != name {
		return nil, errors.New("host is not the local native engine")
	}
	return localEngineCommand(parent, "host-action", action)
}
func localConsoleDial(parent context.Context, name string) (io.ReadWriteCloser, error) {
	if name == "" || len(name) > 63 {
		return nil, errors.New("invalid console name")
	}
	for _, b := range []byte(name) {
		if !((b >= 'a' && b <= 'z') || (b >= '0' && b <= '9') || b == '-') {
			return nil, errors.New("invalid console name")
		}
	}
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	return (&net.Dialer{}).DialContext(ctx, "unix", "/run/openvcp/console/"+name+".sock")
}
func localImageDelete(parent context.Context, name string) error {
	_, err := localEngineCommand(parent, "image-delete", name)
	return err
}
func localTemplates(parent context.Context, kind string) (json.RawMessage, error) {
	return localEngineCommand(parent, "templates")
}
func localTemplateImport(parent context.Context, name, osName, release, variant, description, data string) (json.RawMessage, error) {
	file, err := os.CreateTemp("/run/openvcp", "template-upload-")
	if err != nil {
		return nil, err
	}
	path := file.Name()
	defer os.Remove(path)
	if _, err = file.WriteString(data); err != nil {
		_ = file.Close()
		return nil, err
	}
	if err = file.Close(); err != nil {
		return nil, err
	}
	return localEngineCommand(parent, "template-import", path, name, osName, release, variant, description)
}
func localTemplateDelete(parent context.Context, name string) error {
	_, err := localEngineCommand(parent, "template-delete", name)
	return err
}
func localTemplateAlias(parent context.Context, name, alias, description string) (json.RawMessage, error) {
	return localEngineCommand(parent, "template-alias", name, alias, description)
}
func localTemplateArchive(parent context.Context, name string) ([]byte, error) {
	if name == "" {
		return nil, errors.New("invalid template name")
	}
	for _, b := range []byte(name) {
		if !((b >= 'a' && b <= 'z') || (b >= '0' && b <= '9') || b == '-') {
			return nil, errors.New("invalid template name")
		}
	}
	return os.ReadFile("/var/lib/openvcp/templates/" + name + ".archive")
}
func localFirewall(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "firewall")
}
func localFirewallNetwork(parent context.Context, name string) (json.RawMessage, error) {
	return localEngineCommand(parent, "firewall-info", name)
}
func localFirewallApply(parent context.Context, name string, body json.RawMessage) (json.RawMessage, error) {
	return localEngineCommand(parent, "firewall-apply", name, string(body))
}
func localFirewallDelete(parent context.Context, name string) (json.RawMessage, error) {
	return localEngineCommand(parent, "firewall-delete", name)
}
func localMounts(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "mounts")
}

func localRouting(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "routing-info")
}
func localRoutingApply(parent context.Context, body json.RawMessage) (json.RawMessage, error) {
	return localEngineCommand(parent, "routing-apply", string(body))
}
func localRoutingDelete(parent context.Context) (json.RawMessage, error) {
	return localEngineCommand(parent, "routing-delete")
}
func localCeph(parent context.Context, operation string) (json.RawMessage, error) {
	return localEngineCommand(parent, "ceph", operation)
}
func localZfs(parent context.Context, operation string) (json.RawMessage, error) {
	return localEngineCommand(parent, "zfs", operation)
}

func localContainer(parent context.Context, name string) (json.RawMessage, error) {
	return localEngineCommand(parent, "container-info", name)
}

func localContainerCreate(parent context.Context, name string) error {
	_, err := localEngineCommand(parent, "container", "create", name, "/var/lib/openvcp/templates/"+name+".rootfs")
	return err
}

func localContainerAction(parent context.Context, name, action string) error {
	_, err := localEngineCommand(parent, "container", action, name)
	return err
}

func localContainerExec(parent context.Context, name, operation string) ([]byte, error) {
	return localEngineCommand(parent, "container-exec", name, operation)
}

func localService(parent context.Context, name, operation string) (json.RawMessage, error) {
	return localEngineCommand(parent, "service-action", name, operation)
}

func localEngineCommand(parent context.Context, args ...string) (json.RawMessage, error) {
	ctx, cancel := context.WithTimeout(parent, 10*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "/usr/libexec/openvcp/openvcp-engine", args...)
	cmd.Env = []string{"LC_ALL=C"}
	cmd.WaitDelay = time.Second
	return cmd.Output()
}

func localInventory(parent context.Context, kind string) (json.RawMessage, error) {
	switch kind {
	case "disks", "networks", "interfaces", "pools", "routes", "metrics-json":
	default:
		return nil, errors.New("invalid inventory")
	}
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	select {
	case diskSlot <- struct{}{}:
		defer func() { <-diskSlot }()
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	cmd := exec.CommandContext(ctx, "/usr/libexec/openvcp/openvcp-engine", kind)
	cmd.Env = []string{"LC_ALL=C"}
	cmd.WaitDelay = time.Second
	return cmd.Output()
}

func createLocal(ctx context.Context, kind, name string) string {
	return fabricAction(ctx, "create", kind, name)
}

func deleteLocal(ctx context.Context, kind, name string) string {
	return fabricAction(ctx, "delete", kind, name)
}

func updateLocal(ctx context.Context, operation, name, value string) string {
	if operation != "interface-state" && operation != "interface-mtu" {
		return "failed"
	}
	verb := "set-state"
	if operation == "interface-mtu" {
		verb = "set-mtu"
	}
	return fabricAction(ctx, verb, "interface", name+" "+value)
}

// fabricAction carries "<verb> <kind> <name>" over the private socket only.
func fabricAction(ctx context.Context, action, kind, name string) string {
	deadline := time.Now().Add(4 * time.Second)
	conn, err := (&net.Dialer{Deadline: deadline}).DialContext(ctx, "unix", "/run/openvcp-driver/control.sock")
	if err != nil {
		return "failed"
	}
	defer conn.Close()
	if conn.SetDeadline(deadline) != nil {
		return "failed"
	}
	if _, err = io.WriteString(conn, action+" "+kind+" "+name); err != nil {
		return "unknown"
	}
	if conn.(*net.UnixConn).CloseWrite() != nil {
		return "unknown"
	}
	data, err := io.ReadAll(io.LimitReader(conn, 32))
	if err != nil {
		return "unknown"
	}
	return string(data)
}
