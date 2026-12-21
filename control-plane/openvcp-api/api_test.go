package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	scheduler "github.com/OpenVCP/openvcp/control-plane/openvcp-scheduler"
)

type fixture struct {
	calls      int
	hosts      []Host
	loginCalls int
}

func (f *fixture) Login(_ context.Context, u, p string) (Session, error) {
	f.loginCalls++
	if u != "tester" || p != " password " {
		return Session{}, ErrCredentials
	}
	return Session{Token: "issued", User: User{ID: "1", Username: u}}, nil
}
func (f *fixture) AuthorizePlatform(_ context.Context, t string) (Scope, error) {
	switch t {
	case "valid":
		return Scope{Subject: "1", PlatformAdmin: true}, nil
	case "denied":
		return Scope{}, ErrForbidden
	case "empty":
		return Scope{}, nil
	case "error":
		return Scope{}, errors.New("private backend error")
	}
	return Scope{}, ErrCredentials
}
func (f *fixture) ListHosts(_ context.Context, s Scope) ([]Host, error) {
	f.calls++
	if s != (Scope{Subject: "1", PlatformAdmin: true}) {
		return nil, errors.New("wrong scope")
	}
	return f.hosts, nil
}
func TestContract(t *testing.T) {
	for _, tc := range []struct {
		input         string
		status, calls int
		want          string
	}{
		{`{}`, 400, 0, "detail"},
		{`{"username":"x","password":"y"}{}`, 400, 0, "detail"},
		{`{"username":"x","password":"` + strings.Repeat("x", 16384) + `"}`, 400, 0, "detail"},
		{`{"username":"x","password":"y"}`, 401, 1, `"detail":"Invalid username or password"`},
		{`{"username":"tester","password":" password "}`, 200, 1, `{"token":"issued","user":{"id":"1","username":"tester","roles":[]}}`},
	} {
		f := new(fixture)
		w := httptest.NewRecorder()
		New(f, f).ServeHTTP(w, httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(tc.input)))
		if w.Code != tc.status || f.loginCalls != tc.calls || !strings.Contains(w.Body.String(), tc.want) || w.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("login %d %s", w.Code, w.Body.String())
		}
	}
}
func TestHosts(t *testing.T) {
	for _, tc := range []struct {
		header string
		status int
	}{
		{"", 401}, {"Basic valid", 401}, {"Bearer expired", 401}, {"Bearer denied", 403}, {"Bearer empty", 503}, {"Bearer error", 503}, {"Bearer valid", 200},
	} {
		f := new(fixture)
		w := httptest.NewRecorder()
		r := httptest.NewRequest(http.MethodGet, "/api/v1/hosts?tenant=other", nil)
		r.Header.Set("Authorization", tc.header)
		New(f, f).ServeHTTP(w, r)
		if w.Code != tc.status || strings.Contains(w.Body.String(), "private") || (tc.status != 200 && f.calls != 0) {
			t.Errorf("%s %d %s", tc.header, w.Code, w.Body.String())
		}
		if tc.status == 200 && strings.TrimSpace(w.Body.String()) != `{"data":[]}` {
			t.Error(w.Body)
		}
	}
}

func TestHostView(t *testing.T) {
	f := &fixture{hosts: []Host{{Name: "compute", HasAuth: true, MemoryBytes: 1 << 34}}}
	w := httptest.NewRecorder()
	r := httptest.NewRequest("GET", "/api/v1/hosts", nil)
	r.Header.Set("Authorization", "Bearer valid")
	New(f, f).ServeHTTP(w, r)
	const want = `{"data":[{"id":"compute","name":"compute","status":"","cpuCores":0,"cpuThreads":0,"memoryBytes":17179869184,"zone":"","port":0,"hasAuth":true,"engineStatus":"","osName":"","osVersion":"","kernel":"","registeredAt":"","live":false}]}`
	if w.Code != 200 || strings.TrimSpace(w.Body.String()) != want {
		t.Error(w.Body)
	}
}

