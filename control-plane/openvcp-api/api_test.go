package api

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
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
func (f *fixture) AuthorizeHosts(_ context.Context, t string) (Scope, error) {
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
