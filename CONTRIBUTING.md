# Contributing to OpenVCP

Thank you for your interest in contributing to OpenVCP! This document outlines the process and guidelines for contributing.

## Code of Conduct

This project adheres to the [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## How to Contribute

### Reporting Issues

Before creating an issue, please check if it already exists. Use the issue templates:
- [Bug Report](.github/ISSUE_TEMPLATE/bug_report.md)
- [Feature Request](.github/ISSUE_TEMPLATE/feature_request.md)
- [Security Issue](.github/ISSUE_TEMPLATE/security.md)

### Development Workflow

1. **Fork** the repository
2. **Create a branch** from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/your-bug-fix
   ```
3. **Make your changes** following the coding standards
4. **Test your changes**:
   ```bash
   make test
   make lint
   ```
5. **Commit** using [Conventional Commits](https://www.conventionalcommits.org/):
   ```bash
   git commit -m "feat(scope): your description"
   ```
6. **Push** to your fork:
   ```bash
   git push origin feature/your-feature-name
   ```
7. **Open a Pull Request** against `main`

### Commit Message Format

We use Conventional Commits:

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

Types:
- `feat` — New feature
- `fix` — Bug fix
- `docs` — Documentation changes
- `refactor` — Code refactoring
- `test` — Adding/updating tests
- `build` — Build system changes
- `ci` — CI/CD changes
- `perf` — Performance improvements
- `style` — Code style changes
- `chore` — Maintenance tasks
- `security` — Security fixes

Scopes: `backend`, `frontend`, `agent`, `cli`, `terraform`, `appliance`, `docs`, `infra`, `api`

Examples:
```
feat(backend): add VM creation endpoint
fix(frontend): correct dashboard metric display
docs(api): document authentication flow
refactor(agent): simplify Incus client
```

### Pull Request Requirements

All PRs must:
- Pass all CI checks (build, lint, tests, security)
- Have at least 1 approval from a CODEOWNER
- Resolve all review comments
- Update documentation if applicable
- Include tests for new functionality

### Coding Standards

#### General
- No mock/fake data in production code (see [inicio.md](inicio.md))
- All data must come from real sources
- Explicit error handling — never silence errors
- Document all public APIs

#### Backend (Spring Boot)
- Java 21+, Maven/Gradle
- Follow Spring Boot best practices
- Use OpenAPI/Swagger for API docs
- Integration tests with Testcontainers

#### Frontend (React + TypeScript)
- TypeScript strict mode
- TanStack Query for data fetching
- Ant Design or custom components with design tokens
- Unit tests with Vitest, E2E with Playwright

#### Agent (Go)
- Go 1.22+
- Clean architecture
- gRPC for internal communication
- Prometheus metrics

## Development Environment

```bash
# Install tools
make dev-setup

# Run locally
make dev
```

## Release Process

Releases follow [Semantic Versioning](https://semver.org/):
- MAJOR: Breaking changes
- MINOR: New features (backward compatible)
- PATCH: Bug fixes (backward compatible)

See [RELEASE.md](docs/16-operations/deployment.md#release-process) for details.

## Questions?

Open a [discussion](https://github.com/OpenVCP/openvcp/discussions) or check existing issues.