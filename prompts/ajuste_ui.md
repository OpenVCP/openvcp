# O QUE ESTÁ PROIBIDO TER NO FRONTEND VISUALMENTE!
- COMO NOMES OU DESCRIÇÕES!
--------------------------------
- /observability/overview -> REMOVER: Live telemetry from the OpenVCP agent stored in VictoriaMetrics — Grafana-style panels.
- USAR APENAS: Observability Overview

# TODOS OS GRAFICOS DO TEMPORAIS COMO: CPU usage (cores), Memory usage (GiB) etc, devem ser por (%) consumo por porcentagem!
--------------------------------
- /observability/metrics -> REMOVER: PromQL query explorer backed by real VictoriaMetrics data.

--------------------------------
- /observability/alerts -> - REMOVER: Alerting rules and fired alerts from the observability stack.
- MAS TODA A CAMADA DE ALERTAS DEVE SER DESENVOLVIDA! ATUALMENTE ESTÁ COMO: No alerts
No alerting rules have been defined or fired. Alerts returned by openvcp-observability will appear here.
--------------------------------
- /observability/health -> REMOVER: Live health status of the observable stack components.
- MELHORAR CONSIDERAVELMENTE A TELA DE (health)
--------------------------------
# DESENVOLVER COMPLETAMENTE A PARTE DE: PROTECTION
- DEVE ESTAR COMPLETAMENTE DESENVOLVIDA E FUNCIONAL NO FRONTEND:
- LEIA: disaster_recovery/backup_dr.md
- LEIA: disaster_recovery/backup_ui.md
- E DESENVOLVA COMPLETAMENTE!
--------------------------------
# DESENVOLVA COMPLETAMENTE A PARTE DE: DATACENTERS
- DENTRO DE Infraestructure/ -> TEMOS DATACENTERS -> mas nada está desenvolvido! nem no backend nem no frontend!
--------------------------------
# DESENVOLVER COMPLETAMENTE A PARTE DE: RESOURCES
- TANTO BACKEND COMO FRONTEND!
- TODAS AS CAMADAS DO FRONTEND:
Resources
Virtual Data Centers
Resource Pools
Quotas
Compute
Memory
IP Addresses
- DEVEM ESTAR DESENVOLVIDAS E FUNCIONAIS!
--------------------------------
# OPERATIONS: DEVE SER DESENVOLVIDA AS SEGUINTES CAMADAS!
Operations
Tasks -> JÁ FUNCIONA! NÃO MEXER!
Jobs -> DESENVOLVER
Migrations -> DESENVOLVER!
Recovery -> DESENVOLVER!
--------------------------------
# CRIAR MAIS UMA CADADA NO FRONTEND, CHAMADA: Kubernetes!
- integração nativa para criar cluster Kubernetes!
- usando o K3S - que será chamado: openvcp-kube
- no frontend será assim:
├── Kubernetes
│   ├── Clusters
│   ├── Nodes
│   ├── Node Pools
│   ├── Namespaces
│   ├── Workloads
│   ├── Services
│   ├── Ingress
│   └── Storage

- ficará abaixo de Workloads/ e Acima de Resources/
- completamente desenvolvido!
--------------------------------

