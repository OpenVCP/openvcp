package api

import (
	"encoding/json"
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
