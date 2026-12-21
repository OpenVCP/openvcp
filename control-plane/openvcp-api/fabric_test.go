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

func TestNativeMachineContract(t *testing.T) {
	const list = `{"data":[{"name":"alpine","type":"machine","status":"stopped","image":"alpine"}]}`
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		Machines: func(context.Context) (json.RawMessage, error) { return json.RawMessage(list), nil },
		Machine: func(_ context.Context, name string) (json.RawMessage, error) {
			if name != "alpine" {
				t.Fatal(name)
			}
			return json.RawMessage(`{"name":"alpine","type":"machine","status":"stopped"}`), nil
		},
	})
	for _, path := range []string{"/api/v1/machines", "/api/v1/machines/alpine"} {
		req := httptest.NewRequest("GET", path, nil)
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 || !strings.Contains(w.Body.String(), `"type":"machine"`) {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
	}
	unauthorized := httptest.NewRecorder()
	handler.ServeHTTP(unauthorized, httptest.NewRequest("GET", "/api/v1/machines", nil))
	if unauthorized.Code != 401 {
		t.Fatal(unauthorized.Code)
	}
}

func TestNativeMachineMutations(t *testing.T) {
	var events []string
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		MachineCreate: func(_ context.Context, spec MachineSpec) error {
			if spec.Name != "alpine" || spec.Image != "alpine" || spec.CPUs != 2 || spec.MemoryMiB != 512 {
				t.Fatal(spec)
			}
			return nil
		},
		MachineAction: func(_ context.Context, name, action string) error {
			if name != "alpine" || action != "start" {
				t.Fatal(name, action)
			}
			return nil
		},
		MachineDelete: func(_ context.Context, name string) error {
			if name != "alpine" {
				t.Fatal(name)
			}
			return nil
		},
		Audit: func(_ context.Context, _ Scope, action, name, result string) error {
			events = append(events, action+":"+name+":"+result)
			return nil
		},
	})
	create := httptest.NewRequest("POST", "/api/v1/machines", strings.NewReader(`{"name":"alpine","image":"alpine","cpus":2,"memory_mib":512,"confirm":true}`))
	create.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, create)
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	action := httptest.NewRequest("POST", "/api/v1/machines/alpine/start", strings.NewReader(`{"confirm":true}`))
	action.Header.Set("Authorization", "Bearer valid")
	w = httptest.NewRecorder()
	handler.ServeHTTP(w, action)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	deleteReq := httptest.NewRequest("DELETE", "/api/v1/machines/alpine", strings.NewReader(`{"confirm":true}`))
	deleteReq.Header.Set("Authorization", "Bearer valid")
	w = httptest.NewRecorder()
	handler.ServeHTTP(w, deleteReq)
	if w.Code != 200 || len(events) != 6 {
		t.Fatal(w.Code, events)
	}
	bad := httptest.NewRequest("POST", "/api/v1/machines/../start", strings.NewReader(`{"confirm":true}`))
	bad.Header.Set("Authorization", "Bearer valid")
	w = httptest.NewRecorder()
	handler.ServeHTTP(w, bad)
	if w.Code != 404 && w.Code != 400 && w.Code != 307 {
		t.Fatal(w.Code)
	}
}

