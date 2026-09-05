# FRONTEND
--------------------------------
# ACEITAVEL!
- CONSEGUIMOS CHEGAR A UM NÍVEL ACEITAVEL! CONTINUE ASSIM! NAO PERDENDO DE FORMA ALGUMA O BRANDING!
- VERSIONAR TODAS AS MELHORIAS! BEM COMO CRIAR UM .tar.gz de cada LXC! 
- documentar completamente o padrão!
--------------------------------
# LOCAL
- CONTAINER LXC: openvcp-ui
- NO FRONTEND EM TODAS AS PARTES QUE CONTEM A DESCRI~ÇÃO: "OpenVCP — Open Virtual Compute Platform" DEVE SER COMPLETAMENTE REMOVIDO A DESCRIÇÃO: "OpenVCP — Open Virtual Compute Platform"
---------------------------------
# AJUSTE
- NO FRONTEND: -> Offline | "Manager Offline", analise o motivo e continue melhorando!
---------------------------------
# HOST OPENVCP
- todos os containers LXC do HOST devem estar disponíveis no FRONTEND para visualizar!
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

----
# ANALISAR:
- https://10.105.0.205/infrastructure/networks
-> Not available
The /networks endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.
- https://10.105.0.205/infrastructure/hosts
-> Not available
The /hosts endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.
- https://10.105.0.205/workloads/containers
-> Not available
The /instances?type=container endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.
- https://10.105.0.205/workloads/vms
-> Not available
The /instances?type=virtual-machine endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.
- quero poder visualizar, e manipular os nodes (lxcs do openvcp pelo UI)