func TestHostDetailCompatibility(t *testing.T) {
	f := &fixture{hosts: []Host{{Name: "compute", Status: "online"}}}
	for _, tc := range []struct {
		name string
		code int
		want string
	}{
		{"compute", 200, `"id":"compute"`},
		{"missing", 404, `"detail":"host not found"`},
	} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(http.MethodGet, "/api/v1/hosts/"+tc.name, nil)
		r.Header.Set("Authorization", "Bearer valid")
		New(f, f).ServeHTTP(w, r)
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.want) {
			t.Errorf("host %s: %d %s", tc.name, w.Code, w.Body.String())
		}
	}
}

func TestHostRuntimeEnrichment(t *testing.T) {
	f := &fixture{hosts: []Host{{Name: "compute"}}}
	h := WithFabric(f, f, nil, nil, Fabric{HostRuntime: func(context.Context, string) (json.RawMessage, error) {
		return json.RawMessage(`{"hostname":"compute","cpuCores":4,"memTotal":4096,"osName":"Alpine Linux","osVersion":"3.22","kernel":"6.18"}`), nil
	}})
	w := httptest.NewRecorder()
	r := httptest.NewRequest(http.MethodGet, "/api/v1/hosts/compute", nil)
	r.Header.Set("Authorization", "Bearer valid")
	h.ServeHTTP(w, r)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"live":true`) || !strings.Contains(w.Body.String(), `"osName":"Alpine Linux"`) {
		t.Fatalf("runtime enrichment: %d %s", w.Code, w.Body.String())
	}
}

type hostMutationFixture struct {
	fixture
	registered bool
}

func (f *hostMutationFixture) RegisterHost(_ context.Context, _ Scope, req HostRegistration) (Host, error) {
	f.registered = true
	return Host{Name: req.Name, Status: "registered", Port: req.Port}, nil
}
func (f *hostMutationFixture) UpdateHost(_ context.Context, _ Scope, name string, _ HostRegistration) (Host, error) {
	if !f.registered {
		return Host{}, errors.New("missing host")
	}
	return Host{Name: name, Status: "registered"}, nil
}
func (f *hostMutationFixture) DeleteHost(_ context.Context, _ Scope, _ string) error {
	if !f.registered {
		return errors.New("missing host")
	}
	f.registered = false
	return nil
}

func TestHostMutationCompatibility(t *testing.T) {
	f := &hostMutationFixture{}
	h := New(f, f)
	request := func(method, path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("Authorization", "Bearer valid")
		h.ServeHTTP(w, r)
		return w
	}
	if w := request(http.MethodPost, "/api/v1/hosts", `{"name":"compute-01","ip":"192.0.2.10"}`); w.Code != 201 {
		t.Fatalf("register: %d %s", w.Code, w.Body.String())
	}
	if w := request(http.MethodPut, "/api/v1/hosts/compute-01", `{"zone":"lab"}`); w.Code != 200 {
		t.Fatalf("update: %d %s", w.Code, w.Body.String())
	}
	if w := request(http.MethodDelete, "/api/v1/hosts/compute-01", `{"confirm":true}`); w.Code != 200 {
		t.Fatalf("delete: %d %s", w.Code, w.Body.String())
	}
}

func TestHostActionCompatibility(t *testing.T) {
	f := &fixture{}
	h := WithFabric(f, f, nil, nil, Fabric{
		HostAction: func(_ context.Context, name, action string) (json.RawMessage, error) {
			if name != "compute" || action != "reboot" {
				t.Fatal("unexpected host action")
			}
			return json.RawMessage(`{"action":"reboot"}`), nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	w := httptest.NewRecorder()
	r := httptest.NewRequest(http.MethodPost, "/api/v1/hosts/compute/reboot", strings.NewReader(`{"confirm":true}`))
	r.Header.Set("Authorization", "Bearer valid")
	h.ServeHTTP(w, r)
	if w.Code != http.StatusAccepted || !strings.Contains(w.Body.String(), "reboot requested") {
		t.Fatalf("host action: %d %s", w.Code, w.Body.String())
	}
}

func TestInstanceRenameCompatibility(t *testing.T) {
	f := &fixture{}
	h := WithFabric(f, f, nil, nil, Fabric{
		MachineRename: func(_ context.Context, source, target string) error {
			if source != "old-vm" || target != "new-vm" {
				t.Fatal("unexpected rename")
			}
			return nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	w := httptest.NewRecorder()
	r := httptest.NewRequest(http.MethodPost, "/api/v1/instances/old-vm/rename", strings.NewReader(`{"new_name":"new-vm","confirm":true}`))
	r.Header.Set("Authorization", "Bearer valid")
	h.ServeHTTP(w, r)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "Instance renamed") {
		t.Fatalf("instance rename: %d %s", w.Code, w.Body.String())
	}
}

type roleFixture struct{ fixture }

func (roleFixture) ListRoles(context.Context, Scope) ([]Role, error) {
	return []Role{{ID: "role-1", Name: "OPERATOR"}}, nil
}
func (roleFixture) CreateRole(_ context.Context, _ Scope, role Role) (Role, error) {
	role.ID = "role-2"
	return role, nil
}
func (roleFixture) DeleteRole(context.Context, Scope, string) error { return nil }

func TestRoleCompatibility(t *testing.T) {
	f := &roleFixture{}
	h := New(f, f)
	request := func(method, path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("Authorization", "Bearer valid")
		h.ServeHTTP(w, r)
		return w
	}
	if w := request(http.MethodGet, "/api/v1/roles", ""); w.Code != 200 || !strings.Contains(w.Body.String(), "OPERATOR") {
		t.Fatalf("list roles: %d %s", w.Code, w.Body.String())
	}
	if w := request(http.MethodPost, "/api/v1/roles", `{"name":"AUDITOR","permissions":4}`); w.Code != 201 {
		t.Fatalf("create role: %d %s", w.Code, w.Body.String())
	}
	if w := request(http.MethodDelete, "/api/v1/roles/role-2", ""); w.Code != 200 {
		t.Fatalf("delete role: %d %s", w.Code, w.Body.String())
	}
}

func (f *fixture) ListHistory(_ context.Context, s Scope, resource History, limit int) ([]map[string]any, error) {
	f.calls++
	if !s.PlatformAdmin {
		return nil, ErrForbidden
	}
	return []map[string]any{{"resource": resource, "limit": limit}}, nil
}

func (f *fixture) TaskStatistics(context.Context, Scope) (map[string]any, error) {
	f.calls++
	return map[string]any{"total": 0}, nil
}
func TestHistory(t *testing.T) {
	for _, tc := range []struct {
		path, token string
		code        int
		want        string
	}{
		{"tasks/statistics", "valid", 200, `"total":0`},
		{"tasks/statistics", "denied", 403, "forbidden"},
		{"tasks", "valid", 200, `"limit":50`},
		{"audit", "valid", 200, `"limit":100`},
		{"events?limit=200", "valid", 200, `"limit":200`},
		{"events?limit=0", "valid", 400, "detail"},
		{"events?limit=501", "valid", 400, "detail"},
		{"tasks?limit=1&limit=2", "valid", 400, "detail"},
		{"audit", "denied", 403, "forbidden"},
		{"audit", "expired", 401, "unauthorized"},
	} {
		f := new(fixture)
		r := httptest.NewRequest("GET", "/api/v1/"+tc.path, nil)
		r.Header.Set("Authorization", "Bearer "+tc.token)
		w := httptest.NewRecorder()
		New(f, f).ServeHTTP(w, r)
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.want) || (tc.code != 200 && f.calls != 0) {
			t.Errorf("%s: %d %s", tc.path, w.Code, w.Body)
		}
	}
}

func TestClusterNodes(t *testing.T) {
	f := new(fixture)
	planner, err := scheduler.New(map[string]string{"spiffe://example/compute": "compute"}, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		token string
		nodes Nodes
		code  int
	}{
		{"expired", planner, 401}, {"denied", planner, 403}, {"valid", nil, 503}, {"valid", planner, 200},
	} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("GET", "/api/v1/cluster/nodes", nil)
		r.Header.Set("Authorization", "Bearer "+tc.token)
		WithNodes(f, f, tc.nodes).ServeHTTP(w, r)
		if w.Code != tc.code {
			t.Fatalf("got %d want %d", w.Code, tc.code)
		}
		if w.Code == 200 && (!strings.Contains(w.Body.String(), `"state":"OFFLINE"`) || strings.Contains(w.Body.String(), "reportedFree")) {
			t.Fatal(w.Body)
		}
	}
}
