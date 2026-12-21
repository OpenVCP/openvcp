package api

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

func (f Fabric) templateList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Templates == nil {
			unavailable(w)
			return
		}
		payload, err := f.Templates(r.Context(), r.URL.Query().Get("type"))
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) templateUpload() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.TemplateImport == nil {
			unavailable(w)
			return
		}
		if err := r.ParseMultipartForm(512 << 20); err != nil {
			reply(w, 400, map[string]string{"detail": "invalid template multipart payload"})
			return
		}
		file, header, err := r.FormFile("file")
		if err != nil {
			reply(w, 400, map[string]string{"detail": "template file is required"})
			return
		}
		defer file.Close()
		body, err := io.ReadAll(io.LimitReader(file, 512<<20))
		if err != nil || len(body) == 0 {
			reply(w, 400, map[string]string{"detail": "template file is empty"})
			return
		}
		name := r.FormValue("name")
		if name == "" {
			name = header.Filename
		}
		payload, err := f.TemplateImport(r.Context(), name, r.FormValue("os"), r.FormValue("release"), r.FormValue("variant"), r.FormValue("description"), string(body))
		if err != nil || !json.Valid(payload) {
			reply(w, 400, map[string]string{"detail": "native template import failed"})
			return
		}
		if f.Audit != nil {
			_ = f.Audit(r.Context(), s, "template.import", name, "success")
		}
		reply(w, 200, payload)
	}
}

func (f Fabric) templateDownload() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.TemplateArchive == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		data, err := f.TemplateArchive(r.Context(), name)
		if err != nil {
			reply(w, 404, map[string]string{"detail": "template not found"})
			return
		}
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q.archive", name))
		w.WriteHeader(200)
		_, _ = w.Write(data)
	}
}

func (f Fabric) templateDelete() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.TemplateDelete == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if f.Audit != nil {
			_ = f.Audit(r.Context(), s, "template.delete", name, "requested")
		}
		if err := f.TemplateDelete(r.Context(), name); err != nil {
			reply(w, 503, map[string]string{"detail": "template deletion failed"})
			return
		}
		reply(w, 200, map[string]string{"name": name, "status": "deleted"})
	}
}

func (f Fabric) templateAlias() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.TemplateAlias == nil {
			unavailable(w)
			return
		}
		var req struct {
			Name        string `json:"name"`
			Description string `json:"description"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req) != nil || req.Name == "" {
			reply(w, 400, map[string]string{"detail": "alias name is required"})
			return
		}
		payload, err := f.TemplateAlias(r.Context(), r.PathValue("name"), req.Name, req.Description)
		if err != nil || !json.Valid(payload) {
			reply(w, 400, map[string]string{"detail": "template alias failed"})
			return
		}
		reply(w, 200, payload)
	}
}
