# OpenVCP Non-Goals

## Explicitly Out of Scope

### Application Orchestration
- **Kubernetes management** — OpenVCP manages the infrastructure Kubernetes runs on, not Kubernetes itself. Integrate with Cluster API, Rancher, OpenShift.
- **Service mesh** — Istio, Linkerd, Consul are application-layer concerns.
- **Serverless/FaaS** — Knative, OpenFaaS run on top of infrastructure we provide.

### CI/CD Pipelines
- We do not build a CI/CD system. Integrate with GitHub Actions, GitLab CI, Jenkins, Tekton.
- We provide webhooks and API for pipeline integration.

### Configuration Management
- We do not replace Ansible, Chef, Puppet, SaltStack.
- OpenVCP Agent can be bootstrapped by config management tools.

### Cloud Provider Management
- We do not manage AWS, Azure, GCP resources directly.
- We manage on-premises/edge infrastructure. Cloud integration via Terraform provider.

### Monitoring/Logging Replacement
- We integrate with Prometheus, Loki, Tempo, Grafana — we don't rebuild them.
- We provide dashboards, alerts, and data pipelines.

### Backup Application Data
- We snapshot VMs/containers and volumes.
- Application-consistent backups require application-level agents (not our scope).

### Network Security Appliance
- We configure OVN, security groups, IPAM.
- We are not a firewall/WAF/IPS vendor. Integrate with dedicated solutions.

### Desktop Virtualization (VDI)
- We manage the infrastructure. VDI brokers (Horizon, etc.) run on top.

## Rationale

Focus is critical. By explicitly defining what we **don't** do, we:
- Avoid scope creep
- Enable better integrations
- Deliver core value faster
- Reduce maintenance burden

Each non-goal has a clear integration path documented in the architecture.