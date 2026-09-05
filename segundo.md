# CONSTRUÇÃO DE PLATAFORMA DE VIRTUALIZAÇÃO + CLOUD
- USANDO INCLUS E SPRING BOOT!
- ARQUITETURA PARA CONTAINERS E VMS!
-----------------------------------------------------------
- ENGENHARIA AVANÇADA DE LINUX!
-----------------------------------------------------------
- REPO REMOTO: https://github.com/rsdenck/openvcp.git
-----------------------------------------------------------
OpenVCP/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
├── CODE_OF_CONDUCT.md
│
├── docs/
│   ├── 00-overview/
│   │   ├── vision.md
│   │   ├── goals.md
│   │   ├── non-goals.md
│   │   ├── terminology.md
│   │   └── glossary.md
│   │
│   ├── 01-architecture/
│   │   ├── architecture.md
│   │   ├── principles.md
│   │   ├── components.md
│   │   ├── control-plane.md
│   │   ├── data-plane.md
│   │   ├── communication.md
│   │   └── adr/
│   │
│   ├── 02-appliance/
│   │   ├── appliance.md
│   │   ├── installation.md
│   │   ├── boot-process.md
│   │   ├── services.md
│   │   ├── filesystem.md
│   │   ├── configuration.md
│   │   ├── upgrades.md
│   │   └── recovery.md
│   │
│   ├── 03-openvp/
│   │   ├── virtualization.md
│   │   ├── vm.md
│   │   ├── containers.md
│   │   ├── images.md
│   │   ├── templates.md
│   │   ├── snapshots.md
│   │   ├── cloning.md
│   │   ├── migration.md
│   │   └── console.md
│   │
│   ├── 04-openvdc/
│   │   ├── datacenter.md
│   │   ├── cluster.md
│   │   ├── hosts.md
│   │   ├── resource-pools.md
│   │   ├── tenants.md
│   │   ├── projects.md
│   │   └── quotas.md
│   │
│   ├── 05-storage/
│   │   ├── architecture.md
│   │   ├── local-storage.md
│   │   ├── shared-storage.md
│   │   ├── ceph.md
│   │   ├── zfs.md
│   │   ├── backups.md
│   │   └── snapshots.md
│   │
│   ├── 06-network/
│   │   ├── architecture.md
│   │   ├── bridges.md
│   │   ├── vlans.md
│   │   ├── vxlan.md
│   │   ├── ovn.md
│   │   ├── ipam.md
│   │   └── security-groups.md
│   │
│   ├── 07-cluster/
│   │   ├── clustering.md
│   │   ├── quorum.md
│   │   ├── ha.md
│   │   ├── fencing.md
│   │   ├── maintenance.md
│   │   └── failure-domains.md
│   │
│   ├── 08-management/
│   │   ├── spring-boot.md
│   │   ├── api.md
│   │   ├── authentication.md
│   │   ├── rbac.md
│   │   ├── audit.md
│   │   ├── tasks.md
│   │   └── events.md
│   │
│   ├── 09-frontend/
│   │   ├── react.md
│   │   ├── architecture.md
│   │   ├── design-system.md
│   │   ├── dashboard.md
│   │   └── ux.md
│   │
│   ├── 10-agent/
│   │   ├── agent.md
│   │   ├── architecture.md
│   │   ├── api.md
│   │   └── security.md
│   │
│   ├── 11-database/
│   │   ├── data-model.md
│   │   ├── postgresql.md
│   │   ├── migrations.md
│   │   └── backup.md
│   │
│   ├── 12-observability/
│   │   ├── metrics.md
│   │   ├── logging.md
│   │   ├── tracing.md
│   │   ├── alerts.md
│   │   └── health.md
│   │
│   ├── 13-api/
│   │   ├── rest.md
│   │   ├── websocket.md
│   │   ├── authentication.md
│   │   └── openapi.md
│   │
│   ├── 14-automation/
│   │   ├── cli.md
│   │   ├── terraform.md
│   │   ├── webhooks.md
│   │   └── sdk.md
│   │
│   ├── 15-security/
│   │   ├── threat-model.md
│   │   ├── secrets.md
│   │   ├── tls.md
│   │   ├── rbac.md
│   │   └── hardening.md
│   │
│   ├── 16-operations/
│   │   ├── deployment.md
│   │   ├── monitoring.md
│   │   ├── troubleshooting.md
│   │   ├── disaster-recovery.md
│   │   └── runbooks/
│   │
│   ├── 17-development/
│   │   ├── development-environment.md
│   │   ├── backend.md
│   │   ├── frontend.md
│   │   ├── agent.md
│   │   ├── testing.md
│   │   └── ci-cd.md
│   │
│   └── 18-roadmap/
│       ├── roadmap.md
│       ├── mvp.md
│       ├── v1.md
│       ├── v2.md
│       └── future.md
│
├── backend/
│   └── openvcp-manager/
│
├── frontend/
│   └── openvcp-ui/
│
├── agent/
│   └── openvcp-agent/
│
├── cli/
│   └── openvcp-cli/
│
├── terraform/
│   └── terraform-provider-openvcp/
│
└── appliance/
    ├── installer/
    ├── system/
    └── images/

