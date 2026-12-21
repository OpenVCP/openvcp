package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) imageDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		name := r.PathValue("name")
		if f.ImageDelete == nil || f.Audit == nil || !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid image name"})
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
		if err := f.Audit(r.Context(), s, "image.delete", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.ImageDelete(r.Context(), name)
		result := "deleted"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "image.delete", name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "image audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "image deletion failed"})
			return
		}
		reply(w, 200, map[string]string{"name": name, "status": result})
	}
}
