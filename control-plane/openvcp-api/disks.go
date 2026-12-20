package api

import (
	"context"
	"encoding/json"
	"net/http"
	"regexp"
)

type DiskReader func(context.Context) (json.RawMessage, error)

type diskReport struct {
	Data    []json.RawMessage `json:"data"`
	Summary *struct {
		Disks      int    `json:"disks"`
		TotalBytes uint64 `json:"totalBytes"`
	} `json:"summary"`
}

var deviceName = regexp.MustCompile(`^[a-zA-Z0-9_+.-]{1,255}$`)

func findDisk(rows []json.RawMessage, name string) json.RawMessage {
	for _, raw := range rows {
		var d struct {
			Name, Kname string
			Children    []json.RawMessage
		}
		if json.Unmarshal(raw, &d) != nil {
			continue
		}
		if name == d.Kname || name == d.Name {
			return raw
		}
		if found := findDisk(d.Children, name); found != nil {
			return found
		}
	}
	return nil
}

func diskHandler(read DiskReader) func(http.ResponseWriter, *http.Request, Scope) {
	return func(w http.ResponseWriter, r *http.Request, _ Scope) {
		name := r.PathValue("device")
		if name != "" && !deviceName.MatchString(name) {
			reply(w, 400, map[string]string{"detail": "Invalid device"})
			return
		}
		if read == nil {
			unavailable(w)
			return
		}
		data, err := read(r.Context())
		var report diskReport
		if err != nil || json.Unmarshal(data, &report) != nil || report.Data == nil || report.Summary == nil || report.Summary.Disks != len(report.Data) {
			unavailable(w)
			return
		}
		if name == "" {
			reply(w, 200, data)
			return
		}
		if disk := findDisk(report.Data, name); disk != nil {
			reply(w, 200, disk)
			return
		}
		reply(w, 400, map[string]string{"detail": "Device not found"})
	}
}