---------------------------------------------------
# Arquitetura-base que documentaremos
                         ┌──────────────────────┐
                         │      OpenVCP UI      │
                         │ React + TypeScript   │
                         └──────────┬───────────┘
                                    │
                         HTTPS / WebSocket
                                    │
                         ┌──────────▼───────────┐
                         │   OpenVCP Manager     │
                         │      Spring Boot      │
                         │                       │
                         │ API / RBAC / Auth     │
                         │ Inventory             │
                         │ Scheduler             │
                         │ Cluster                │
                         │ Storage                │
                         │ Network                │
                         │ Tasks / Events         │
                         └──────────┬────────────┘
                                    │
                              Internal API
                                    │
                         ┌──────────▼───────────┐
                         │   OpenVCP Agent       │
                         │                       │
                         │ Host management       │
                         │ Incus integration     │
                         │ Network               │
                         │ Storage               │
                         │ Metrics               │
                         └──────────┬────────────┘
                                    │
                              Incus API
                                    │
                         ┌──────────▼───────────┐
                         │         Incus         │
                         │                       │
                         │ Containers + VMs      │
                         └──────────┬────────────┘
                                    │
                         ┌──────────▼───────────┐
                         │ Linux / Kernel        │
                         │ LXC + QEMU/KVM        │
                         └───────────────────────┘

- E os conceitos ficam separados
OPENVCP
│
├── OpenVP
│   └── Virtualization / Workloads
│
├── OpenVDC
│   └── Datacenter / Cluster / Hosts
│
├── Storage
│   └── Local / Shared / Ceph / ZFS
│
├── Network
│   └── Bridge / VLAN / OVN / VXLAN
│
├── HA
│   └── Availability / Failover
│
├── Security
│   └── IAM / RBAC / TLS / Audit
│
├── Management
│   └── API / Tasks / Events
│
└── Automation
    └── CLI / Terraform / Webhooks
|---Branding
	|-----branding.md
	
----------------------
- branding do frontend:
# OpenVCP Frontend Branding

> Open Virtual Compute Platform — Frontend Design & Branding Specification

**Version:** 1.0  
**Status:** Draft  
**Scope:** OpenVCP Web UI  
**Frontend:** React + TypeScript

---

# 1. Brand Identity

## 1.1 Product

**OpenVCP**

**Open Virtual Compute Platform**

OpenVCP is an enterprise infrastructure management platform built around
Incus for managing virtual machines, containers, clusters, networking,
storage and infrastructure resources.

The frontend must communicate:

- Enterprise
- Infrastructure
- Reliability
- Technical precision
- Simplicity
- Operational visibility
- Open source
- Cloud-native architecture

