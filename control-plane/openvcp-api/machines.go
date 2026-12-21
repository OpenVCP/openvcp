package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
)

var machineName = regexp.MustCompile(`^[a-z][a-z0-9-]{0,62}$`)

// MachineSpec is the native VMM create contract. Images are resolved by the
// Engine from its protected image store.
type MachineSpec struct {
	Name      string  `json:"name"`
	Image     string  `json:"image"`
	CPUs      uint64  `json:"cpus"`
	MemoryMiB uint64  `json:"memory_mib"`
	DiskMiB   *uint64 `json:"disk_mib,omitempty"`
}

func (f Fabric) machineCreate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.MachineCreate == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			MachineSpec
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || !validMachineSpec(req.MachineSpec) {
			reply(w, http.StatusBadRequest, map[string]string{"detail": "valid machine fields and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "machine.create", req.Name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.MachineCreate(r.Context(), req.MachineSpec)
		result := "created"
		status := http.StatusCreated
		if err != nil {
			result = "failed"
			status = http.StatusServiceUnavailable
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "machine.create", req.Name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "machine audit failed"})
			return
		}
		if err != nil {
			reply(w, status, map[string]string{"detail": "machine create failed"})
			return
		}
		reply(w, status, map[string]string{"name": req.Name, "status": result})
	}
}

func (f Fabric) machineAction() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.MachineAction == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name, action := r.PathValue("name"), r.PathValue("action")
		if !machineName.MatchString(name) || !allowedMachineAction(action) {
			reply(w, 400, map[string]string{"detail": "invalid machine or action"})
			return
		}
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "confirm is required"})
			return
		}
		if err := f.Audit(r.Context(), s, "machine."+action, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.MachineAction(r.Context(), name, action)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "machine."+action, name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "machine audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "machine action failed"})
			return
		}
		reply(w, 200, map[string]string{"name": name, "status": result})
	}
}

func (f Fabric) machineDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.MachineDelete == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid machine name"})
			return
		}
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "confirm is required"})
			return
		}
		if err := f.Audit(r.Context(), s, "machine.delete", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.MachineDelete(r.Context(), name)
		result := "deleted"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "machine.delete", name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "machine audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "machine delete failed"})
			return
		}
		reply(w, 200, map[string]string{"name": name, "status": result})
	}
}

func validMachineSpec(s MachineSpec) bool {
	return machineName.MatchString(s.Name) && machineName.MatchString(s.Image) && s.CPUs >= 1 && s.CPUs <= 16 && s.MemoryMiB >= 256 && s.MemoryMiB <= 32768 && (s.DiskMiB == nil || (*s.DiskMiB >= 16 && *s.DiskMiB <= 1048576))
}

func allowedMachineAction(action string) bool {
	switch action {
	case "start", "shutdown", "stop", "pause", "resume", "restart", "reset":
		return true
	default:
		return false
	}
}
