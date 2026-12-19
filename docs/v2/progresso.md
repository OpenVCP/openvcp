# Checkpoint de 19/12/2026

- Fase 0 registrada em [auditoria.md](auditoria.md) e [inventario.md](inventario.md). Alterações desta etapa restritas a esses dois arquivos e progresso.md.
- Verificações de leitura do Git, PVE, imagens e identificação offline dos três sistemas. Conferência de controllers, pares REST únicos e sequência Flyway contra os fontes. Sem build, testes de aplicação, alteração de infraestrutura ou validação do banco.
- Pendências de evidência incluem a conversa externa, conteúdo e backups dos discos, divergência RAW, memória disponível, SSH e KVM nos guests. Rocky 10.2 nas três VMs. Nenhuma autorização de instalação presumida.
- Próxima tarefa de código em Alpine x86_64 com musl e OpenRC — testes de contrato de POST /api/v1/auth/login e GET /api/v1/hosts consumido pelo React, com casos de negação e verificação de ausência de segredos. Cobrir a console com testes de acesso antes da abertura de sessão Incus. Resolver a sobreposição de GET /api/v1/metrics e /latest entre Java e Gin antes do corte.
- Decisões operacionais pendentes — versão Alpine e mídia verificada, destino e teste dos backups, janela com capacidade, estratégia de preservação e autorização por VM. Manter os discos atuais até aprovação. ISO própria depois da prova do motor nativo.
