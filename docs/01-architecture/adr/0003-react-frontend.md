# ADR 0003: React + TypeScript Frontend

## Status
Accepted

## Context
OpenVCP UI needs a modern, maintainable frontend framework. Options:
- **React 18 + TypeScript** (dominant ecosystem, TanStack Query, Zustand, excellent tooling)
- **Vue 3 + TypeScript** (simpler, but smaller enterprise ecosystem)
- **Svelte/SvelteKit** (innovative, but smaller talent pool)
- **Angular** (opinionated, heavy, declining popularity)
- **Plain HTML/HTMX** (too limited for complex infrastructure UI)

## Decision
Use **React 18 + TypeScript + Vite** for the frontend.

## Rationale
- **TypeScript** — strict typing catches bugs early, essential for complex domain models
- **React 18** — concurrent features, automatic batching, Server Components ready
- **TanStack Query** — best-in-class server state management (caching, deduping, retries)
- **Zustand** — minimal client state (auth, UI, tenant context)
- **Vite** — fast HMR, optimized builds, TypeScript native
- **Ant Design** — enterprise component library, customizable with design tokens
- **Lucide Icons** — consistent, clean icon set
- **Vitest + Playwright** — modern testing stack

## Consequences
- **Positive**: Large talent pool, rich ecosystem, excellent DX, type safety
- **Negative**: Bundle size (mitigated by code splitting), rapid ecosystem changes
- **Mitigation**: Pin dependencies, automated dependabot updates, strict TypeScript config

## Implementation
- Feature-based folder structure (pages, components, hooks, services, store, types, theme)
- Design tokens in `src/theme/` (colors, typography, spacing, shadows, radius)
- OpenAPI-generated TypeScript types from Manager's SpringDoc
- Dark mode via CSS variables + class strategy
- WebSocket for real-time updates (tasks, events, metrics)