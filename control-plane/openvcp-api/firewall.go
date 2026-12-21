package api

import (
	"encoding/json"
	"net/http"
)

func (f Fabric) firewallInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Firewall == nil {
			unavailable(w)
			return
		}
		payload, err := f.Firewall(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