func TestNativeContainerContract(t *testing.T) {
	var events []string
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		Containers: func(context.Context) (json.RawMessage, error) {
			return json.RawMessage(`{"data":[{"name":"alpine","type":"container","status":"stopped"}]}`), nil
		},
		Container: func(_ context.Context, name string) (json.RawMessage, error) {
			if name != "alpine" {
				t.Fatal(name)
			}
			return json.RawMessage(`{"name":"alpine","type":"container","status":"stopped"}`), nil
		},
		ContainerCreate: func(_ context.Context, name string) error {
			if name != "alpine" {
				t.Fatal(name)
			}
			return nil
		},
		ContainerAction: func(_ context.Context, name, action string) error {
			if name != "alpine" || action != "start" {
				t.Fatal(name, action)
			}
			return nil
		},
		ContainerExec: func(_ context.Context, name, operation string) ([]byte, error) {
			if name != "alpine" || operation != "hostname" {
				t.Fatal(name, operation)
			}
			return []byte("alpine\n"), nil
		},
		Audit: func(_ context.Context, _ Scope, action, name, result string) error {
			events = append(events, action+":"+name+":"+result)
			return nil
		},
	})
	for _, path := range []string{"/api/v1/containers", "/api/v1/containers/alpine"} {
		req := httptest.NewRequest("GET", path, nil)
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 || !strings.Contains(w.Body.String(), `"type":"container"`) {
			t.Fatal(path, w.Code, w.Body.String())
		}
	}
	create := httptest.NewRequest("POST", "/api/v1/containers", strings.NewReader(`{"name":"alpine","confirm":true}`))
	create.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, create)
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	action := httptest.NewRequest("POST", "/api/v1/containers/alpine/start", strings.NewReader(`{"confirm":true}`))
	action.Header.Set("Authorization", "Bearer valid")
	w = httptest.NewRecorder()
	handler.ServeHTTP(w, action)
	if w.Code != 200 || len(events) != 4 {
		t.Fatal(w.Code, events)
	}
	exec := httptest.NewRequest("POST", "/api/v1/containers/alpine/exec", strings.NewReader(`{"operation":"hostname","confirm":true}`))
	exec.Header.Set("Authorization", "Bearer valid")
	w = httptest.NewRecorder()
	handler.ServeHTTP(w, exec)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"output":"alpine\n"`) || len(events) != 6 {
		t.Fatal(w.Code, w.Body.String(), events)
	}
}

func TestLegacyInstanceSnapshotAliases(t *testing.T) {
	f := new(fixture)
	var calls []string
	handler := WithFabric(f, f, nil, nil, Fabric{
		MachineSnapshots: func(_ context.Context, name string) (json.RawMessage, error) {
			calls = append(calls, "list:"+name)
			return json.RawMessage(`{"data":[]}`), nil
		},
		MachineSnapshotCreate: func(_ context.Context, name, snap string) error {
			calls = append(calls, "create:"+name+"/"+snap)
			return nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	for _, methodPath := range []struct {
		method string
		path   string
		body   string
	}{
		{"GET", "/api/v1/instances/demo/snapshots", ""},
		{"POST", "/api/v1/instances/demo/snapshots", `{"name":"before-upgrade","confirm":true}`},
	} {
		req := httptest.NewRequest(methodPath.method, methodPath.path, strings.NewReader(methodPath.body))
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 && w.Code != 201 {
			t.Fatal(methodPath.path, w.Code, w.Body.String())
		}
	}
	if !strings.Contains(strings.Join(calls, ","), "list:demo") || !strings.Contains(strings.Join(calls, ","), "create:demo/before-upgrade") {
		t.Fatal(calls)
	}
}

func TestNativeInstanceInventoryContract(t *testing.T) {
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		Instances: func(_ context.Context, filter string) (json.RawMessage, error) {
			if filter != "virtual-machine" {
				t.Fatal(filter)
			}
			return json.RawMessage(`{"data":[{"name":"vm-1","type":"virtual-machine"}]}`), nil
		},
		Instance: func(_ context.Context, name string) (json.RawMessage, error) {
			if name != "vm-1" {
				t.Fatal(name)
			}
			return json.RawMessage(`{"name":"vm-1","type":"virtual-machine","status":"stopped"}`), nil
		},
	})
	for _, path := range []string{"/api/v1/instances?type=virtual-machine", "/api/v1/instances/vm-1"} {
		req := httptest.NewRequest("GET", path, nil)
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 || !strings.Contains(w.Body.String(), `"type":"virtual-machine"`) {
			t.Fatal(path, w.Code, w.Body.String())
		}
	}
}

func TestNativeInstanceCreateContract(t *testing.T) {
	f := new(fixture)
	var created MachineSpec
	handler := WithFabric(f, f, nil, nil, Fabric{
		InstanceCreate: func(_ context.Context, spec InstanceSpec) error {
			created = spec.MachineSpec
			return nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	req := httptest.NewRequest("POST", "/api/v1/instances", strings.NewReader(`{"name":"vm-1","type":"virtual-machine","image":"alpine","cpus":2,"memory_mib":512,"confirm":true}`))
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 201 || created.Name != "vm-1" || created.CPUs != 2 || created.MemoryMiB != 512 {
		t.Fatal(w.Code, w.Body.String(), created)
	}
}

func TestLegacyInstanceLifecycleAliases(t *testing.T) {
	f := new(fixture)
	var actions []string
	handler := WithFabric(f, f, nil, nil, Fabric{
		MachineAction: func(_ context.Context, name, action string) error {
			actions = append(actions, name+":"+action)
			return nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	for _, action := range []string{"start", "reset"} {
		req := httptest.NewRequest("POST", "/api/v1/instances/vm-1/"+action, strings.NewReader(`{"confirm":true}`))
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 {
			t.Fatal(action, w.Code, w.Body.String())
		}
	}
	if len(actions) != 2 || actions[0] != "vm-1:start" || actions[1] != "vm-1:reset" {
		t.Fatal(actions)
	}
}

func TestNativeInstanceUpdateContract(t *testing.T) {
	f := new(fixture)
	var got struct {
		name         string
		cpus, memory uint64
	}
	handler := WithFabric(f, f, nil, nil, Fabric{
		InstanceUpdate: func(_ context.Context, name string, cpus, memory uint64) error {
			got = struct {
				name         string
				cpus, memory uint64
			}{name, cpus, memory}
			return nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	req := httptest.NewRequest("PUT", "/api/v1/instances/vm-1", strings.NewReader(`{"cpus":4,"memory_mib":1024,"confirm":true}`))
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || got.name != "vm-1" || got.cpus != 4 || got.memory != 1024 {
		t.Fatal(w.Code, w.Body.String(), got)
	}
}

func TestNativeImageDeleteContract(t *testing.T) {
	f := new(fixture)
	deleted := ""
	handler := WithFabric(f, f, nil, nil, Fabric{
		ImageDelete: func(_ context.Context, name string) error {
			deleted = name
			return nil
		},
		Audit: func(context.Context, Scope, string, string, string) error { return nil },
	})
	req := httptest.NewRequest("DELETE", "/api/v1/images/alpine", strings.NewReader(`{"confirm":true}`))
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || deleted != "alpine" {
		t.Fatal(w.Code, w.Body.String(), deleted)
	}
}

func TestStorageCapabilitiesContract(t *testing.T) {
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{StorageCapabilities: func(context.Context) (json.RawMessage, error) {
		return json.RawMessage(`{"drivers":[{"name":"directory","snapshot":false,"clone":false,"resize":true,"shared":false,"thin":false,"migration":false,"backup":true,"encryption":false}]}`), nil
	}})
	req := httptest.NewRequest("GET", "/api/v1/storage-capabilities", nil)
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"name":"directory"`) {
		t.Fatal(w.Code, w.Body.String())
	}
}

