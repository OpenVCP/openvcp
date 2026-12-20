# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

**Do not report security vulnerabilities through public GitHub issues.**

Instead, please report them via:
- GitHub Security Advisories (private): [Report a vulnerability](https://github.com/OpenVCP/openvcp/security/advisories/new)
- Email: security@openvcp.org (if available)

We will acknowledge receipt within 48 hours and provide a timeline for assessment.

## Security Practices

### Authentication & Authorization
- All API access requires valid JWT tokens
- RBAC with fine-grained permissions
- mTLS for service-to-service communication
- No default credentials — all credentials must be configured

### Secrets Management
- **Never commit secrets to Git** (enforced by CI)
- Use GitHub Secrets for CI/CD
- Use HashiCorp Vault / External Secrets in production
- Rotate secrets regularly

### Network Security
- All external communication over TLS 1.3
- Internal communication via mTLS
- Network policies enforced by OVN/Security Groups
- Incus API access restricted to OpenVCP Agent

### Supply Chain
- SBOM generated for every release
- Dependency scanning in CI (OWASP Dependency Check, Trivy)
- Container image scanning
- Signed artifacts (cosign)

### Compliance
- Audit logging for all management operations
- Immutable event store
- GDPR-ready data handling

## Security Checklist for Contributors

- [ ] No hardcoded secrets/credentials
- [ ] Input validation on all endpoints
- [ ] Proper error handling (no information leakage)
- [ ] Dependencies updated and scanned
- [ ] Tests for security-critical paths
- [ ] Documentation updated

## Disclosure Policy

We follow coordinated disclosure:
1. Report received → acknowledge within 48h
2. Assessment → severity classification within 5 business days
3. Fix development → coordinated with reporter
4. Public disclosure → after fix is released (typically 90 days)

We credit reporters who follow responsible disclosure (unless anonymity requested).