package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) volumeList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Volumes == nil || !machineName.MatchString(r.PathValue("pool")) {
			unavailable(w)
			return
		}
		payload, err := f.Volumes(r.Context(), r.PathValue("pool"))
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) volumeInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		pool, name := r.PathValue("pool"), r.PathValue("name")
		if f.Volume == nil || !machineName.MatchString(pool) || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid volume identifier"})
			return
		}
		payload, err := f.Volume(r.Context(), pool, name)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) volumeCreate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		pool := r.PathValue("pool")
		if f.VolumeCreate == nil || f.Audit == nil || !machineName.MatchString(pool) {
			reply(w, 400, map[string]string{"detail": "invalid pool"})
			return
		}
		var req struct {
			Name    string `json:"name"`
			SizeMiB uint64 `json:"size_mib"`
			Confirm bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || !machineName.MatchString(req.Name) || req.SizeMiB < 16 || req.SizeMiB > 1048576 {
			reply(w, 400, map[string]string{"detail": "valid name, size_mib and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "volume.create", pool+"/"+req.Name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.VolumeCreate(r.Context(), pool, req.Name, req.SizeMiB)
		result := "created"
		if err != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "volume.create", pool+"/"+req.Name, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "volume audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "volume create failed"})
			return
		}
		reply(w, 201, map[string]string{"pool": pool, "name": req.Name, "status": result})
	}
}
func (f Fabric) volumeDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		pool, name := r.PathValue("pool"), r.PathValue("name")
		if f.VolumeDelete == nil || f.Audit == nil || !machineName.MatchString(pool) || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid volume identifier"})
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
		target := pool + "/" + name
		if err := f.Audit(r.Context(), s, "volume.delete", target, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.VolumeDelete(r.Context(), pool, name)
		result := "deleted"
		if err != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "volume.delete", target, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "volume audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "volume delete failed"})
			return
		}
		reply(w, 200, map[string]string{"pool": pool, "name": name, "status": result})
	}
}

func (f Fabric) volumeResize() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		pool, name := r.PathValue("pool"), r.PathValue("name")
		if f.VolumeResize == nil || f.Audit == nil || !machineName.MatchString(pool) || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid volume identifier"})
			return
		}
		var req struct {
			SizeMiB uint64 `json:"size_mib"`
			Confirm bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || req.SizeMiB < 16 || req.SizeMiB > 1048576 {
			reply(w, 400, map[string]string{"detail": "valid larger size_mib and confirm are required"})
			return
		}
		target := pool + "/" + name
		if err := f.Audit(r.Context(), s, "volume.resize", target, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.VolumeResize(r.Context(), pool, name, req.SizeMiB)
		result := "resized"
		if err != nil {
			result = "failed"
		}
		if ae := f.Audit(context.WithoutCancel(r.Context()), s, "volume.resize", target, result); ae != nil {
			reply(w, 503, map[string]string{"detail": "volume audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "volume resize failed"})
			return
		}
		reply(w, 200, map[string]any{"pool": pool, "name": name, "size_mib": req.SizeMiB, "status": result})
	}
}
