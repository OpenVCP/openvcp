package api

import (
	"encoding/json"
	"net/http"
)

func (f Fabric) cephInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Ceph == nil {
			unavailable(w)
			return
		}
		p, e := f.Ceph(r.Context(), r.PathValue("operation"))
		if e != nil || !json.Valid(p) {
			unavailable(w)
			return
		}
		reply(w, 200, p)
	}
}
func (f Fabric) zfsInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Zfs == nil {
			unavailable(w)
			return
		}
		p, e := f.Zfs(r.Context(), r.PathValue("operation"))
		if e != nil || !json.Valid(p) {
			unavailable(w)
			return
		}
		reply(w, 200, p)
	}
}
