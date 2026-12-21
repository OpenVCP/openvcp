package api

import (
	"encoding/json"
	"io"
	"net/http"
)

// instanceList exposes the legacy workload inventory contract from native
// machine/container drivers. It is read-only until the remaining mutation
// fields of InstanceController have a native equivalent.
func (f Fabric) instanceList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Instances == nil {
			unavailable(w)
			return
		}
		typeFilter := r.URL.Query().Get("type")
		if typeFilter != "" && typeFilter != "container" && typeFilter != "virtual-machine" {
			reply(w, 400, map[string]string{"detail": "type must be container or virtual-machine"})
			return
		}
		payload, err := f.Instances(r.Context(), typeFilter)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) instanceInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Instance == nil || !machineName.MatchString(r.PathValue("name")) {
			reply(w, 400, map[string]string{"detail": "invalid instance name"})
			return
		}
		payload, err := f.Instance(r.Context(), r.PathValue("name"))
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) instanceRename() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.MachineRename == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid instance name"})
			return
		}
		var req struct {
			NewName string `json:"new_name"`
			Confirm bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !machineName.MatchString(req.NewName) || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "invalid rename request"})
			return
		}
		if err := f.Audit(r.Context(), s, "instance.rename", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.MachineRename(r.Context(), name, req.NewName)
		result := "failed"
		if err == nil {
			result = "success"
		}
		if auditErr := f.Audit(r.Context(), s, "instance.rename", req.NewName, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "check instance and audit before retrying"})
			return
		}
		if err != nil {
			reply(w, 409, map[string]string{"detail": "instance rename failed"})
			return
		}
		reply(w, 200, map[string]string{"message": "Instance renamed"})
	}
}
