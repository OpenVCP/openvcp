package api

import (
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) routingInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Routing == nil {
			unavailable(w)
			return
		}
		payload, err := f.Routing(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) routingApply() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.RoutingApply == nil {
			unavailable(w)
			return
		}
		body, err := io.ReadAll(io.LimitReader(r.Body, 64*1024))
		if err != nil || !json.Valid(body) {
			reply(w, 400, map[string]string{"detail": "invalid routing payload"})
			return
		}
		payload, err := f.RoutingApply(r.Context(), body)
		if err != nil || !json.Valid(payload) {
			reply(w, 400, map[string]string{"detail": "native routing apply failed"})
			return
		}
		if f.Audit != nil {
			_ = f.Audit(r.Context(), s, "routing.apply", "frr", "success")
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) routingDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.RoutingDelete == nil {
			unavailable(w)
			return
		}
		payload, err := f.RoutingDelete(r.Context())
		if err != nil || !json.Valid(payload) {
			reply(w, 400, map[string]string{"detail": "native routing disable failed"})
			return
		}
		if f.Audit != nil {
			_ = f.Audit(r.Context(), s, "routing.delete", "frr", "success")
		}
		reply(w, 200, payload)
	}
}
