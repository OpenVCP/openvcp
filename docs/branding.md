# OpenVCP Branding Specification

> Open Virtual Compute Platform: Frontend Design & Branding Specification

**Version:** 1.0  
**Status:** Draft  
**Scope:** OpenVCP Web UI  
**Frontend:** React + TypeScript

---

# 1. Brand Identity

## 1.1 Product

**OpenVCP**  
**Open Virtual Compute Platform**

OpenVCP is an enterprise infrastructure management platform built around Incus for managing virtual machines, containers, clusters, networking, storage and infrastructure resources.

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

The OpenVCP frontend SHALL follow a visual language inspired by **Harbor's enterprise infrastructure UI**.

The design philosophy is:

> Clean, technical, dense, predictable and operational.

The interface must NOT look like:
- consumer software
- a generic SaaS dashboard
- a marketing website
- a cryptocurrency application
- an AI application
- a futuristic/cyberpunk interface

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

Infrastructure administrators need to see a large amount of information simultaneously.

Prefer:
- compact tables
- structured panels
- clear labels
- predictable navigation
- contextual actions

Avoid excessive:
- whitespace
- oversized cards
- decorative graphics
- animations

---

# 4. Color System

The OpenVCP visual identity uses a Harbor-inspired blue/teal infrastructure palette.

The exact colors MUST be centralized in design tokens.

## 4.1 Primary

```css
--ovcp-primary: #0078D4;
--ovcp-primary-hover: #0067B8;
--ovcp-primary-active: #005A9E;
```

Primary is used for:
- primary actions
- links
- selected navigation
- active states
- focus indicators
- important interactive elements

## 4.2 Brand Colors

```css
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
```

The primary brand color is:
```css
--ovcp-brand: var(--ovcp-brand-700);
```

## 4.3 Neutral Colors

Infrastructure interfaces require a strong neutral system.

```css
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
```

## 4.4 Semantic Colors

### Success
```css
--ovcp-success: #2E7D32;
--ovcp-success-bg: #E8F5E9;
```
Used for: Running, Healthy, Connected, Completed, Available

### Warning
```css
--ovcp-warning: #ED6C02;
--ovcp-warning-bg: #FFF4E5;
```
Used for: Warning, Degraded, Maintenance, Resource pressure

### Error
```css
--ovcp-error: #D32F2F;
--ovcp-error-bg: #FDECEC;
```
Used for: Failed, Critical, Offline, Errors

### Information
```css
--ovcp-info: #0288D1;
--ovcp-info-bg: #E1F5FE;
```

## 4.5 Status Colors

Virtual infrastructure status must be immediately recognizable.

| Status | Color |
|--------|-------|
| RUNNING | Success |
| STOPPED | Neutral |
| STARTING | Info |
| STOPPING | Info |
| PAUSED | Warning |
| ERROR | Error |
| UNKNOWN | Neutral |
| OFFLINE | Error |
| MAINTENANCE | Warning |

Example:
```
● Running
● Stopped
● Error
```

The status indicator MUST be accompanied by text.
Do not rely exclusively on color.

---

# 5. Typography

Use a modern system sans-serif font.

Preferred:
```css
font-family:
  Inter,
  -apple-system,
  BlinkMacSystemFont,
  "Segoe UI",
  sans-serif;
```

For technical identifiers:
```css
font-family:
  "JetBrains Mono",
  "SFMono-Regular",
  Consolas,
  monospace;
```

Technical identifiers include:
- VM UUID
- Hostname
- IP address
- MAC address
- UUID
- API endpoint
- task ID
- cluster ID

## 5.1 Typography Scale

| Element | Size / Line Height |
|---------|-------------------|
| Page title | 24px / 32px |
| Section title | 18px / 24px |
| Subsection | 16px / 22px |
| Body | 14px / 20px |
| Secondary | 13px / 18px |
| Caption | 12px / 16px |
| Technical | 13px / 18px |

The UI should generally use 14px as its primary application font size.
This preserves the dense enterprise infrastructure feeling.

---

# 6. Application Layout

The primary layout:

```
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
```

---

# 7. Navigation

The sidebar must be:
- dark
- compact
- persistent on desktop
- collapsible
- icon + label based

Recommended structure:

**Dashboard**

**INFRASTRUCTURE**
  - Datacenters
  - Clusters
  - Hosts

**WORKLOADS**
  - Virtual Machines
  - Containers
  - Images
  - Templates

