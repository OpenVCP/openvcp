package api

import (
	"encoding/json"
	"net/http"
)

func (f Fabric) imageList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Images == nil {
			unavailable(w)
			return
		}
		typeFilter := r.URL.Query().Get("type")
		if typeFilter != "" && typeFilter != "machine" && typeFilter != "virtual-machine" {
			reply(w, 400, map[string]string{"detail": "unsupported image type"})
			return
		}
		payload, err := f.Images(r.Context(), typeFilter)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}
