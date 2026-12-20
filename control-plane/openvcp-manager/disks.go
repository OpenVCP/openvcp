package main

import (
	"context"
	"encoding/json"
	"os/exec"
	"time"
)

// A single read at a time. Neither the request path nor the Manager's
// environment (including database credentials) reaches the Engine.
var diskSlot = make(chan struct{}, 1)

func localDisks(parent context.Context) (json.RawMessage, error) {
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	select {
	case diskSlot <- struct{}{}:
		defer func() { <-diskSlot }()
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	cmd := exec.CommandContext(ctx, "/usr/libexec/openvcp/openvcp-engine", "disks")
	cmd.Env = []string{"LC_ALL=C"}
	cmd.WaitDelay = time.Second
	return cmd.Output()
}
