package api

import (
	"context"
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
