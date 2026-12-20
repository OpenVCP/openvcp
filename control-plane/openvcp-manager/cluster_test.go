package main

import (
	"context"
	"testing"

	"github.com/OpenVCP/openvcp/control-plane/internal/postgres"
)

func TestConfiguration(t *testing.T) {
	t.Setenv("OPENVCP_CLUSTER_LISTEN", "")
	if l, err := configureCluster(context.Background(), postgres.Store{}); l != nil || err != nil {
		t.Fatal("unexpected activation")
	}
	t.Setenv("OPENVCP_CLUSTER_LISTEN", "0.0.0.0:9443")
	if _, err := configureCluster(context.Background(), postgres.Store{}); err == nil {
		t.Fatal("wildcard listener allowed")
	}
	for _, invalid := range []string{`[]`, `[{"uri":"node","id":"x"}]`, `[{"uri":"spiffe://example/a","id":"a"},{"uri":"spiffe://example/a","id":"b"}]`} {
		if _, err := enrollment([]byte(invalid)); err == nil {
			t.Fatal(invalid)
		}
	}
	if _, err := enrollment([]byte(`[{"uri":"spiffe://example/a","id":"a"}]`)); err != nil {
		t.Fatal(err)
	}
}
