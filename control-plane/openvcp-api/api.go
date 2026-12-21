// Package api implements the public v1 HTTP boundary of openvcp-manager.
package api

import (
	"context"
	"encoding/json"
	"errors"
	"golang.org/x/net/websocket"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	scheduler "github.com/OpenVCP/openvcp/control-plane/openvcp-scheduler"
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

func enrichHostRuntime(ctx context.Context, h Host, runtime func(context.Context, string) (json.RawMessage, error)) Host {
	if runtime == nil {
		return h
	}
	payload, err := runtime(ctx, h.Name)
	if err != nil {
		return h
	}
	var report struct {
		Hostname  string `json:"hostname"`
		CPUCores  int    `json:"cpuCores"`
		MemTotal  int64  `json:"memTotal"`
		OSName    string `json:"osName"`
		OSVersion string `json:"osVersion"`
		Kernel    string `json:"kernel"`
	}
	if json.Unmarshal(payload, &report) != nil || report.Hostname != h.Name {
		return h
	}
	h.Status = "online"
	h.EngineStatus = "up"
	h.Live = true
	h.CPUCores = report.CPUCores
	h.CPUThreads = report.CPUCores
	h.MemoryBytes = report.MemTotal
	h.OSName = report.OSName
	h.OSVersion = report.OSVersion
	h.Kernel = report.Kernel
	return h
}

func validateHostRegistration(req HostRegistration, requiredName bool) error {
	if requiredName && !hostName.MatchString(req.Name) {
		return errors.New("invalid host name")
	}
	if req.Port != 0 && (req.Port < 1 || req.Port > 65535) {
		return errors.New("invalid host port")
	}
	if req.AuthType != "" && req.AuthType != "ssh-key" && req.AuthType != "password" && req.AuthType != "mtls" {
		return errors.New("invalid host auth type")
	}
	if len(req.IP) > 64 || len(req.Zone) > 128 || len(req.Description) > 500 || len(req.SSHUser) > 64 || len(req.AuthSecret) > 4000 {
		return errors.New("host field exceeds its limit")
	}
	return nil
}

// Auth verifies credentials and resolves the subject and scope from a signed
// token. AuthorizePlatform must enforce host read permission before any lookup.
type Auth interface {
	Login(ctx context.Context, username, password string) (Session, error)
	AuthorizePlatform(ctx context.Context, token string) (Scope, error)
}
type Scope struct {
	Subject       string
	PlatformAdmin bool
}
type History string

const (
	Tasks  History = "tasks"
	Events History = "events"
	Audit  History = "audit"
)

type Inventory interface {
	TaskStatistics(context.Context, Scope) (map[string]any, error)
	ListHistory(context.Context, Scope, History, int) ([]map[string]any, error)
	ListHosts(context.Context, Scope) ([]Host, error)
}

type HostRegistration struct {
	Name        string `json:"name"`
	IP          string `json:"ip"`
	Port        int    `json:"port"`
	Zone        string `json:"zone"`
	Description string `json:"description"`
	SSHUser     string `json:"sshUser"`
	AuthType    string `json:"authType"`
	AuthSecret  string `json:"authSecret"`
}

type HostManager interface {
	RegisterHost(context.Context, Scope, HostRegistration) (Host, error)
	UpdateHost(context.Context, Scope, string, HostRegistration) (Host, error)
	DeleteHost(context.Context, Scope, string) error
}

type Role struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description,omitempty"`
	Permissions int    `json:"permissions"`
	Builtin     bool   `json:"builtin"`
}

type RoleManager interface {
	ListRoles(context.Context, Scope) ([]Role, error)
	CreateRole(context.Context, Scope, Role) (Role, error)
	DeleteRole(context.Context, Scope, string) error
}

type Cluster struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Description string   `json:"description,omitempty"`
	Zone        string   `json:"zone,omitempty"`
	Hosts       []string `json:"hosts"`
	Status      string   `json:"status"`
	CreatedAt   string   `json:"createdAt,omitempty"`
}

type ClusterManager interface {
	ListClusters(context.Context, Scope) ([]Cluster, error)
	CreateCluster(context.Context, Scope, Cluster) (Cluster, error)
	UpdateCluster(context.Context, Scope, string, Cluster) (Cluster, error)
	DeleteCluster(context.Context, Scope, string) error
}