---

# 2. Visual Direction

The OpenVCP frontend SHALL follow a visual language inspired by
**Harbor's enterprise infrastructure UI**.

The design philosophy is:

> Clean, technical, dense, predictable and operational.

The interface must NOT look like:

- consumer software;
- a generic SaaS dashboard;
- a marketing website;
- a cryptocurrency application;
- an AI application;
- a futuristic/cyberpunk interface.

The interface SHOULD look like infrastructure software.

References in terms of visual language:

- Harbor
- Kubernetes Dashboard
- VMware vSphere
- CNCF infrastructure projects
- Enterprise network management systems

Harbor is the primary visual reference.

---

# 3. Design Principles

## 3.1 Information Density

Infrastructure administrators need to see a large amount of
information simultaneously.

Prefer:

- compact tables;
- structured panels;
- clear labels;
- predictable navigation;
- contextual actions.

Avoid excessive:

- whitespace;
- oversized cards;
- decorative graphics;
- animations.

---

# 4. Color System

The OpenVCP visual identity uses a Harbor-inspired blue/teal
infrastructure palette.

The exact colors MUST be centralized in design tokens.

## 4.1 Primary

```css
--ovcp-primary: #0078D4;
--ovcp-primary-hover: #0067B8;
--ovcp-primary-active: #005A9E;
Primary is used for:

primary actions;
links;
selected navigation;
active states;
focus indicators;
important interactive elements.
5. Brand Colors
--ovcp-brand-50:  #F0FAFF;
--ovcp-brand-100: #E1F5FE;
--ovcp-brand-200: #B3E5FC;
--ovcp-brand-300: #81D4FA;
--ovcp-brand-400: #29B6F6;
--ovcp-brand-500: #03A9F4;
--ovcp-brand-600: #039BE5;
--ovcp-brand-700: #0288D1;
--ovcp-brand-800: #0277BD;
--ovcp-brand-900: #01579B;

The primary brand color is:

--ovcp-brand: var(--ovcp-brand-700);
6. Neutral Colors

Infrastructure interfaces require a strong neutral system.

--ovcp-gray-50:  #FAFAFA;
--ovcp-gray-100: #F5F5F5;
--ovcp-gray-200: #EEEEEE;
--ovcp-gray-300: #E0E0E0;
--ovcp-gray-400: #BDBDBD;
--ovcp-gray-500: #9E9E9E;
--ovcp-gray-600: #757575;
--ovcp-gray-700: #616161;
--ovcp-gray-800: #424242;
--ovcp-gray-900: #212121;
7. Semantic Colors
Success
--ovcp-success: #2E7D32;
--ovcp-success-bg: #E8F5E9;

Used for:

Running
Healthy
Connected
Completed
Available
Warning
--ovcp-warning: #ED6C02;
--ovcp-warning-bg: #FFF4E5;

Used for:

Warning
Degraded
Maintenance
Resource pressure
Error
--ovcp-error: #D32F2F;
--ovcp-error-bg: #FDECEC;

Used for:

Failed
Critical
Offline
Errors
Information
--ovcp-info: #0288D1;
--ovcp-info-bg: #E1F5FE;
8. Status Colors

Virtual infrastructure status must be immediately recognizable.

RUNNING       → Success
STOPPED       → Neutral
STARTING      → Info
STOPPING      → Info
PAUSED        → Warning
ERROR         → Error
UNKNOWN       → Neutral
OFFLINE       → Error
MAINTENANCE   → Warning

Example:

● Running
● Stopped
● Error

The status indicator MUST be accompanied by text.

Do not rely exclusively on color.

9. Typography

Use a modern system sans-serif font.

Preferred:

font-family:
  Inter,
  -apple-system,
  BlinkMacSystemFont,
  "Segoe UI",
  sans-serif;

For technical identifiers:

font-family:
  "JetBrains Mono",
  "SFMono-Regular",
  Consolas,
  monospace;

Technical identifiers include:

VM UUID
Hostname
IP address
MAC address
UUID
API endpoint
task ID
cluster ID
10. Typography Scale
Page title        24px / 32px
Section title     18px / 24px
Subsection        16px / 22px
Body              14px / 20px
Secondary         13px / 18px
Caption           12px / 16px
Technical         13px / 18px

The UI should generally use 14px as its primary application font size.

This preserves the dense enterprise infrastructure feeling.

11. Application Layout

The primary layout:

┌─────────────────────────────────────────────────────────────┐
│ OpenVCP                                      User  Settings │
├───────────────┬─────────────────────────────────────────────┤
│               │                                             │
│ Dashboard     │                                             │
│               │                                             │
│ Infrastructure│                                             │
│  Datacenters  │              APPLICATION AREA               │
│  Clusters     │                                             │
│  Hosts        │                                             │
│               │                                             │
│ Workloads     │                                             │
│  VMs          │                                             │
│  Containers   │                                             │
│  Templates    │                                             │
│               │                                             │
│ Resources     │                                             │
│  Storage      │                                             │
│  Networks     │                                             │
│               │                                             │
│ Administration│                                             │
│  Users        │                                             │
│  Roles        │                                             │
│  Settings     │                                             │
│               │                                             │
└───────────────┴─────────────────────────────────────────────┘
12. Navigation

The sidebar must be:

dark;
compact;
persistent on desktop;
collapsible;
icon + label based.

Recommended structure:

Dashboard

INFRASTRUCTURE
  Datacenters
  Clusters
  Hosts

WORKLOADS
  Virtual Machines
  Containers
  Images
  Templates

RESOURCES
  Storage
  Networks
  IP Pools

OPERATIONS
  Tasks
  Events
  Alarms

ADMINISTRATION
  Users
  Roles
  Authentication
  System
13. Sidebar

Dark theme:

--ovcp-sidebar-bg: #263238;
--ovcp-sidebar-text: #ECEFF1;
--ovcp-sidebar-muted: #90A4AE;
--ovcp-sidebar-active: #37474F;

Active navigation:

┌──────────────────────────┐
│ ▸  Virtual Machines      │
└──────────────────────────┘

Use a subtle left border or background to identify the active item.

Do not use excessive gradients.

14. Header

The top header must remain compact.

Recommended:

┌──────────────────────────────────────────────────────────────┐
│ ☰  OpenVCP     Datacenter: DC01    🔔  User ▾              │
└──────────────────────────────────────────────────────────────┘

Elements:

product logo;
current context;
notifications;
user menu;
global search when applicable.
15. Logo

The OpenVCP logo must be simple and geometric.

Concept:

       ┌─────┐
       │  O  │
       └─────┘
         VCP

The logo should work in:

sidebar;
login screen;
favicon;
CLI;
documentation;
appliance console.

Avoid complex illustrations.

16. Cards

Cards should be functional, not decorative.

Example:

┌────────────────────────────────┐
│ CPU                            │
│                                │
│ 48 / 64 cores                  │
│ ███████████████░░░░ 75%        │
│                                │
│ 12 hosts                       │
└────────────────────────────────┘

Border:

border: 1px solid var(--ovcp-gray-200);
border-radius: 4px;

Avoid excessive rounded corners.

17. Tables

Tables are a primary UI component.

Example:

┌────────┬───────────┬────────┬──────────┬────────────┐
│ Name   │ Host      │ CPU    │ Memory   │ Status     │
├────────┼───────────┼────────┼──────────┼────────────┤
│ VM-001 │ node-01   │ 4 vCPU │ 8 GB     │ ● Running  │
│ VM-002 │ node-02   │ 2 vCPU │ 4 GB     │ ● Stopped  │
│ VM-003 │ node-03   │ 8 vCPU │ 16 GB    │ ● Running  │
└────────┴───────────┴────────┴──────────┴────────────┘

Table requirements:

compact rows;
sortable columns;
filtering;
pagination;
selectable rows;
contextual actions;
column customization where appropriate.
18. Buttons

Primary:

[ Create VM ]

Secondary:

[ Cancel ]

Danger:

[ Delete ]

Button hierarchy:

Primary
Secondary
Tertiary
Destructive

Avoid multiple primary buttons in the same context.

19. Forms

Infrastructure forms should be structured.

Example:

Create Virtual Machine

General
──────────────────────────────

Name
[ ubuntu-01                    ]

Description
[                              ]

Resources
──────────────────────────────

CPU
[ 4 ]

Memory
[ 8192 ] MB

Storage
[ datastore-01 ▼ ]

Network
[ network-100 ▼ ]

                    [Cancel] [Create]

Complex forms should use tabs or sections.

20. VM Details

The VM details page is one of the most important screens.

VM-001
Running ●

[Start] [Stop] [Restart] [Console] [More ▾]

────────────────────────────────────────

Overview

CPU             4 vCPU
Memory          8 GB
Storage         100 GB
Host            node-01
IP              10.10.10.50
OS              Ubuntu 24.04

────────────────────────────────────────

Performance

CPU       ███████░░░ 67%
Memory    █████░░░░░ 51%
Network   1.2 Gbps
Disk      230 MB/s
21. Dashboard

The dashboard must emphasize operational information.

┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐
│ Hosts      │ │ VMs        │ │ Containers │ │ Alerts     │
│ 12         │ │ 184        │ │ 329        │ │ 3          │
│ Healthy    │ │ Running    │ │ Running    │ │ Warning    │
└────────────┘ └────────────┘ └────────────┘ └────────────┘

Then:

Cluster Health
Resource Utilization
Recent Tasks
Active Alerts
Recent Events

Do not make the dashboard a marketing dashboard.

It is an operations console.

22. Icons

Use one consistent icon library.

Recommended:

Lucide Icons

Icons should be:

simple;
outline based;
consistent;
16–20px in application UI.

Examples:

Server
Database
Network
HardDrive
Cpu
MemoryStick
Container
Monitor
Settings
Users
Shield
Activity
AlertTriangle
CheckCircle
XCircle

Do not mix multiple icon libraries.

23. Border Radius

Use restrained rounding.

--ovcp-radius-sm: 2px;
--ovcp-radius-md: 4px;
--ovcp-radius-lg: 6px;

Default:

border-radius: 4px;

The interface should remain enterprise-oriented rather than consumer-oriented.

24. Shadows

Use minimal shadows.

Preferred:

box-shadow:
  0 1px 3px rgba(0,0,0,0.08);

Avoid large floating shadows.

25. Spacing

Use an 8px spacing system.

4px
8px
12px
16px
24px
32px
40px
48px
64px

Default component spacing:

small      8px
normal     16px
section    24px
page       32px
26. Dark Mode

Dark mode is REQUIRED.

The dark theme must remain suitable for
24/7 infrastructure operations.

Background:

--ovcp-dark-bg: #121212;
--ovcp-dark-surface: #1E1E1E;
--ovcp-dark-surface-2: #242424;

Text:

--ovcp-dark-text: #FFFFFF;
--ovcp-dark-text-secondary: #B0BEC5;

Borders:

--ovcp-dark-border: #37474F;

The dark theme must not simply invert the light theme.

27. Notifications

Notifications must be categorized:

INFO
WARNING
ERROR
SUCCESS

Example:

⚠ Host node-03 has 92% memory utilization

2 minutes ago

Critical alerts must remain visually distinct.

28. Tasks

OpenVCP should expose long-running infrastructure operations.

Example:

Tasks

● Creating VM-102                 72%
● Migrating VM-045               100% ✓
● Creating snapshot VM-081        34%
✕ Removing VM-032                    Failed

Tasks should be globally accessible.

29. Events

Events are immutable operational records.

Example:

12:42:01  VM-001 started
12:40:22  Host node-02 joined cluster
12:37:11  Snapshot created
12:35:02  User admin logged in
30. UX Rules
DO
Keep interfaces compact.
Use predictable navigation.
Prefer tables for infrastructure inventory.
Show status explicitly.
Show resource utilization.
Provide contextual actions.
Use confirmation for destructive operations.
Make errors actionable.
Keep terminology consistent.
DON'T
Use giant hero sections.
Use excessive gradients.
Use excessive animations.
Hide important infrastructure information.
Use color as the only status indicator.
Use rounded "mobile app" style cards everywhere.
Create decorative dashboards.
31. Responsive Design

Desktop is the primary target.

Supported:

1920 × 1080
1600 × 900
1440 × 900
1366 × 768
1280 × 800

Tablet support is secondary.

Mobile is limited to:

monitoring;
alerts;
basic operations;
authentication.

The primary administration experience is desktop-oriented.

32. Accessibility

The frontend MUST target WCAG 2.1 AA.

Requirements:

keyboard navigation;
visible focus;
semantic HTML;
sufficient contrast;
ARIA where necessary;
status not communicated only through color;
screen-reader compatible controls.
33. Frontend Technology

Recommended:

React
TypeScript
Vite
TanStack Query
React Router
Zustand
Lucide React

UI component system:

Ant Design

or an internally controlled component system based on
the OpenVCP design tokens.

The final implementation must preserve this branding regardless
of the chosen component library.

34. Design Tokens

All visual properties MUST be centralized.

Example:

src/
└── theme/
    ├── colors.ts
    ├── typography.ts
    ├── spacing.ts
    ├── shadows.ts
    ├── radius.ts
    └── tokens.ts

Components MUST NOT contain arbitrary colors.

Bad:

color: #0078D4;

Good:

color: var(--ovcp-primary);
35. Component Architecture
src/
├── components/
│   ├── Button/
│   ├── Table/
│   ├── Card/
│   ├── Status/
│   ├── Modal/
│   ├── Form/
│   ├── Navigation/
│   ├── Sidebar/
│   ├── Header/
│   └── Charts/
│
├── layouts/
│   ├── AppLayout/
│   └── AuthLayout/
│
├── pages/
│   ├── Dashboard/
│   ├── Datacenters/
│   ├── Clusters/
│   ├── Hosts/
│   ├── VirtualMachines/
│   ├── Containers/
│   ├── Storage/
│   ├── Networks/
│   ├── Tasks/
│   ├── Events/
│   └── Administration/
│
└── theme/
    ├── colors.ts
    ├── tokens.ts
    └── theme.ts
36. Branding Rule

The OpenVCP frontend should immediately communicate:

"This is infrastructure software."

The visual language must prioritize:

Clarity > Decoration

Information > Marketing

Consistency > Novelty

Operations > Presentation

Enterprise > Consumer

37. Brand Summary
Product:
OpenVCP

Full name:
Open Virtual Compute Platform

Visual reference:
Harbor

Style:
Enterprise Infrastructure

Primary color:
Blue / Teal

Typography:
Inter / Segoe UI

Technical font:
JetBrains Mono

Iconography:
Lucide

Layout:
Dense / Structured

Navigation:
Dark sidebar

Corners:
4px default

Spacing:
8px grid

Dark Mode:
Required

Frontend:
React + TypeScript

Backend:
Spring Boot

Infrastructure Engine:
Incus
38. Final Design Statement

OpenVCP must look like a serious infrastructure platform.

It should feel natural to an administrator familiar with:

VMware vSphere
Proxmox VE
Harbor
Kubernetes
OpenShift
Nutanix
Linux infrastructure

The interface must communicate operational confidence without
visual excess.

OpenVCP is infrastructure software first.


Eu usaria esse `branding.md` como **contrato visual do frontend**. E, para ficar realmente fiel ao Harbor, o próximo nível ser
----------------------------------
- STEP 3: terceiro.md
