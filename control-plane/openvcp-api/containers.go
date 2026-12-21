package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
)

func (f Fabric) containerList() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Containers == nil {
			unavailable(w)
			return
		}
		payload, err := f.Containers(r.Context())
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, http.StatusOK, payload)
	}
}

func (f Fabric) containerInfo() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if f.Container == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid container name"})
			return
		}
		payload, err := f.Container(r.Context(), name)
		if err != nil || !json.Valid(payload) {
			unavailable(w)
			return
		}
		reply(w, http.StatusOK, payload)
	}
}

func (f Fabric) containerCreate() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.ContainerCreate == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		var req struct {
			Name    string `json:"name"`
			Confirm bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || !machineName.MatchString(req.Name) {
			reply(w, 400, map[string]string{"detail": "valid name and confirm are required"})
			return
		}
		if err := f.Audit(r.Context(), s, "container.create", req.Name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.ContainerCreate(r.Context(), req.Name)
		result := "created"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "container.create", req.Name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "container audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "container create failed"})
			return
		}
		reply(w, http.StatusCreated, map[string]string{"name": req.Name, "status": result})
	}
}

func (f Fabric) containerAction() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.ContainerAction == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name, action := r.PathValue("name"), r.PathValue("action")
		if !machineName.MatchString(name) || (action != "start" && action != "shutdown" && action != "force-stop") {
			reply(w, 400, map[string]string{"detail": "invalid container or action"})
			return
		}
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "confirm is required"})
			return
		}
		if err := f.Audit(r.Context(), s, "container."+action, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		err := f.ContainerAction(r.Context(), name, action)
		result := "updated"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, "container."+action, name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "container audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "container action failed"})
			return
		}
		reply(w, http.StatusOK, map[string]string{"name": name, "status": result})
	}
}

func (f Fabric) containerExec() func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, s Scope) {
		if f.ContainerExec == nil || f.Audit == nil {
			unavailable(w)
			return
		}
		name := r.PathValue("name")
		if !machineName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "invalid container name"})
			return
		}
		var req struct {
			Operation string `json:"operation"`
			Confirm   bool   `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm || (req.Operation != "hostname" && req.Operation != "id" && req.Operation != "uptime" && req.Operation != "ps") {
			reply(w, 400, map[string]string{"detail": "allowlisted operation and confirm are required"})
			return
		}
		action := "container.exec." + req.Operation
		if err := f.Audit(r.Context(), s, action, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		output, err := f.ContainerExec(r.Context(), name, req.Operation)
		result := "success"
		if err != nil {
			result = "failed"
		}
		if auditErr := f.Audit(context.WithoutCancel(r.Context()), s, action, name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "container exec audit failed"})
			return
		}
		if err != nil {
			reply(w, 503, map[string]string{"detail": "container exec failed"})
			return
		}
		reply(w, http.StatusOK, map[string]string{"name": name, "operation": req.Operation, "output": string(output)})
	}
}
