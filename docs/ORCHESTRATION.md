# Codex orchestration for OpenVCP OS

The OpenVCP project uses the Codex native subagent model with the
`rsdenck/orchestrator` repository as its source of reusable agent profiles.

The project work is divided into exclusive fronts. An agent receives only the
front objective, owned paths, dependencies, and focused test commands. Agents
must not edit a path owned by another front. Shared contracts and final
integration remain under the coordinator.

The current machine readable manifest is maintained at:

`https://github.com/rsdenck/orchestrator/blob/main/.codex/openvcp-fronts.json`

The manifest was introduced in commit `7c818de`. It defines thirteen fronts for
the Alpine Linux 3.23 appliance, Rust engine, Go control plane, OVSH, OVC,
security, quality, and documentation.

## Operating rules

1. Select the smallest set of fronts that can complete the requested work.
2. Do not reread generated directories, binaries, or unrelated front paths.
3. Keep one owner for every path and use dependencies instead of overlapping
   edits.
4. Run the focused tests listed by the front before handoff.
5. Report changed files, evidence, contracts, blockers, and the next handoff.
6. Integrate dependent fronts only after their handoffs are available.
7. Never treat a plan, mock, or documentation statement as proof of an
   appliance feature.

## OpenVCP OS priority

The next vertical delivery is the persistent Alpine 3.23 appliance. It must
produce and test the kernel, initramfs, OpenRC services, network persistence,
OVSH login, PostgreSQL state, HTTPS endpoint, and reproducible image together.
The Java and Spring Boot tree remains legacy until equivalent Rust or Go
contracts pass focused and integration tests.

## Handoff

Use the handoff template from the orchestrator repository:

`https://github.com/rsdenck/orchestrator/blob/main/.codex/handoff-template.md`
