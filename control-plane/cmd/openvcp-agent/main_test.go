package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestMeasurementsAndSequence(t *testing.T) {
	dir := t.TempDir()
	for want := uint64(1); want <= 3; want++ {
		seq, err := next(dir)
		if err != nil || seq != want {
			t.Fatal(seq, err)
		}
	}
	path := filepath.Join(dir, "sequence")
	if err := os.WriteFile(path, []byte("broken"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := next(dir); err == nil {
		t.Fatal("corrupt state ignored")
	}
	if sample(5, path, dir).Healthy {
		t.Fatal("malformed proc counters accepted")
	}
	if err := os.WriteFile(path, []byte("MemAvailable:  123 kB\n"), 0600); err != nil {
		t.Fatal(err)
	}
	r := sample(6, path, dir)
	if !r.Healthy || r.AvailableMemoryBytes != 123*1024 || r.VisibleCpus == 0 || r.Lxc || r.Kvm || r.FreeVcpu != 0 {
		t.Fatal(r)
	}
	if sample(7, path, filepath.Join(dir, "absent")).Healthy {
		t.Fatal("missing storage accepted")
	}
}
