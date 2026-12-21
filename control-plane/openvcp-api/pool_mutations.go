package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) poolUpdate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.PoolUpdate == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		var req struct {
			Description string `json:"description"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || len(req.Description) > 500 {
			reply(w, 400, map[string]string{"detail": "invalid storage pool update"})
			return
		}
		if err := f.Audit(r.Context(), s, "pool.update", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.PoolUpdate(r.Context(), name, req.Description)
		outcome := "updated"
		if err != nil {
			outcome = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "pool.update", name, outcome); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "pool audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "native pool update failed"})
			return
		}
		reply(w, 200, payload)
	}
}