type APIKey struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Fingerprint string `json:"fingerprint"`
	Created     string `json:"created"`
	LastUsed    string `json:"lastUsed"`
	Status      string `json:"status"`
}

type APIKeyStore interface {
	ListAPIKeys(context.Context, Scope) ([]APIKey, error)
	CreateAPIKey(context.Context, Scope, string, string) (APIKey, error)
	DeleteAPIKey(context.Context, Scope, string) error
}

type APIKeyIssuer interface {
	MintAPIKey(string) (string, string, error)
}

type Nodes interface{ Snapshot() []scheduler.Status }

func New(auth Auth, inventory Inventory) http.Handler {
	return WithNodes(auth, inventory, nil)
}

func WithNodes(auth Auth, inventory Inventory, nodes Nodes) http.Handler {
	return WithDisks(auth, inventory, nodes, nil)
}

func WithDisks(auth Auth, inventory Inventory, nodes Nodes, disks DiskReader) http.Handler {
	return WithFabric(auth, inventory, nodes, disks, Fabric{})
}

func WithFabric(auth Auth, inventory Inventory, nodes Nodes, disks DiskReader, fabric Fabric) http.Handler {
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
	protected := func(pattern string, handle func(http.ResponseWriter, *http.Request, Scope)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			headers := r.Header.Values("Authorization")
			fields := strings.Fields(r.Header.Get("Authorization"))
			if len(headers) != 1 || len(fields) != 2 || !strings.EqualFold(fields[0], "Bearer") {
				unauthorized(w)
				return
			}
			scope, err := auth.AuthorizePlatform(r.Context(), fields[1])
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

			handle(w, r, scope)
		})
	}
	mux.Handle("/ws/console/", websocket.Handler(func(ws *websocket.Conn) {
		name := strings.TrimPrefix(ws.Request().URL.Path, "/ws/console/")
		if !machineName.MatchString(name) || fabric.ConsoleDial == nil {
			_ = ws.Close()
			return
		}
		fields := strings.Fields(ws.Request().Header.Get("Authorization"))
		if len(fields) != 2 || !strings.EqualFold(fields[0], "Bearer") {
			_ = ws.Close()
			return
		}
		if _, err := auth.AuthorizePlatform(ws.Request().Context(), fields[1]); err != nil {
			_ = ws.Close()
			return
		}
		upstream, err := fabric.ConsoleDial(ws.Request().Context(), name)
		if err != nil {
			_ = ws.Close()
			return
		}
		defer upstream.Close()
		go func() { _, _ = io.Copy(upstream, ws) }()
		_, _ = io.Copy(ws, upstream)
	}))
	protected("GET /api/v1/networks/interfaces", fabric.list("interfaces"))
	protected("GET /api/v1/ips", fabric.ipList())
	protected("POST /api/v1/networks/interfaces/{name}/state", fabric.update("interface-state"))
	protected("PUT /api/v1/networks/interfaces/{name}", fabric.update("interface-mtu"))
	protected("GET /api/v1/networks/routes", fabric.list("routes"))
	protected("GET /api/v1/networks", fabric.list("networks"))
	protected("GET /api/v1/networks/{name}", fabric.detail("networks"))
	protected("GET /api/v1/firewall/networks/{name}", fabric.networkFirewall())
	protected("PUT /api/v1/firewall/networks/{name}", fabric.networkFirewallApply())
	protected("DELETE /api/v1/firewall/networks/{name}", fabric.networkFirewallDelete())
	protected("DELETE /api/v1/networks/{name}", fabric.delete("switch"))
	protected("GET /api/v1/storage-pools", fabric.list("pools"))
	protected("GET /api/v1/storage-pools/{name}", fabric.detail("pools"))
	protected("PUT /api/v1/storage-pools/{name}", fabric.poolUpdate())
	protected("GET /api/v1/storage-pools/{name}/resources", fabric.resources())
	protected("GET /api/v1/storage-capabilities", fabric.storageCapabilities())
	protected("GET /api/v1/storage-pools/{pool}/volumes", fabric.volumeList())
	protected("GET /api/v1/storage-pools/{pool}/volumes/{name}", fabric.volumeInfo())
	protected("POST /api/v1/storage-pools/{pool}/volumes", fabric.volumeCreate())
	protected("DELETE /api/v1/storage-pools/{pool}/volumes/{name}", fabric.volumeDelete())
	protected("PUT /api/v1/storage-pools/{pool}/volumes/{name}", fabric.volumeResize())
	protected("DELETE /api/v1/storage-pools/{name}", fabric.delete("pool"))
	protected("POST /api/v1/networks", fabric.create("switch"))
	protected("POST /api/v1/storage-pools", fabric.create("pool"))
	protected("GET /api/v1/disks", diskHandler(disks))
	protected("GET /api/v1/disks/{device}", diskHandler(disks))
	protected("GET /api/v1/memory", fabric.metrics())
	protected("GET /api/v1/compute", fabric.metrics())
	protected("GET /api/v1/machines", fabric.machineList())
	protected("GET /api/v1/machines/{name}", fabric.machineInfo())
	protected("POST /api/v1/machines", fabric.machineCreate())
	protected("POST /api/v1/machines/{name}/{action}", fabric.machineAction())
	protected("DELETE /api/v1/machines/{name}", fabric.machineDelete())
	protected("GET /api/v1/instances", fabric.instanceList())
	protected("GET /api/v1/instances/{name}", fabric.instanceInfo())
	protected("POST /api/v1/instances", fabric.instanceCreate())
	protected("PUT /api/v1/instances/{name}", fabric.instanceUpdate())
	protected("POST /api/v1/instances/{name}/{action}", fabric.machineAction())
	protected("POST /api/v1/instances/{name}/delete", fabric.machineDelete())
	protected("POST /api/v1/instances/{name}/clone", fabric.machineClone())
	protected("POST /api/v1/instances/{name}/rename", fabric.instanceRename())
	protected("GET /api/v1/instances/{name}/state", fabric.machineInfo())
	protected("POST /api/v1/machines/{name}/clone", fabric.machineClone())
	protected("GET /api/v1/machines/{name}/snapshots", fabric.snapshotList())
	protected("POST /api/v1/machines/{name}/snapshots", fabric.snapshotCreate())
	protected("POST /api/v1/machines/{name}/snapshots/{snapshot}/restore", fabric.snapshotRestore())
	protected("DELETE /api/v1/machines/{name}/snapshots/{snapshot}", fabric.snapshotDelete())
	// Compatibility aliases for the former Incus-backed InstanceController.
	protected("GET /api/v1/instances/{name}/snapshots", fabric.snapshotList())
	protected("POST /api/v1/instances/{name}/snapshots", fabric.snapshotCreate())
	protected("POST /api/v1/instances/{name}/snapshots/{snapshot}/restore", fabric.snapshotRestore())
	protected("DELETE /api/v1/instances/{name}/snapshots/{snapshot}", fabric.snapshotDelete())
	protected("GET /api/v1/containers", fabric.containerList())
	protected("GET /api/v1/containers/{name}", fabric.containerInfo())
	protected("POST /api/v1/containers", fabric.containerCreate())
	protected("POST /api/v1/containers/{name}/{action}", fabric.containerAction())
	protected("POST /api/v1/containers/{name}/exec", fabric.containerExec())
	protected("GET /api/v1/images", fabric.imageList())
	protected("DELETE /api/v1/images/{name}", fabric.imageDelete())
	protected("GET /api/v1/templates", fabric.templateList())
	protected("POST /api/v1/templates/upload", fabric.templateUpload())
	protected("GET /api/v1/templates/{name}/download", fabric.templateDownload())
	protected("POST /api/v1/templates/{name}/aliases", fabric.templateAlias())
	protected("DELETE /api/v1/templates/{name}", fabric.templateDelete())
	protected("GET /api/v1/firewall", fabric.firewallInfo())
	protected("GET /api/v1/mounts", fabric.mountList())
	protected("GET /api/v1/routing", fabric.routingInfo())
	protected("PUT /api/v1/routing", fabric.routingApply())
	protected("DELETE /api/v1/routing", fabric.routingDelete())
	protected("GET /api/v1/ceph/{operation}", fabric.cephInfo())
	protected("GET /api/v1/zfs/{operation}", fabric.zfsInfo())
	protected("GET /api/v1/services", fabric.serviceList())
	protected("POST /api/v1/services/{name}/{action}", fabric.serviceAction())
	protected("GET /api/v1/packages", fabric.packageList())
	protected("GET /api/v1/packages/{name}", fabric.packageDetail())
	protected("POST /api/v1/packages/{name}/install", fabric.packageMutation("install"))
	protected("DELETE /api/v1/packages/{name}", fabric.packageMutation("remove"))
	protected("POST /api/v1/packages/{name}/update", fabric.packageMutation("update"))
	protected("POST /api/v1/packages/update", fabric.packageUpdateAll())
	protected("GET /api/v1/system", fabric.systemInfo())
	protected("GET /api/v1/system/processes", fabric.processList())
	protected("GET /api/v1/system/sysctl/{key}", fabric.sysctlGet())
	protected("PUT /api/v1/system/sysctl", fabric.sysctlSet())
	protected("PUT /api/v1/system/hostname", fabric.hostnameSet())
	protected("GET /api/v1/system/timezone", fabric.timezoneGet())
	protected("PUT /api/v1/system/timezone", fabric.timezoneSet())
	protected("POST /api/v1/system/processes/{pid}/signal", fabric.processSignal())
	protected("GET /api/v1/roles", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(RoleManager)
		if !ok {
			unavailable(w)
			return
		}
		roles, err := manager.ListRoles(r.Context(), scope)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			unavailable(w)
			return
		}
		reply(w, 200, map[string][]Role{"data": roles})
	})
	protected("GET /api/v1/api-keys", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		store, ok := inventory.(APIKeyStore)
		if !ok {
			unavailable(w)
			return
		}
		keys, err := store.ListAPIKeys(r.Context(), scope)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			unavailable(w)
			return
		}
		reply(w, 200, map[string][]APIKey{"data": keys})
	})
	protected("POST /api/v1/api-keys", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		store, storeOK := inventory.(APIKeyStore)
		issuer, issuerOK := auth.(APIKeyIssuer)
		if !storeOK || !issuerOK {
			unavailable(w)
			return
		}
		var req struct {
			Name string `json:"name"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !roleName.MatchString(req.Name) {
			reply(w, 400, map[string]string{"detail": "invalid API key name"})
			return
		}
		token, hash, err := issuer.MintAPIKey(req.Name)
		if err != nil {
			unavailable(w)
			return
		}
		key, err := store.CreateAPIKey(r.Context(), scope, req.Name, hash)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 409, map[string]string{"detail": "API key creation failed"})
			return
		}
		reply(w, 201, map[string]string{"message": "API key created", "id": key.ID, "token": token, "fingerprint": key.Fingerprint, "hint": "Copy the token now; it is only shown once."})
	})
	protected("DELETE /api/v1/api-keys/{id}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		store, ok := inventory.(APIKeyStore)
		if !ok {
			unavailable(w)
			return
		}
		id := strings.TrimSpace(r.PathValue("id"))
		if id == "" || len(id) > 64 {
			reply(w, 400, map[string]string{"detail": "invalid API key id"})
			return
		}
		err := store.DeleteAPIKey(r.Context(), scope, id)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 404, map[string]string{"detail": "API key not found"})
			return
		}
		reply(w, 200, map[string]string{"message": "API key revoked"})
	})
	protected("GET /api/v1/clusters", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(ClusterManager)
		if !ok {
			unavailable(w)
			return
		}
		clusters, err := manager.ListClusters(r.Context(), scope)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			unavailable(w)
			return
		}
		reply(w, 200, map[string][]Cluster{"data": clusters})
	})
	protected("POST /api/v1/clusters", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(ClusterManager)
		if !ok {
			unavailable(w)
			return
		}
		var cluster Cluster
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		dec.DisallowUnknownFields()
		if dec.Decode(&cluster) != nil || dec.Decode(new(any)) != io.EOF || !hostName.MatchString(cluster.Name) || len(cluster.Description) > 500 || len(cluster.Zone) > 128 || len(cluster.Hosts) > 256 {
			reply(w, 400, map[string]string{"detail": "invalid cluster"})
			return
		}
		created, err := manager.CreateCluster(r.Context(), scope, cluster)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 409, map[string]string{"detail": "cluster already exists"})
			return
		}
		reply(w, 201, created)
	})
	protected("PUT /api/v1/clusters/{id}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(ClusterManager)
		if !ok {
			unavailable(w)
			return
		}
		id := strings.TrimSpace(r.PathValue("id"))
		if id == "" || len(id) > 64 {
			reply(w, 400, map[string]string{"detail": "invalid cluster id"})
			return
		}
		var cluster Cluster
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		dec.DisallowUnknownFields()
		if dec.Decode(&cluster) != nil || dec.Decode(new(any)) != io.EOF || (cluster.Name != "" && !hostName.MatchString(cluster.Name)) || len(cluster.Description) > 500 || len(cluster.Zone) > 128 || len(cluster.Hosts) > 256 {
			reply(w, 400, map[string]string{"detail": "invalid cluster update"})
			return
		}
		updated, err := manager.UpdateCluster(r.Context(), scope, id, cluster)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 404, map[string]string{"detail": "cluster not found"})
			return
		}
		reply(w, 200, updated)
	})
	protected("DELETE /api/v1/clusters/{id}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(ClusterManager)
		if !ok {
			unavailable(w)
			return
		}
		id := strings.TrimSpace(r.PathValue("id"))
		if id == "" || len(id) > 64 {
			reply(w, 400, map[string]string{"detail": "invalid cluster id"})
			return
		}
		if err := manager.DeleteCluster(r.Context(), scope, id); errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		} else if err != nil {
			reply(w, 404, map[string]string{"detail": "cluster not found"})
			return
		}
		reply(w, 200, map[string]string{"message": "Cluster deleted"})
	})
	protected("POST /api/v1/roles", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(RoleManager)
		if !ok {
			unavailable(w)
			return
		}
		var role Role
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
		dec.DisallowUnknownFields()
		if dec.Decode(&role) != nil || dec.Decode(new(any)) != io.EOF || !roleName.MatchString(role.Name) || len(role.Description) > 500 || role.Permissions < 0 {
			reply(w, 400, map[string]string{"detail": "invalid role"})
			return
		}
		created, err := manager.CreateRole(r.Context(), scope, role)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 409, map[string]string{"detail": "role already exists"})
			return
		}
		reply(w, 201, created)
	})
	protected("DELETE /api/v1/roles/{id}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(RoleManager)
		if !ok {
			unavailable(w)
			return
		}
		id := strings.TrimSpace(r.PathValue("id"))
		if id == "" || len(id) > 64 {
			reply(w, 400, map[string]string{"detail": "invalid role id"})
			return
		}
		err := manager.DeleteRole(r.Context(), scope, id)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 404, map[string]string{"detail": "role not found"})
			return
		}
		reply(w, 200, map[string]string{"message": "Role deleted"})
	})
	protected("GET /api/v1/hosts", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		hosts, err := inventory.ListHosts(r.Context(), scope)
		if err != nil {
			unavailable(w)
			return
		}
		data := make([]hostView, 0, len(hosts))
		for _, h := range hosts {
			h = enrichHostRuntime(r.Context(), h, fabric.HostRuntime)
			data = append(data, hostView{ID: h.Name, Host: h})
		}
		reply(w, 200, map[string][]hostView{"data": data})
	})
	protected("GET /api/v1/hosts/{name}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		name := strings.TrimSpace(r.PathValue("name"))
		if name == "" {
			reply(w, 400, map[string]string{"detail": "host name is required"})
			return
		}
		hosts, err := inventory.ListHosts(r.Context(), scope)
		if err != nil {
			unavailable(w)
			return
		}
		for _, h := range hosts {
			if h.Name == name {
				h = enrichHostRuntime(r.Context(), h, fabric.HostRuntime)
				reply(w, 200, hostView{ID: h.Name, Host: h})
				return
			}
		}
		reply(w, 404, map[string]string{"detail": "host not found"})
	})
	protected("POST /api/v1/hosts", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(HostManager)
		if !ok {
			unavailable(w)
			return
		}
		var req HostRegistration
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "invalid host registration"})
			return
		}
		if err := validateHostRegistration(req, true); err != nil {
			reply(w, 400, map[string]string{"detail": err.Error()})
			return
		}
		if req.Port == 0 {
			req.Port = 8445
		}
		host, err := manager.RegisterHost(r.Context(), scope, req)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 409, map[string]string{"detail": "host registration failed"})
			return
		}
		reply(w, 201, hostView{ID: host.Name, Host: host})
	})
	protected("PUT /api/v1/hosts/{name}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(HostManager)
		if !ok {
			unavailable(w)
			return
		}
		name := strings.TrimSpace(r.PathValue("name"))
		if name == "" {
			reply(w, 400, map[string]string{"detail": "host name is required"})
			return
		}
		var req HostRegistration
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF {
			reply(w, 400, map[string]string{"detail": "invalid host update"})
			return
		}
		if err := validateHostRegistration(req, false); err != nil {
			reply(w, 400, map[string]string{"detail": err.Error()})
			return
		}
		host, err := manager.UpdateHost(r.Context(), scope, name, req)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if errors.Is(err, context.Canceled) {
			reply(w, 404, map[string]string{"detail": "host not found"})
			return
		}
		if err != nil {
			reply(w, 404, map[string]string{"detail": "host not found"})
			return
		}
		reply(w, 200, hostView{ID: host.Name, Host: host})
	})
	protected("DELETE /api/v1/hosts/{name}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		manager, ok := inventory.(HostManager)
		if !ok {
			unavailable(w)
			return
		}
		name := strings.TrimSpace(r.PathValue("name"))
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if name == "" || dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "host deletion requires {\"confirm\": true}"})
			return
		}
		err := manager.DeleteHost(r.Context(), scope, name)
		if errors.Is(err, ErrForbidden) {
			reply(w, 403, map[string]string{"detail": "permission denied"})
			return
		}
		if err != nil {
			reply(w, 404, map[string]string{"detail": "host not found"})
			return
		}
		reply(w, 200, map[string]string{"message": "Host unregistered"})
	})
	protected("POST /api/v1/hosts/{name}/{action}", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		if fabric.HostAction == nil || fabric.Audit == nil {
			unavailable(w)
			return
		}
		name := strings.TrimSpace(r.PathValue("name"))
		action := r.PathValue("action")
		if !hostName.MatchString(name) || (action != "reboot" && action != "reset") {
			reply(w, 400, map[string]string{"detail": "unsupported host action"})
			return
		}
		var req struct {
			Confirm bool `json:"confirm"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if dec.Decode(&req) != nil || dec.Decode(new(any)) != io.EOF || !req.Confirm {
			reply(w, 400, map[string]string{"detail": "host action requires {\"confirm\": true}"})
			return
		}
		operation := "host." + action
		if err := fabric.Audit(r.Context(), scope, operation, name, "requested"); err != nil {
			unavailable(w)
			return
		}
		payload, err := fabric.HostAction(r.Context(), name, action)
		result := "failed"
		if err == nil && json.Valid(payload) {
			result = "started"
		}
		ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 2*time.Second)
		defer cancel()
		if auditErr := fabric.Audit(ctx, scope, operation, name, result); auditErr != nil {
			reply(w, 503, map[string]string{"detail": "check host state and audit before retrying"})
			return
		}
		if result != "started" {
			reply(w, 503, map[string]string{"detail": "native host action failed"})
			return
		}
		reply(w, http.StatusAccepted, map[string]string{"message": "Host " + action + " requested"})
	})
	for resource, defaultLimit := range map[History]int{Tasks: 50, Events: 100, Audit: 100} {
		protected("GET /api/v1/"+string(resource), func(w http.ResponseWriter, r *http.Request, scope Scope) {
			limit := defaultLimit
			if values, ok := r.URL.Query()["limit"]; ok {
				var err error
				limit, err = strconv.Atoi(values[0])
				if err != nil || len(values) != 1 || limit < 1 || limit > 500 {
					reply(w, 400, map[string]string{"detail": "limit must be between 1 and 500"})
					return
				}
			}
			rows, err := inventory.ListHistory(r.Context(), scope, resource, limit)
			if err != nil {
				unavailable(w)
				return
			}
			if rows == nil {
				rows = []map[string]any{}
			}
			reply(w, 200, map[string]any{"data": rows})
		})
	}
	protected("GET /api/v1/tasks/statistics", func(w http.ResponseWriter, r *http.Request, scope Scope) {
		stats, err := inventory.TaskStatistics(r.Context(), scope)
		if err != nil {
			unavailable(w)
			return
		}
		reply(w, 200, map[string]any{"data": stats})
	})
	protected("GET /api/v1/cluster/nodes", func(w http.ResponseWriter, r *http.Request, _ Scope) {
		if nodes == nil {
			unavailable(w)
			return
		}
		reply(w, 200, map[string]any{"data": nodes.Snapshot()})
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
