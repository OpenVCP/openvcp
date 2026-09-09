#!/usr/bin/env python3
"""Generate SVG placeholder images for UI screenshots."""

import os

IMAGES_DIR = "/opt/openvcp/docs/images"

screenshots = [
    ("ui-overview.png", "Overview Dashboard", "Platform health, workload counts, quick access"),
    ("ui-infrastructure-hosts.png", "Infrastructure — Hosts", "Host inventory with CPU, memory, status"),
    ("ui-infrastructure-storage.png", "Infrastructure — Storage", "Storage pools, volumes, capacity"),
    ("ui-infrastructure-networks.png", "Infrastructure — Networks", "OVN networks, bridges, VLANs, VXLAN"),
    ("ui-workloads-containers.png", "Workloads — Containers", "Container list with status, resources"),
    ("ui-workloads-vms.png", "Workloads — Virtual Machines", "VM inventory, power controls, console"),
    ("ui-workloads-console.png", "Workloads — Console", "xterm.js WebSocket console"),
    ("ui-resources-vdcs.png", "Resources — VDCs", "Datacenter hierarchy, quotas, isolation"),
    ("ui-operations-tasks.png", "Operations — Tasks", "Task execution history, logs, audit"),
    ("ui-operations-statistics.png", "Operations — Statistics", "Real-time charts: load, memory, disk"),
    ("ui-observability-overview.png", "Observability — Overview", "Platform health, resource usage, alerts"),
    ("ui-observability-metrics.png", "Observability — Metrics", "PromQL query builder, time-series"),
    ("ui-observability-logs.png", "Observability — Logs", "Centralized log viewer with filters"),
    ("ui-observability-events.png", "Observability — Events", "Event stream with severity, type"),
    ("ui-observability-alerts.png", "Observability — Alerts", "Alert rules management, CRUD"),
    ("ui-observability-health.png", "Observability — Health", "Component health checks, API endpoints"),
    ("ui-observability-capacity.png", "Observability — Capacity", "Storage pools, instance resources, forecast"),
    ("ui-administration-users.png", "Administration — Users", "User management, roles, API keys"),
    ("ui-administration-roles.png", "Administration — RBAC", "Role management, permission matrix"),
    ("ui-settings.png", "Settings", "Platform configuration, integrations"),
]

def create_svg(filename, title, subtitle):
    svg = f'''<svg width="1200" height="800" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#0f172a"/>
  <rect x="50" y="50" width="1100" height="700" rx="8" fill="#1e293b" stroke="#334155" stroke-width="1"/>
  <text x="600" y="200" font-family="system-ui, -apple-system" font-size="32" font-weight="600" fill="#f1f5f9" text-anchor="middle">{title}</text>
  <text x="600" y="260" font-family="system-ui, -apple-system" font-size="18" fill="#94a3b8" text-anchor="middle">{subtitle}</text>
  <rect x="550" y="320" width="100" height="100" rx="8" fill="#334155"/>
  <text x="600" y="385" font-family="system-ui" font-size="48" fill="#64748b" text-anchor="middle">📷</text>
  <text x="600" y="460" font-family="system-ui" font-size="14" fill="#64748b" text-anchor="middle">Screenshot Placeholder</text>
  <text x="600" y="490" font-family="system-ui" font-size="12" fill="#475569" text-anchor="middle">Run capture script to generate actual screenshot</text>
  <rect x="400" y="580" width="400" height="40" rx="4" fill="#334155"/>
  <text x="600" y="605" font-family="system-ui" font-size="14" fill="#64748b" text-anchor="middle">OpenVCP UI — Professional Theme</text>
  <text x="600" y="750" font-family="system-ui" font-size="11" fill="#475569" text-anchor="middle">OpenVCP — Open Virtual Compute Platform</text>
</svg>'''
    return svg

os.makedirs(IMAGES_DIR, exist_ok=True)

for filename, title, subtitle in screenshots:
    svg_content = create_svg(filename, title, subtitle)
    # Save as .svg (can be converted to PNG later)
    with open(os.path.join(IMAGES_DIR, filename.replace('.png', '.svg')), 'w') as f:
        f.write(svg_content)

# Also create PNG references by copying SVGs
import shutil
for filename, _, _ in screenshots:
    svg_path = os.path.join(IMAGES_DIR, filename.replace('.png', '.svg'))
    png_path = os.path.join(IMAGES_DIR, filename)
    shutil.copy2(svg_path, png_path)

print(f"Created {len(screenshots)} placeholder images in {IMAGES_DIR}")

