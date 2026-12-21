package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"time"
)

type Fabric struct {
	Inventory              func(context.Context, string) (json.RawMessage, error)
	Metrics                func(context.Context) (json.RawMessage, error)
	Resources              func(context.Context, string) (json.RawMessage, error)
	StorageCapabilities    func(context.Context) (json.RawMessage, error)
	Volumes                func(context.Context, string) (json.RawMessage, error)
	Volume                 func(context.Context, string, string) (json.RawMessage, error)
	VolumeCreate           func(context.Context, string, string, uint64) error
	VolumeDelete           func(context.Context, string, string) error
	VolumeResize           func(context.Context, string, string, uint64) error
	Services               func(context.Context) (json.RawMessage, error)
	Service                func(context.Context, string, string) (json.RawMessage, error)
	Packages               func(context.Context) (json.RawMessage, error)
	Package                func(context.Context, string) (json.RawMessage, error)
	PackageAction          func(context.Context, string, string) (json.RawMessage, error)
	PackageUpdateAll       func(context.Context) (json.RawMessage, error)
	System                 func(context.Context) (json.RawMessage, error)
	Processes              func(context.Context) (json.RawMessage, error)
	SysctlGet              func(context.Context, string) (json.RawMessage, error)
	SysctlSet              func(context.Context, string, string) (json.RawMessage, error)
	HostnameSet            func(context.Context, string) (json.RawMessage, error)
	TimezoneGet            func(context.Context) (json.RawMessage, error)
	TimezoneSet            func(context.Context, string) (json.RawMessage, error)
	ProcessSignal          func(context.Context, string, string) (json.RawMessage, error)
	Machines               func(context.Context) (json.RawMessage, error)
	Machine                func(context.Context, string) (json.RawMessage, error)
	MachineCreate          func(context.Context, MachineSpec) error
	MachineAction          func(context.Context, string, string) error
	MachineDelete          func(context.Context, string) error
	MachineRename          func(context.Context, string, string) error
	MachineClone           func(context.Context, string, string) error
	MachineSnapshots       func(context.Context, string) (json.RawMessage, error)
	MachineSnapshotCreate  func(context.Context, string, string) error
	MachineSnapshotRestore func(context.Context, string, string) error
	MachineSnapshotDelete  func(context.Context, string, string) error
	Containers             func(context.Context) (json.RawMessage, error)
	Container              func(context.Context, string) (json.RawMessage, error)
	ContainerCreate        func(context.Context, string) error
	ContainerAction        func(context.Context, string, string) error
	ContainerExec          func(context.Context, string, string) ([]byte, error)
	Instances              func(context.Context, string) (json.RawMessage, error)
	Instance               func(context.Context, string) (json.RawMessage, error)
	InstanceCreate         func(context.Context, InstanceSpec) error
	InstanceUpdate         func(context.Context, string, uint64, uint64) error
	Images                 func(context.Context, string) (json.RawMessage, error)
	ImageDelete            func(context.Context, string) error
	Templates              func(context.Context, string) (json.RawMessage, error)
	TemplateImport         func(context.Context, string, string, string, string, string, string) (json.RawMessage, error)
	TemplateDelete         func(context.Context, string) error
	TemplateAlias          func(context.Context, string, string, string) (json.RawMessage, error)
	TemplateArchive        func(context.Context, string) ([]byte, error)
	HostRuntime            func(context.Context, string) (json.RawMessage, error)
	HostAction             func(context.Context, string, string) (json.RawMessage, error)
	ConsoleDial            func(context.Context, string) (io.ReadWriteCloser, error)
	Firewall               func(context.Context) (json.RawMessage, error)
	FirewallNetwork        func(context.Context, string) (json.RawMessage, error)
	FirewallApply          func(context.Context, string, json.RawMessage) (json.RawMessage, error)
	FirewallDelete         func(context.Context, string) (json.RawMessage, error)
	Mounts                 func(context.Context) (json.RawMessage, error)
	Routing                func(context.Context) (json.RawMessage, error)
	RoutingApply           func(context.Context, json.RawMessage) (json.RawMessage, error)
	RoutingDelete          func(context.Context) (json.RawMessage, error)
	Ceph                   func(context.Context, string) (json.RawMessage, error)
	Zfs                    func(context.Context, string) (json.RawMessage, error)
	PoolUpdate             func(context.Context, string, string) (json.RawMessage, error)
	PoolCreate             func(context.Context, string, string, string) error
	Create                 func(context.Context, string, string) string
	Delete                 func(context.Context, string, string) string
	Update                 func(context.Context, string, string, string) string
	Audit                  func(context.Context, Scope, string, string, string) error
}