**RESOURCES**
  - Storage
  - Networks
  - IP Pools

**OPERATIONS**
  - Tasks
  - Events
  - Alarms

**ADMINISTRATION**
  - Users
  - Roles
  - Authentication
  - System

---

# 8. Sidebar

Dark theme:
```css
--ovcp-sidebar-bg: #263238;
--ovcp-sidebar-text: #ECEFF1;
--ovcp-sidebar-muted: #90A4AE;
--ovcp-sidebar-active: #37474F;
```

Active navigation:
```
┌──────────────────────────┐
│ ▸  Virtual Machines      │
└──────────────────────────┘
```

Use a subtle left border or background to identify the active item.
Do not use excessive gradients.

---

# 9. Header

The top header must remain compact.

Recommended:
```
┌──────────────────────────────────────────────────────────────┐
│ ☰  OpenVCP     Datacenter: DC01    🔔  User ▾              │
└──────────────────────────────────────────────────────────────┘
```

Elements:
- product logo
- current context
- notifications
- user menu
- global search when applicable

---

# 10. Logo

The OpenVCP logo must be simple and geometric.

Concept:
```
       ┌─────┐
       │  O  │
       └─────┘
         VCP
```

The logo should work in:
- sidebar
- login screen
- favicon
- CLI
- documentation
- appliance console

Avoid complex illustrations.

---

# 11. Cards

Cards should be functional, not decorative.

Example:
```
┌────────────────────────────────┐
│ CPU                            │
│                                │
│ 48 / 64 cores                  │
│ ███████████████░░░░ 75%        │
│                                │
│ 12 hosts                       │
└────────────────────────────────┘
```

Border:
```css
border: 1px solid var(--ovcp-gray-200);
border-radius: 4px;
```

Avoid excessive rounded corners.

---

# 12. Tables

Tables are a primary UI component.

Example:
```
┌────────┬───────────┬────────┬──────────┬────────────┐
│ Name   │ Host      │ CPU    │ Memory   │ Status     │
├────────┼───────────┼────────┼──────────┼────────────┤
│ VM-001 │ node-01   │ 4 vCPU │ 8 GB     │ ● Running  │
│ VM-002 │ node-02   │ 2 vCPU │ 4 GB     │ ● Stopped  │
│ VM-003 │ node-03   │ 8 vCPU │ 16 GB    │ ● Running  │
└────────┴───────────┴────────┴──────────┴────────────┘
```

Table requirements:
- compact rows
- sortable columns
- filtering
- pagination
- selectable rows
- contextual actions
- column customization where appropriate

---

# 13. Buttons

Primary:
```
[ Create VM ]
```

Secondary:
```
[ Cancel ]
```

Danger:
```
[ Delete ]
```

Button hierarchy:
1. Primary
2. Secondary
3. Tertiary
4. Destructive

Avoid multiple primary buttons in the same context.

---

# 14. Forms

Infrastructure forms should be structured.

Example:
```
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
```

Complex forms should use tabs or sections.

---

# 15. VM Details

The VM details page is one of the most important screens.

```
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
```

---

# 16. Dashboard

The dashboard must emphasize operational information.

```
┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐
│ Hosts      │ │ VMs        │ │ Containers │ │ Alerts     │
│ 12         │ │ 184        │ │ 329        │ │ 3          │
│ Healthy    │ │ Running    │ │ Running    │ │ Warning    │
└────────────┘ └────────────┘ └────────────┘ └────────────┘
```

Then:
- Cluster Health
- Resource Utilization
- Recent Tasks
- Active Alerts
- Recent Events

Do not make the dashboard a marketing dashboard.
It is an operations console.

---

# 17. Icons

Use one consistent icon library.

Recommended: **Lucide Icons**

Icons should be:
- simple
- outline based
- consistent
- 16 a 20px in application UI

Examples:
- Server
- Database
- Network
- HardDrive
- Cpu
- MemoryStick
- Container
- Monitor
- Settings
- Users
- Shield
- Activity
- AlertTriangle
- CheckCircle
- XCircle

Do not mix multiple icon libraries.

---

# 18. Border Radius

Use restrained rounding.
```css
--ovcp-radius-sm: 2px;
--ovcp-radius-md: 4px;
--ovcp-radius-lg: 6px;
```

Default:
```css
border-radius: 4px;
```

The interface should remain enterprise-oriented rather than consumer-oriented.

---

# 19. Shadows

Use minimal shadows.

