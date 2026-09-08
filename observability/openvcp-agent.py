#!/usr/bin/env python3
"""
openvcp-agent - runs on the OpenVCP host, collects host metrics and pushes
them to the openvcp-observability endpoint every few seconds.
"""
import json
import os
import shutil
import time
import urllib.request

OBS_URL = os.environ.get("OBS_URL", "http://10.124.0.19:8080/ingest")
INTERVAL = int(os.environ.get("INTERVAL", "10"))
HOST = os.environ.get("HOST_NAME", "openvp")


def collect():
    with open("/proc/loadavg") as f:
        load = float(f.read().split()[0])
    with open("/proc/meminfo") as f:
        lines = {}
        for line in f:
            if ":" in line:
                k, v = line.split(":", 1)
                lines[k.strip()] = v.strip()
    mem_total = int(lines.get("MemTotal", "0 kB").split()[0]) * 1024
    mem_avail = int(lines.get("MemAvailable", "0 kB").split()[0]) * 1024
    du = shutil.disk_usage("/")
    return {
        "host": HOST,
        "load": load,
        "memory": {"total": mem_total, "used": mem_total - mem_avail},
        "disk": {"total": du.total, "used": du.used},
        "timestamp": time.time(),
    }


def main():
    while True:
        try:
            m = collect()
            req = urllib.request.Request(
                OBS_URL,
                data=json.dumps(m).encode(),
                headers={"Content-Type": "application/json"},
            )
            urllib.request.urlopen(req, timeout=5)
        except Exception as exc:  # noqa: BLE001
            print("openvcp-agent error:", exc, flush=True)
        time.sleep(INTERVAL)


if __name__ == "__main__":
    main()
