package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) instanceUpdate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		name := r.PathValue("name")
		if f.InstanceUpdate == nil || f.Audit == nil || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid instance name"})
			return
		}
		var req struct {
			CPUs      uint64 `json:"cpus"`
			MemoryMiB uint64 `json:"memory_mib"`
			Confirm   bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || req.CPUs < 1 || req.CPUs > 16 || req.MemoryMiB < 256 || req.MemoryMiB > 32768 {
			reply(w, 400, map[string]string{"detail": "valid cpus, memory_mib and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "instance.update", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.InstanceUpdate(r.Context(), name, req.CPUs, req.MemoryMiB)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "instance.update", name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "instance audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "native instance update failed"})
			return
		}
		reply(w, 200, map[string]any{"name": name, "cpus": req.CPUs, "memory_mib": req.MemoryMiB, "status": result})
	}
}
