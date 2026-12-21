package collector

import (
	"os"
	"path/filepath"
	"testing"
)

func TestCollectUsesNativeEngineInventory(t *testing.T) {
	dir := t.TempDir()
	engine := filepath.Join(dir, "engine")
	script := `#!/bin/sh
case "$1" in
metrics-json) printf '%s\n' '{"memoryTotalBytes":4096,"memoryUsedBytes":1024,"load1":0.5}' ;;
machines) printf '%s\n' '{"data":[{"name":"vm-a","status":"STOPPED"}]}' ;;
containers) printf '%s\n' '{"data":[{"name":"ct-a","status":"RUNNING"}]}' ;;
machine-info) printf '%s\n' '{"name":"vm-a","memory_mib":256,"disk_mib":64}' ;;
container-info) printf '%s\n' '{"name":"ct-a"}' ;;
workload-metrics) printf '%s\n' '{"cpu":{"usageNanoseconds":1234},"memory":{"usageBytes":2048,"limitBytes":4096},"disk":{"io":{"usageBytes":8192,"totalBytes":0}},"network":{"eth0":{"counters":{"bytesReceived":11,"bytesSent":22}}}}' ;;
pools) printf '%s\n' '{"data":[{"name":"local","driver":"dir"}]}' ;;
pool-resources) printf '%s\n' '{"totalBytes":10000,"usedBytes":2500}' ;;
volumes) printf '%s\n' '{"data":[{"name":"root","sizeBytes":512}]}' ;;
networks) printf '%s\n' '{"data":[{"name":"default","type":"bridge","status":"Created"}]}' ;;
images) printf '%s\n' '{"data":[{"fingerprint":"abc","architecture":"x86_64","size":128}]}' ;;
*) exit 1 ;;
esac
`
	if err := os.WriteFile(engine, []byte(script), 0o700); err != nil {
		t.Fatal(err)
	}

	c, err := New(engine)
	if err != nil {
		t.Fatal(err)
	}
	if err := c.Collect(); err != nil {
		t.Fatal(err)
	}
	if got := len(c.SnapshotInstances()); got != 2 {
		t.Fatalf("instances = %d, want 2", got)
	}
	if got := c.SnapshotResources().Memory.Used; got != 1024 {
		t.Fatalf("memory used = %d, want 1024", got)
	}
	if got := c.SnapshotStates()["vm-a"].Memory.Total; got != 4096 {
		t.Fatalf("machine memory limit = %d, want 4096", got)
	}
	if got := c.SnapshotStates()["vm-a"].Disk["root"].Total; got != 64*1024*1024 {
		t.Fatalf("machine disk limit = %d, want %d", got, 64*1024*1024)
	}
	if got := c.SnapshotStates()["vm-a"].CPU.Usage; got != 1234 {
		t.Fatalf("machine cpu usage = %d, want 1234", got)
	}
	if got := c.SnapshotStates()["vm-a"].Network["eth0"].Counters.BytesSent; got != 22 {
		t.Fatalf("machine network tx = %d, want 22", got)
	}
	if got := c.SnapshotPoolUsage()["local"]; got != 2500 {
		t.Fatalf("pool usage = %d, want 2500", got)
	}
	if got := c.PoolUsageBytes("local"); got != 512 {
		t.Fatalf("volume usage = %d, want 512", got)
	}
	if got := len(c.SnapshotVolumes()); got != 1 {
		t.Fatalf("volumes = %d, want 1", got)
	}
}

func TestParseSize(t *testing.T) {
	for input, want := range map[string]int64{"1KiB": 1024, "2MiB": 2 << 20, "3GiB": 3 << 30} {
		if got := parseSize(input); got != want {
			t.Errorf("parseSize(%q) = %d, want %d", input, got, want)
		}
	}
}
