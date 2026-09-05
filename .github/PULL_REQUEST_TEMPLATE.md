# Pull Request Template

## Description
<!-- Provide a clear and concise description of the changes -->

## Type of Change
<!-- Check all that apply -->
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Documentation update
- [ ] Refactoring (no functional changes)
- [ ] Performance improvement
- [ ] Security fix
- [ ] CI/CD change
- [ ] Dependency update

## Related Issues
<!-- Link to related issues using keywords: fixes, closes, resolves, relates to -->
- Fixes #(issue number)
- Relates to #(issue number)

## Changes Made
<!-- List the key changes made in this PR -->
1.
2.
3.

## Testing
<!-- Describe how you tested your changes -->
### Unit Tests
- [ ] All existing unit tests pass
- [ ] New unit tests added for new functionality

### Integration Tests
- [ ] Integration tests pass (if applicable)

### Manual Testing
- [ ] Tested locally
- [ ] Tested in staging environment

### Test Commands
```bash
# Commands used to test
make test
```

## Screenshots (if applicable)
<!-- Add screenshots for UI changes -->

## Checklist
<!-- Ensure all items are checked before requesting review -->
- [ ] Code follows the project's coding standards
- [ ] No mock/fake data in production code paths (per [inicio.md](../inicio.md))
- [ ] All data comes from real sources (Incus API, PostgreSQL, Prometheus, etc.)
- [ ] Error handling implemented (no silent failures)
- [ ] Documentation updated (README, API docs, architecture docs)
- [ ] CHANGELOG.md updated (if user-facing change)
- [ ] No secrets/credentials in code or config files
- [ ] .gitignore updated if new file types added
- [ ] Conventional Commits used for commit messages
- [ ] Branch named correctly (feature/, fix/, docs/, etc.)
- [ ] PR title follows Conventional Commits format

## Breaking Changes
<!-- If this is a breaking change, describe what breaks and migration path -->

## Deployment Notes
<!-- Any special deployment considerations -->
- [ ] Database migration required (Flyway)
- [ ] Configuration changes required
- [ ] Service restart required
- [ ] Backward compatible