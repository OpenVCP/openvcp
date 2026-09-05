Especificação de Arquitetura e Organização da Interface (openvcp-ui)
Este documento serve como diretriz direta para a IA e desenvolvedores no repositório openvcp-ui, definindo as diretrizes de design minimalista, convenções de navegação e a hierarquia exata da infraestrutura e cargas de trabalho.
1. Diretrizes Gerais de Design e Interface
Estilo Minimalista: Manter telas limpas, com componentes compactos, tipografia clara e sem elementos visuais redundantes.
Identidade Única no Topo: O título/marca OpenVCP deve aparecer estritamente uma única vez no topo do painel superior (Header).
Controle de Navegação Lateral:
Remover qualquer botão redundante de collapse/expand do topo ou do corpo da página.
Manter o botão de alternância do menu (sidebar toggle / collapse) exclusivamente no rodapé do menu lateral.
Restrição de Testes Visuais: O agente de IA do OpenCode CLI não deve executar ferramentas automatizadas de captura de tela (browser screenshots / gravação em PNG/JPEG) no ambiente local para evitar erros de limite de imagens no modelo de linguagem.
2. Mapeamento da Hierarquia de Camadas no Frontend
Camada Principal
Subseção / Rota
Componentes e Responsabilidades
 
Dashboard
/overview
Visão geral da plataforma, atalhos rápidos e status de saúde do sistema.
O card de métricas Hosts deve possuir link direto para a tela /infrastructure/hosts.
Infrastructure
/infrastructure/hosts
Hosts / Compute Nodes: Mapeamento do hardware e hypervisors físicos ou standalone (ex: OPEN-01).
Exibe métricas de CPU, Memória, Status do daemon Incus e capacidade de hardware do servidor base.


/infrastructure/storage
Gerenciamento de Storage Pools do Host (ZFS, Ceph, LVM).


/infrastructure/networks
Redes físicas, bridges do host e interfaces associadas.
Workloads
/workloads/containers
Containers (LXC): Exibição detalhada de instâncias LXC/Incus rodando no ambiente.
Componentes do ecossistema mapeados aqui:
openvcp
openvcp-api
openvcp-appliance
openvcp-db
openvcp-docs
openvcp-manager
openvcp-observability
openvcp-terraform
openvcp-ui
openvdc
openvp


/workloads/vms
Gerenciamento de Máquinas Virtuais (KVM/Incus).
Resources
/resources/vdcs
Virtual Data Centers (VDCs), pools de recursos e limites lógicos (quotas por cliente/tenant).
Operations
/operations/tasks
Listagem separada de Tarefas Recentes (Recent Tasks), logs de execução, métricas e auditoria.
Administration
/administration/*
Configurações avançadas do sistema, gerenciamento de usuários, papéis (roles), chaves de API e integração com o OpenVCP Administrator.

3. Prompt para Prompting no OpenCode CLI
Utilize o seguinte prompt na linha de comando para direcionar a execução da IA sem acionar testes visuais ou estourar limiares de memória:
/new
Ajuste a estrutura do frontend openvcp-ui conforme as seguintes especificações técnicas:

1. ESTRUTURA E ROTAS:
   - Infrastructure -> Hosts (/infrastructure/hosts): Adicione a visualização para os Host Nodes do ambiente (exemplo: Host standalone 'OPEN-01').
   - Workloads -> Containers (/workloads/containers): Mapeie a exibição dos containers LXC listados pelo Incus (openvcp, openvcp-api, openvcp-db, openvcp-manager, openvcp-ui, etc.).
   - Overview (/overview): O card de métricas "Hosts" deve redirecionar para /infrastructure/hosts.
   - Operations (/operations/tasks): Crie telas dedicadas e limpas para Recent Tasks e estatísticas do sistema.

2. INTERFACE E NAVEGAÇÃO:
   - Mantenha um estilo minimalista e limpo em todos os componentes.
   - O título "OpenVCP" deve estar visível apenas uma vez no cabeçalho superior.
   - Manter o botão de collapse/expand da barra lateral EXCLUSIVAMENTE no rodapé do menu lateral.

3. REQUISITO DE EXECUÇÃO:
   - Não execute scripts de teste que gerem capturas de tela (PNG/JPEG) ou testes de browser visual.
   - Aplique as alterações diretamente na estrutura de arquivos do projeto web.
