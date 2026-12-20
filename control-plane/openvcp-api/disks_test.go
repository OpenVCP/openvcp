package api

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDiskContract(t *testing.T) {
	const payload = `{"data":[{"name":"vda","children":[{"name":"vda1","parent":"vda","children":[]}]}],"summary":{"disks":1,"totalBytes":1024}}`
	for _, tc := range []struct {
		path, token, body string
		code, calls       int
	}{
		{"", "", "unauthorized", 401, 0}, {"/vda", "denied", "forbidden", 403, 0},
		{"/bad%2Fpath", "valid", "Invalid device", 400, 0},
		{"", "valid", `"totalBytes":1024`, 200, 1}, {"/vda1", "valid", `"parent":"vda"`, 200, 1},
		{"/absent", "valid", "Device not found", 400, 1},
	} {
		f := &fixture{}
		handler := WithDisks(f, f, nil, func(context.Context) (json.RawMessage, error) { f.calls++; return json.RawMessage(payload), nil })
		req := httptest.NewRequest("GET", "/api/v1/disks"+tc.path, nil)
		if tc.token != "" {
			req.Header.Set("Authorization", "Bearer "+tc.token)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.body) || f.calls != tc.calls {
			t.Fatal(tc, w.Code, w.Body.String(), f.calls)
		}
	}
}
