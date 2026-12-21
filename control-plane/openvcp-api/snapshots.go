package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) snapshotList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		name := r.PathValue("name")
		if f.MachineSnapshots == nil || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid machine name"})
			return
		}
		p, e := f.MachineSnapshots(r.Context(), name)
		if e != nil || !json.Valid(p) {
			unavailable(w)
			return
		}
		reply(w, 200, p)
	}
}
func (f Fabric) snapshotCreate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		name := r.PathValue("name")
		if f.MachineSnapshotCreate == nil || f.Audit == nil || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid machine name"})
			return
		}
		var q struct {
			Name    string `json:"name"`
			Confirm bool   `json:"confirm"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&q) != nil || d.Decode(new(any)) != io.EOF || !q.Confirm || !machineName.MatchString(q.Name) {
			reply(w, 400, map[string]string{"detail": "valid snapshot name and confirm are required"})
			return
		}
		target := name + "/" + q.Name
		if e := f.Audit(r.Context(), s, "snapshot.create", target, "requested"); e != nil {
			unavailable(w)
			return
		}
		e := f.MachineSnapshotCreate(r.Context(), name, q.Name)
		result := "created"
		if e != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "snapshot.create", target, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "snapshot audit failed"})
			return
		}
		if e != nil {
			reply(w, 503, map[string]string{"detail": "snapshot create failed"})
			return
		}
		reply(w, 201, map[string]string{"machine": name, "name": q.Name, "status": result})
	}
}
func (f Fabric) snapshotRestore() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		name, snap := r.PathValue("name"), r.PathValue("snapshot")
		if f.MachineSnapshotRestore == nil || f.Audit == nil || !machineName.MatchString(name) || !machineName.MatchString(snap) {
			reply(w, 400, map[string]string{"detail": "invalid snapshot identifier"})
			return
		}
		var q struct {
			Confirm bool `json:"confirm"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&q) != nil || d.Decode(new(any)) != io.EOF || !q.Confirm {
			reply(w, 400, map[string]string{"detail": "confirm is required"})
			return
		}
		target := name + "/" + snap
		if e := f.Audit(r.Context(), s, "snapshot.restore", target, "requested"); e != nil {
			unavailable(w)
			return
		}
		e := f.MachineSnapshotRestore(r.Context(), name, snap)
		result := "restored"
		if e != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "snapshot.restore", target, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "snapshot audit failed"})
			return
		}
		if e != nil {
			reply(w, 503, map[string]string{"detail": "snapshot restore failed"})
			return
		}
		reply(w, 200, map[string]string{"machine": name, "name": snap, "status": result})
	}
}
func (f Fabric) snapshotDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		name, snap := r.PathValue("name"), r.PathValue("snapshot")
		if f.MachineSnapshotDelete == nil || f.Audit == nil || !machineName.MatchString(name) || !machineName.MatchString(snap) {
			reply(w, 400, map[string]string{"detail": "invalid snapshot identifier"})
			return
		}
		var q struct {
			Confirm bool `json:"confirm"`
		}
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		d.DisallowUnknownFields()
		if d.Decode(&q) != nil || d.Decode(new(any)) != io.EOF || !q.Confirm {
			reply(w, 400, map[string]string{"detail": "confirm is required"})
			return
		}
		target := name + "/" + snap
		if e := f.Audit(r.Context(), s, "snapshot.delete", target, "requested"); e != nil {
			unavailable(w)
			return
		}
		e := f.MachineSnapshotDelete(r.Context(), name, snap)
		result := "deleted"
		if e != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "snapshot.delete", target, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "snapshot audit failed"})
			return
		}
		if e != nil {
			reply(w, 503, map[string]string{"detail": "snapshot delete failed"})
			return
		}
		reply(w, 200, map[string]string{"machine": name, "name": snap, "status": result})
	}
}
