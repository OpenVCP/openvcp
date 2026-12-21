# Maven migration status

The Maven tree was a legacy build description without Java source files in the
published repository. The native replacements are already built from Go and
Rust:

| Legacy module | Native replacement | State |
| --- | --- | --- |
| openvcp-database | PostgreSQL migrations and Go pgx store | Migrated |
| openvcp-auth | Go authentication and RBAC packages | Migrated in native tree |
| openvcp-inventory | Go control plane inventory packages | Migrated in native tree |
| openvcp-api-gateway | Go API in `control-plane/openvcp-api` | Migrated in native tree |
| openvcp-integration-tests | Go tests and native workflow | Migrated in native tree |
| openvcp-manager parent | Go manager and Rust engine build | Migrated |

The Java, Spring Boot, Maven wrapper, and Maven project files were removed from
the tracked source after the native paths were verified. The historical SQL
migrations remain available as data references until the PostgreSQL schema is
fully consolidated.

The appliance build does not install Java, Maven, Spring Boot, or Incus. Alpine
OpenRC starts the Go manager, Go agent, Rust engine, PostgreSQL, and nginx.

## Verification

Run:

```sh
sh scripts/check-no-java.sh
go test ./control-plane/...
cargo test --workspace
```

The check fails if Java, Maven, or Spring runtime artifacts are reintroduced.
