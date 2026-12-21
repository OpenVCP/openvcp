package api

import (
	"encoding/json"
	"net/http"
)

func (f Fabric) storageCapabilities() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.StorageCapabilities == nil {
			unavailable(w)
			return
		}
		payload, err := f.StorageCapabilities(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, http.StatusOK, payload)
	}
}
