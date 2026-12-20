package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestFabricGate(t *testing.T) {
	const body = `{"name":"lab","driver":"dir","confirm":true}`
	for _, tc := range []struct {
		token, input, result, fail string
		code                       int
		events                     string
	}{
		{"denied", body, "created", "", 403, ""},
		{"valid", `{"name":"../x","driver":"dir","confirm":true}`, "created", "", 400, ""},
		{"valid", `{"name":"lab","driver":"dir","confirm":true,"source":"/dev/vda"}`, "created", "", 400, ""},
		{"valid", `{"name":"lab","driver":"dir"}`, "created", "", 400, ""},
		{"valid", body, "created", "requested", 503, "requested"},
		{"valid", body, "created", "", 200, "requested execute created"},
		{"valid", body, "conflict", "", 409, "requested execute conflict"},
		{"valid", body, "created", "created", 503, "requested execute created"},
	} {
		var events []string
		f := &fixture{}
		api := WithFabric(f, f, nil, nil, Fabric{
			Audit: func(_ context.Context, s Scope, action, name, result string) error {
				if s.Subject != "1" || action != "pool.create" || name != "lab" {
					t.Fatal(s, action, name)
				}
				events = append(events, result)
				if result == tc.fail {
					return errors.New("audit down")
				}
				return nil
			},
			Create: func(context.Context, string, string) string { events = append(events, "execute"); return tc.result },
		})
		req := httptest.NewRequest("POST", "/api/v1/storage-pools", strings.NewReader(tc.input))
		req.Header.Set("Authorization", "Bearer "+tc.token)
		w := httptest.NewRecorder()
		api.ServeHTTP(w, req)
		if w.Code != tc.code || strings.Join(events, " ") != tc.events {
			t.Fatal(tc, w.Code, events)
		}
	}
}

func TestFabricDetail(t *testing.T) {
	const networks = `{"data":[{"id":"lab","name":"lab","interface":"ovcp-lab","driver":"linux","type":"bridge","managed":true,"status":"created","mtu":1500,"usedBy":0,"dhcp":false,"nat":false}]}`
	const pools = `{"data":[{"id":"lab","name":"lab","driver":"dir","type":"local","status":"created","source":"/var/lib/openvcp/pools/lab","capabilities":{"snapshot":false}}]}`
	for _, tc := range []struct {
		path, token string
		payload     string // engine reply; "error" simulates engine failure; "" keeps Inventory nil
		kinds       string // inventory kinds expected, comma joined
		code        int
		want        string
	}{
		{"/api/v1/networks/lab", "", "", "", 401, "unauthorized"},
		{"/api/v1/networks/lab", "denied", "", "", 403, "forbidden"},
		{"/api/v1/networks/Lab", "valid", "", "", 400, "Invalid name"},
		{"/api/v1/networks/lab", "valid", networks, "networks", 200, `"interface":"ovcp-lab"`},
		{"/api/v1/networks/absent", "valid", networks, "networks", 400, "Network not found"},
		{"/api/v1/networks/lab", "valid", "error", "networks", 503, "service unavailable"},
		{"/api/v1/storage-pools/lab", "valid", pools, "pools", 200, `"driver":"dir"`},
		{"/api/v1/storage-pools/absent", "valid", pools, "pools", 400, "Storage pool not found"},
		{"/api/v1/storage-pools/lab", "valid", "", "", 503, "service unavailable"},
	} {
		f := new(fixture)
		var calls []string
		var inv func(context.Context, string) (json.RawMessage, error)
		if tc.payload != "" {
			inv = func(_ context.Context, kind string) (json.RawMessage, error) {
				calls = append(calls, kind)
				if tc.payload == "error" {
					return nil, errors.New("engine down")
				}
				return json.RawMessage(tc.payload), nil
			}
		}
		handler := WithFabric(f, f, nil, nil, Fabric{Inventory: inv})
		req := httptest.NewRequest("GET", tc.path, nil)
		if tc.token != "" {
			req.Header.Set("Authorization", "Bearer "+tc.token)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.want) || strings.Join(calls, ",") != tc.kinds {
			t.Fatal(tc, w.Code, w.Body.String(), calls)
		}
	}
}

func TestFabricInterfacesRouteWins(t *testing.T) {
	f := new(fixture)
	var kinds []string
	handler := WithFabric(f, f, nil, nil, Fabric{
		Inventory: func(_ context.Context, kind string) (json.RawMessage, error) {
			kinds = append(kinds, kind)
			return json.RawMessage(`{"data":[{"name":"interfaces","interface":"x"}]}`), nil
		},
	})
	req := httptest.NewRequest("GET", "/api/v1/networks/interfaces", nil)
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || len(kinds) != 1 || kinds[0] != "interfaces" {
		t.Fatal(w.Code, w.Body.String(), kinds)
	}
}