func TestRoutingInventoryContract(t *testing.T) {
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{Routing: func(context.Context) (json.RawMessage, error) {
		return json.RawMessage(`{"source":"kernel","managed":false,"routes":[{"destination":"default"}]}`), nil
	}})
	req := httptest.NewRequest("GET", "/api/v1/routing", nil)
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"source":"kernel"`) {
		t.Fatal(w.Code, w.Body.String())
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

func TestFabricDeleteGate(t *testing.T) {
	const body = `{"confirm":true}`
	for _, tc := range []struct {
		token, path, input, result, fail string
		code                             int
		events                           string
	}{
		{"denied", "/api/v1/networks/lab", body, "deleted", "", 403, ""},
		{"valid", "/api/v1/networks/Lab", body, "deleted", "", 400, ""},
		{"valid", "/api/v1/networks/lab", `{"confirm":false}`, "deleted", "", 400, ""},
		{"valid", "/api/v1/networks/lab", `{}`, "deleted", "", 400, ""},
		{"valid", "/api/v1/networks/lab", `{"confirm":true,"name":"lab"}`, "deleted", "", 400, ""},
		{"valid", "/api/v1/networks/lab", body, "deleted", "requested", 503, "requested"},
		{"valid", "/api/v1/networks/lab", body, "deleted", "", 200, "requested execute deleted"},
		{"valid", "/api/v1/networks/lab", body, "conflict", "", 404, "requested execute conflict"},
		{"valid", "/api/v1/networks/lab", body, "failed", "", 503, "requested execute failed"},
		{"valid", "/api/v1/networks/lab", body, "deleted", "deleted", 503, "requested execute deleted"},
		{"valid", "/api/v1/storage-pools/lab", body, "deleted", "", 200, "requested execute deleted"},
	} {
		var events []string
		pool := strings.HasPrefix(tc.path, "/api/v1/storage-pools")
		f := &fixture{}
		api := WithFabric(f, f, nil, nil, Fabric{
			Audit: func(_ context.Context, s Scope, action, name, result string) error {
				want := "switch.delete"
				if pool {
					want = "pool.delete"
				}
				if s.Subject != "1" || action != want || name != "lab" {
					t.Fatal(s, action, name)
				}
				events = append(events, result)
				if result == tc.fail {
					return errors.New("audit down")
				}
				return nil
			},
			Delete: func(_ context.Context, kind, name string) string {
				want := "switch"
				if pool {
					want = "pool"
				}
				if kind != want || name != "lab" {
					t.Fatal(kind, name)
				}
				events = append(events, "execute")
				return tc.result
			},
		})
		req := httptest.NewRequest("DELETE", tc.path, strings.NewReader(tc.input))
		req.Header.Set("Authorization", "Bearer "+tc.token)
		w := httptest.NewRecorder()
		api.ServeHTTP(w, req)
		if w.Code != tc.code || strings.Join(events, " ") != tc.events {
			t.Fatal(tc, w.Code, events)
		}
	}
}

func TestFabricRoutesRouteWins(t *testing.T) {
	f := new(fixture)
	var kinds []string
	handler := WithFabric(f, f, nil, nil, Fabric{
		Inventory: func(_ context.Context, kind string) (json.RawMessage, error) {
			kinds = append(kinds, kind)
			return json.RawMessage(`{"data":[{"destination":"default","gateway":"192.0.2.1","device":"eth0","family":"inet","metric":null,"scope":null}]}`), nil
		},
	})
	req := httptest.NewRequest("GET", "/api/v1/networks/routes", nil)
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || len(kinds) != 1 || kinds[0] != "routes" || !strings.Contains(w.Body.String(), `"destination":"default"`) {
		t.Fatal(w.Code, w.Body.String(), kinds)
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

func TestFabricInterfaceUpdateGate(t *testing.T) {
	for _, tc := range []struct {
		path, method, body, result string
		code                       int
	}{
		{"/api/v1/networks/interfaces/eth0/state", "POST", `{"state":"up"}`, "updated", 200},
		{"/api/v1/networks/interfaces/eth0/state", "POST", `{"state":"bad"}`, "updated", 400},
		{"/api/v1/networks/interfaces/lo/state", "POST", `{"state":"up"}`, "updated", 400},
		{"/api/v1/networks/interfaces/eth0", "PUT", `{"mtu":1500}`, "updated", 200},
		{"/api/v1/networks/interfaces/eth0", "PUT", `{"mtu":575}`, "updated", 400},
	} {
		f := new(fixture)
		var events []string
		handler := WithFabric(f, f, nil, nil, Fabric{
			Update: func(_ context.Context, operation, name, value string) string {
				events = append(events, operation+" "+name+" "+value)
				return tc.result
			},
			Audit: func(_ context.Context, _ Scope, _, _, result string) error {
				events = append(events, result)
				return nil
			},
		})
		req := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != tc.code {
			t.Fatalf("%s %s: code=%d body=%s events=%v", tc.method, tc.path, w.Code, w.Body.String(), events)
		}
		if tc.code == 200 && len(events) != 3 {
			t.Fatalf("%s: expected audit/update/audit, got %v", tc.path, events)
		}
	}
}

func TestNativeMetricsGate(t *testing.T) {
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		Metrics: func(context.Context) (json.RawMessage, error) {
			return json.RawMessage(`{"host":"node-a","cpuCores":2,"memoryTotalBytes":8192}`), nil
		},
	})
	for _, path := range []string{"/api/v1/memory", "/api/v1/compute"} {
		req := httptest.NewRequest("GET", path, nil)
		req.Header.Set("Authorization", "Bearer valid")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != 200 || !strings.Contains(w.Body.String(), `"cpuCores":2`) {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
	}
}

func TestStorageResourcesGate(t *testing.T) {
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		Resources: func(_ context.Context, name string) (json.RawMessage, error) {
			if name != "lab" {
				t.Fatal(name)
			}
			return json.RawMessage(`{"totalBytes":1024,"usedBytes":128}`), nil
		},
	})
	req := httptest.NewRequest("GET", "/api/v1/storage-pools/lab/resources", nil)
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"usedBytes":128`) {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
}

func TestServiceActionAuditsAndUsesRustCallback(t *testing.T) {
	var events []string
	f := new(fixture)
	handler := WithFabric(f, f, nil, nil, Fabric{
		Service: func(_ context.Context, name, action string) (json.RawMessage, error) {
			if name != "openvcp-agent" || action != "restart" {
				t.Fatal(name, action)
			}
			return json.RawMessage(`{"active":"active"}`), nil
		},
		Audit: func(_ context.Context, _ Scope, action, name, result string) error {
			events = append(events, action+" "+name+" "+result)
			return nil
		},
	})
	req := httptest.NewRequest("POST", "/api/v1/services/openvcp-agent/restart", nil)
	req.Header.Set("Authorization", "Bearer valid")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"active":"active"`) || strings.Join(events, "|") != "service.restart openvcp-agent requested|service.restart openvcp-agent updated" {
		t.Fatalf("%d %s %v", w.Code, w.Body.String(), events)
	}
}
