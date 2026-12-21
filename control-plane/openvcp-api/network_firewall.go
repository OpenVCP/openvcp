package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) networkFirewall() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.FirewallNetwork == nil {
			unavailable(w)
			return
		}
		payload, err := f.FirewallNetwork(r.Context(), r.PathValue("name"))
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
func (f Fabric) networkFirewallApply() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.FirewallApply == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		var body map[string]any
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
		dec.DisallowUnknownFields()
		if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "invalid firewall policy"})
			return
		}
		payload, _ := json.Marshal(body)
		if err := f.Audit(r.Context(), s, "firewall.apply", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		result, err := f.FirewallApply(r.Context(), name, payload)
		outcome := "applied"
		if err != nil {
			outcome = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "firewall.apply", name, outcome); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "firewall audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "native firewall apply failed"})
			return
		}
		reply(w, 200, result)
	}
}
func (f Fabric) networkFirewallDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.FirewallDelete == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "confirm is required"})
			return
		}
		if err := f.Audit(r.Context(), s, "firewall.delete", name, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := f.FirewallDelete(r.Context(), name)
		outcome := "removed"
		if err != nil {
			outcome = "failed"
		}
		_ = f.Audit(context.WithoutCancel(r.Context()), s, "firewall.delete", name, outcome)
		if err != nil {
			reply(w, 503, map[string]string{"detail": "native firewall delete failed"})
			return
		}
		reply(w, 200, payload)
	}
}
