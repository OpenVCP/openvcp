package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

type InstanceSpec struct {
	MachineSpec
	Type    string `json:"type"`
	Rootfs  string `json:"rootfs,omitempty"`
	Confirm bool   `json:"confirm"`
}

func (f Fabric) instanceCreate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.InstanceCreate == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req InstanceSpec
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "valid native instance fields and confirm are required"})
			return
		}
		valid := req.Type == "virtual-machine" && validMachineSpec(req.MachineSpec)
		if req.Type == "container" {
			valid = machineName.MatchString(req.Name) && req.Rootfs != ""
		}
		if !valid {
			reply(w, 400, map[string]string{"detail": "valid native instance fields and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "instance.create", req.Name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.InstanceCreate(r.Context(), req)
		result := "created"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "instance.create", req.Name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "instance audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "native instance creation failed"})
			return
		}
		reply(w, 201, map[string]string{"name": req.Name, "type": req.Type, "status": result})
	}
}
