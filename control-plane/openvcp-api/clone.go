package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) machineClone() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		source := r.PathValue("name")
		if f.MachineClone == nil || f.Audit == nil || !machineName.MatchString(source) {
			reply(w, 400, map[string]string{"detail": "invalid source machine"})
			return
		}
		var q struct {
			Target  string `json:"target"`
			NewName string `json:"new_name"`
			Confirm bool   `json:"confirm"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&q) != nil || d.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "valid target and confirm are required"})
			return
		}
		if q.Target == "" {
			q.Target = q.NewName
		}
		if !q.Confirm || !machineName.MatchString(q.Target) || q.Target == source {
			reply(w, 400, map[string]string{"detail": "valid target and confirm are required"})
			return
		}
		target := source + "/" + q.Target
		if e := f.Audit(r.Context(), s, "machine.clone", target, "requested"); e != nil {
			unavailable(w)
			return
		}
		e := f.MachineClone(r.Context(), source, q.Target)
		result := "cloned"
		if e != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "machine.clone", target, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "clone audit failed"})
			return
		}
		if e != nil {
			reply(w, 503, map[string]string{"detail": "machine clone failed"})
			return
		}
		reply(w, 201, map[string]string{"source": source, "target": q.Target, "status": result})
	}
}