Preferred:
```css
box-shadow:
  0 1px 3px rgba(0,0,0,0.08);
```

Avoid large floating shadows.

---

# 20. Spacing

Use an 8px spacing system.
```
4px
8px
12px
16px
24px
32px
40px
48px
64px
```

Default component spacing:
- small: 8px
- normal: 16px
- section: 24px
- page: 32px

---

# 21. Dark Mode

Dark mode is REQUIRED.

The dark theme must remain suitable for 24/7 infrastructure operations.

Background:
```css
--ovcp-dark-bg: #121212;
--ovcp-dark-surface: #1E1E1E;
--ovcp-dark-surface-2: #242424;
```

Text:
```css
--ovcp-dark-text: #FFFFFF;
--ovcp-dark-text-secondary: #B0BEC5;
```

Borders:
```css
--ovcp-dark-border: #37474F;
```

The dark theme must not simply invert the light theme.

---

# 22. Notifications

Notifications must be categorized:
- INFO
- WARNING
- ERROR
- SUCCESS

Example:
```
⚠ Host node-03 has 92% memory utilization
2 minutes ago
```

Critical alerts must remain visually distinct.

---

# 23. Tasks

OpenVCP should expose long-running infrastructure operations.

Example:
```
Tasks

● Creating VM-102                 72%
● Migrating VM-045               100% ✓
● Creating snapshot VM-081        34%
✕ Removing VM-032                    Failed
```

Tasks should be globally accessible.

---

# 24. Events

Events are immutable operational records.

Example:
```
12:42:01  VM-001 started
12:40:22  Host node-02 joined cluster
12:37:11  Snapshot created
12:35:02  User admin logged in
```

---

# 25. UX Rules

## DO
- Keep interfaces compact
- Use predictable navigation
- Prefer tables for infrastructure inventory
- Show status explicitly
- Show resource utilization
- Provide contextual actions
- Use confirmation for destructive operations
- Make errors actionable
- Keep terminology consistent

## DON'T
- Use giant hero sections
- Use excessive gradients
- Use excessive animations
- Hide important infrastructure information
- Use color as the only status indicator
- Use rounded "mobile app" style cards everywhere
- Create decorative dashboards

---

# 26. Responsive Design

Desktop is the primary target.

Supported:
- 1920 × 1080
- 1600 × 900
- 1440 × 900
- 1366 × 768
- 1280 × 800

Tablet support is secondary.

Mobile is limited to:
- monitoring
- alerts
- basic operations
- authentication

The primary administration experience is desktop-oriented.

---

# 27. Accessibility

The frontend MUST target WCAG 2.1 AA.

Requirements:
- keyboard navigation
- visible focus
- semantic HTML
- sufficient contrast
- ARIA where necessary
- status not communicated only through color
- screen-reader compatible controls

---

# 28. Frontend Technology

Recommended:
- React
- TypeScript
- Vite
- TanStack Query
- React Router
- Zustand
- Lucide React

UI component system:
- Ant Design

or an internally controlled component system based on the OpenVCP design tokens.

The final implementation must preserve this branding regardless of the chosen component library.

---

# 29. Design Tokens

All visual properties MUST be centralized.

Example:
```
src/
└── theme/
    ├── colors.ts
    ├── typography.ts
    ├── spacing.ts
    ├── shadows.ts
    ├── radius.ts
    └── tokens.ts
```

Components MUST NOT contain arbitrary colors.

Bad:
```css
color: #0078D4;
```

Good:
```css
color: var(--ovcp-primary);
```

---

# 30. Component Architecture

```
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
```

---

# 31. Branding Rule

The OpenVCP frontend should immediately communicate:
> "This is infrastructure software."

The visual language must prioritize:
- Clarity > Decoration
- Information > Marketing
- Consistency > Novelty
- Operations > Presentation
- Enterprise > Consumer

---

# 32. Brand Summary

| Property | Value |
|----------|-------|
| Product | OpenVCP |
| Full name | Open Virtual Compute Platform |
| Visual reference | Harbor |
| Style | Enterprise Infrastructure |
| Primary color | Blue / Teal |
| Typography | Inter / Segoe UI |
| Technical font | JetBrains Mono |
| Iconography | Lucide |
| Layout | Dense / Structured |
| Navigation | Dark sidebar |
| Corners | 4px default |
| Spacing | 8px grid |
| Dark Mode | Required |
| Frontend | React + TypeScript |
| Backend | Spring Boot |
| Infrastructure Engine | Incus |