func (f Fabric) machineList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Machines == nil {
			unavailable(w)
			return
		}
		payload, err := f.Machines(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, http.StatusOK, payload)
	}
}

func (f Fabric) machineInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Machine == nil {
			unavailable(w)
			return
		}
		payload, err := f.Machine(r.Context(), r.PathValue("name"))
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, http.StatusOK, payload)
	}
}

func (f Fabric) systemInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.System == nil {
			unavailable(w)
			return
		}
		payload, err := f.System(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) processList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Processes == nil {
			unavailable(w)
			return
		}
		payload, err := f.Processes(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) ipList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Inventory == nil {
			unavailable(w)
			return
		}
		payload, err := f.Inventory(r.Context(), "interfaces")
		if err != nil {
			unavailable(w)
			return
		}
		var report struct {
			Data []struct {
				Name      string   `json:"name"`
				Addresses []string `json:"addresses"`
			} `json:"data"`
		}
		if json.Unmarshal(payload, &report) != nil {
			unavailable(w)
			return
		}
		data := make([]map[string]string, 0)
		for _, iface := range report.Data {
			for _, address := range iface.Addresses {
				data = append(data, map[string]string{"interface": iface.Name, "address": address})
			}
		}
		reply(w, 200, map[string]any{"data": data})
	}
}

func (f Fabric) sysctlGet() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.SysctlGet == nil {
			unavailable(w)
			return
		}
		payload, err := f.SysctlGet(r.Context(), r.PathValue("key"))
		if err != nil || !json.Valid(payload) {
			reply(w, 400, map[string]string{"detail": "invalid or unavailable sysctl"})
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) hostnameSet() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.HostnameSet == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			Hostname string `json:"hostname"`
			Confirm  bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || req.Hostname == "" {
			reply(w, 400, map[string]string{"detail": "hostname and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "hostname.update", req.Hostname, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.HostnameSet(r.Context(), req.Hostname)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "hostname.update", req.Hostname, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "hostname audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "hostname update failed"})
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) timezoneGet() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.TimezoneGet == nil {
			unavailable(w)
			return
		}
		payload, err := f.TimezoneGet(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) timezoneSet() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.TimezoneSet == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			Timezone string `json:"timezone"`
			Confirm  bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || req.Timezone == "" {
			reply(w, 400, map[string]string{"detail": "timezone and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "timezone.update", req.Timezone, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.TimezoneSet(r.Context(), req.Timezone)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "timezone.update", req.Timezone, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "timezone audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "timezone update failed"})
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) processSignal() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.ProcessSignal == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		pid := r.PathValue("pid")
		var req struct {
			Signal  string `json:"signal"`
			Confirm bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || req.Signal == "" {
			reply(w, 400, map[string]string{"detail": "signal and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "process.signal", pid, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.ProcessSignal(r.Context(), pid, req.Signal)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "process.signal", pid, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "signal audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "signal failed"})
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) sysctlSet() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.SysctlSet == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			Key     string `json:"key"`
			Value   string `json:"value"`
			Confirm bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || req.Key == "" || req.Value == "" {
			reply(w, 400, map[string]string{"detail": "key, value and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "sysctl.update", req.Key, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.SysctlSet(r.Context(), req.Key, req.Value)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "sysctl.update", req.Key, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "sysctl audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "sysctl update failed"})
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) packageList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Packages == nil {
			unavailable(w)
			return
		}
		payload, err := f.Packages(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) packageDetail() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Package == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		payload, err := f.Package(r.Context(), name)
		if err != nil || !json.Valid(payload) {
			reply(w, 400, map[string]string{"detail": "invalid or unavailable package"})
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) packageMutation(operation string) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.PackageAction == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || !req.Confirm || dec.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "confirmation required"})
			return
		}
		if err := f.Audit(r.Context(), s, "package."+operation, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.PackageAction(r.Context(), name, operation)
		result := "updated"
		code := 200
		if err != nil {
			result = "failed"
			code = 503
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "package."+operation, name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "package operation audit failed"})
			return
		}
		if err != nil {
			reply(w, code, map[string]string{"detail": "APK operation failed"})
			return
		}
		reply(w, code, payload)
	}
}

