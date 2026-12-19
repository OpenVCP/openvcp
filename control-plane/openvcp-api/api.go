// Package api implements the public v1 HTTP boundary of openvcp-manager.
package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
)

var (
	ErrCredentials = errors.New("invalid credentials")
	ErrForbidden   = errors.New("access denied")
)

type User struct {
	ID          string   `json:"id"`
	Username    string   `json:"username"`
	Email       string   `json:"email,omitempty"`
	DisplayName string   `json:"displayName,omitempty"`
	Roles       []string `json:"roles"`
}
type Session struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

// Host deliberately excludes credentials and driver connection details.
type Host struct {
	Name          string `json:"name"`
	Status        string `json:"status"`
	CPUCores      int    `json:"cpuCores"`
	CPUThreads    int    `json:"cpuThreads"`
	MemoryBytes   int64  `json:"memoryBytes"`
	Zone          string `json:"zone"`
	Description   string `json:"description,omitempty"`
	IP            string `json:"ip,omitempty"`
	Port          int    `json:"port"`
	SSHUser       string `json:"sshUser,omitempty"`
	AuthType      string `json:"authType,omitempty"`
	HasAuth       bool   `json:"hasAuth"`
	AgentVersion  string `json:"agentVersion,omitempty"`
	EngineVersion string `json:"engineVersion,omitempty"`
	EngineStatus  string `json:"engineStatus"`
	OSName        string `json:"osName"`
	OSVersion     string `json:"osVersion"`
	Kernel        string `json:"kernel"`
	RegisteredAt  string `json:"registeredAt"`
	Live          bool   `json:"live"`
}
type hostView struct {
	ID string `json:"id"`
	Host
}

// Auth verifies credentials and resolves the subject and scope from a signed
// token. AuthorizeHosts must enforce host read permission before any lookup.
type Auth interface {
	Login(ctx context.Context, username, password string) (Session, error)
	AuthorizeHosts(ctx context.Context, token string) (Scope, error)
}
type Scope struct {
	Subject       string
	PlatformAdmin bool
}
type Inventory interface {
	ListHosts(context.Context, Scope) ([]Host, error)
}

func New(auth Auth, inventory Inventory) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/v1/auth/login", func(w http.ResponseWriter, r *http.Request) {
		var req struct{ Username, Password string }
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || strings.TrimSpace(req.Username) == "" || strings.TrimSpace(req.Password) == "" {
			reply(w, 400, map[string]string{"detail": "Invalid login request"})
			return
		}
		session, err := auth.Login(r.Context(), req.Username, req.Password)
		if errors.Is(err, ErrCredentials) {
			reply(w, 401, map[string]string{"detail": "Invalid username or password"})
			return
		}
		if err != nil || session.Token == "" || session.User.ID == "" || session.User.Username == "" {
			unavailable(w)
			return
		}
		if session.User.Roles == nil {
			session.User.Roles = []string{}
		}
		reply(w, 200, session)
	})
	mux.HandleFunc("GET /api/v1/hosts", func(w http.ResponseWriter, r *http.Request) {
		headers := r.Header.Values("Authorization")
		fields := strings.Fields(r.Header.Get("Authorization"))
		if len(headers) != 1 || len(fields) != 2 || !strings.EqualFold(fields[0], "Bearer") {
			unauthorized(w)
			return
		}
		scope, err := auth.AuthorizeHosts(r.Context(), fields[1])
		switch {
		case errors.Is(err, ErrCredentials):
			unauthorized(w)
			return
		case errors.Is(err, ErrForbidden):
			reply(w, 403, map[string]string{"error": "forbidden"})
			return
		case err != nil || scope.Subject == "" || !scope.PlatformAdmin:
			unavailable(w)
			return
		}
		hosts, err := inventory.ListHosts(r.Context(), scope)
		if err != nil {
			unavailable(w)
			return
		}
		data := make([]hostView, 0, len(hosts))
		for _, h := range hosts {
			data = append(data, hostView{ID: h.Name, Host: h})
		}
		reply(w, 200, map[string][]hostView{"data": data})
	})
	return mux
}
func unauthorized(w http.ResponseWriter) {
	reply(w, 401, map[string]string{"error": "unauthorized", "message": "Authentication required"})
}
func unavailable(w http.ResponseWriter) {
	reply(w, 503, map[string]string{"error": "service unavailable"})
}
func reply(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
