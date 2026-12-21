package api

import (
	"encoding/json"
	"net/http"
)

func (f Fabric) mountList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Mounts == nil {
			unavailable(w)
			return
		}
		payload, err := f.Mounts(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