func (f Fabric) packageUpdateAll() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.PackageUpdateAll == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || !req.Confirm || dec.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "confirmation required"})
			return
		}
		if err := f.Audit(r.Context(), s, "package.update-all", "system", "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.PackageUpdateAll(r.Context())
		result := "updated"
		code := 200
		if err != nil {
			result = "failed"
			code = 503
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "package.update-all", "system", result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "package operation audit failed"})
			return
		}
		if err != nil {
			reply(w, code, map[string]string{"detail": "APK update failed"})
			return
		}
		reply(w, code, payload)
	}
}

func (f Fabric) serviceList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Services == nil {
			unavailable(w)
			return
		}
		payload, err := f.Services(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) serviceAction() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.Service == nil {
			unavailable(w)
			return
		}
		name, operation := r.PathValue("name"), r.PathValue("action")
		if f.Audit != nil {
			if err := f.Audit(r.Context(), s, "service."+operation, name, "requested"); err != nil {
				unavailable(w)
				return
			}
		}
		payload, err := f.Service(r.Context(), name, operation)
		if err != nil || !json.Valid(payload) {
			if f.Audit != nil {
				_ = f.Audit(context.WithoutCancel(r.Context()), s, "service."+operation, name, "failed")
			}
			reply(w, 503, map[string]string{"detail": "OpenRC operation failed"})
			return
		}
		if f.Audit != nil {
			if err := f.Audit(context.WithoutCancel(r.Context()), s, "service."+operation, name, "updated"); err != nil {
				reply(w, 503, map[string]string{"detail": "service changed but audit failed"})
				return
			}
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) resources() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		name := r.PathValue("name")
		if !localName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid local name"})
			return
		}
		if f.Resources == nil {
			unavailable(w)
			return
		}
		payload, err := f.Resources(r.Context(), name)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) metrics() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Metrics == nil {
			unavailable(w)
			return
		}
		payload, err := f.Metrics(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

// update applies only Engine-owned link mutations. The operation and value
// are validated by the API before reaching the private Engine socket.
func (f Fabric) update(operation string) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.Update == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if (operation == "interface-state" || operation == "interface-mtu") && (!interfaceName.MatchString(name) || name == "lo") {
			reply(w, 400, map[string]string{"detail": "invalid interface name"})
			return
		}
		if operation != "interface-state" && operation != "interface-mtu" && !localName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid local name"})
			return
		}
		var req struct {
			State string `json:"state"`
			MTU   int    `json:"mtu"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil || d.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "invalid interface update"})
			return
		}
		value := req.State
		if operation == "interface-state" && value != "up" && value != "down" {
			reply(w, 400, map[string]string{"detail": "state must be 'up' or 'down'"})
			return
		}
		if operation == "interface-mtu" {
			if req.MTU < 576 || req.MTU > 65535 {
				reply(w, 400, map[string]string{"detail": "mtu must be between 576 and 65535"})
				return
			}
			value = strconv.Itoa(req.MTU)
		}
		action := operation + ".update"
		if err := f.Audit(r.Context(), s, action, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		result := f.Update(r.Context(), operation, name, value)
		code := http.StatusServiceUnavailable
		if result == "updated" {
			code = http.StatusOK
		}
		ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 2*time.Second)
		defer cancel()
		if err := f.Audit(ctx, s, action, name, result); err != nil {
			reply(w, 503, map[string]string{"detail": "check interface and audit before retrying"})
			return
		}
		reply(w, code, map[string]string{"name": name, "status": result})
	}
}

var localName = regexp.MustCompile("^[a-z][a-z0-9-]{0,9}$")
var hostName = regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9.-]{0,127}$")
var roleName = regexp.MustCompile("^[A-Za-z][A-Za-z0-9_-]{0,63}$")
var interfaceName = regexp.MustCompile("^[A-Za-z0-9_.-]{1,15}$")

// fabricReport accepts only the engine inventory envelope {"data":[...]}.
type fabricReport struct {
	Data []json.RawMessage `json:"data"`
}

func (f Fabric) list(kind string) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Inventory == nil {
			unavailable(w)
			return
		}
		payload, err := f.Inventory(r.Context(), kind)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

// detail serves one managed resource filtered from the same engine inventory
// used by list. The client-supplied name never reaches the Engine process.
func (f Fabric) detail(kind string) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		name := r.PathValue("name")
		if !localName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "Invalid name"})
			return
		}
		if f.Inventory == nil {
			unavailable(w)
			return
		}
		payload, err := f.Inventory(r.Context(), kind)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		var report fabricReport
		if json.Unmarshal(payload, &report) != nil || report.Data == nil {
			unavailable(w)
			return
		}
		for _, raw := range report.Data {
			var item struct{ Name string }
			if json.Unmarshal(raw, &item) == nil && item.Name == name {
				reply(w, 200, raw)
				return
			}
		}
		resource := "Network"
		if kind == "pools" {
			resource = "Storage pool"
		}
		reply(w, 400, map[string]string{"detail": resource + " not found"})
	}
}
func (f Fabric) create(kind string) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.Create == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			Name        string `json:"name"`
			Driver      string `json:"driver"`
			Description string `json:"description"`
			Confirm     bool   `json:"confirm"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		driver := map[string]string{"pool": "dir", "switch": "linux"}[kind]
		if d.Decode(&req) != nil || d.Decode(new(any)) != io.EOF || !localName.MatchString(req.Name) || !req.Confirm || req.Driver != driver {
			reply(w, 400, map[string]string{"detail": "invalid local driver request or missing confirmation"})
			return
		}
		action := kind + ".create"
		if err := f.Audit(r.Context(), s, action, req.Name, "requested"); err != nil {
			unavailable(w)
			return
		}
		result := "created"
		if kind == "pool" && f.PoolCreate != nil {
			if err := f.PoolCreate(r.Context(), req.Name, req.Driver, req.Description); err != nil {
				result = "failed"
			}
		} else {
			result = f.Create(r.Context(), kind, req.Name)
		}
		code := http.StatusServiceUnavailable
		switch result {
		case "created":
			code = 200
		case "conflict":
			code = 409
		case "failed":
		default:
			result = "unknown"
		}
		ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 2*time.Second)
		defer cancel()
		if err := f.Audit(ctx, s, action, req.Name, result); err != nil {
			reply(w, 503, map[string]string{"detail": "check resource and audit before retrying"})
			return
		}
		reply(w, code, map[string]string{"name": req.Name, "status": result, "driver": driver})
	}
}

// delete removes one driver-managed record with the same authorization and
// double audit as create. The path name never reaches the Engine process.
func (f Fabric) delete(kind string) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.Delete == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if !localName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid local name"})
			return
		}
		var req struct {
			Confirm bool `json:"confirm"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil || d.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "invalid delete request or missing confirmation"})
			return
		}
		action := kind + ".delete"
		if err := f.Audit(r.Context(), s, action, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		result := f.Delete(r.Context(), kind, name)
		code := http.StatusServiceUnavailable
		switch result {
		case "deleted":
			code = 200
		case "conflict":
			code = 404
		case "failed":
		default:
			result = "unknown"
		}
		ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 2*time.Second)
		defer cancel()
		if err := f.Audit(ctx, s, action, name, result); err != nil {
			reply(w, 503, map[string]string{"detail": "check resource and audit before retrying"})
			return
		}
		reply(w, code, map[string]string{"name": name, "status": result})
	}
}
