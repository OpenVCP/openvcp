# AJUSTE MAIS DO QUE NECESSÁRIO PARA O OPENBVCP-BACKUP DENTRO DA UI!
- ATUALMENTE TEMOS:
| Elemento            | Atual     | Minha recomendação      |
| ------------------- | --------- | ----------------------- |
| `Operations → Jobs` | Correto   | **Manter**              |
| Lista de Jobs       | Sim       | **Manter**              |
| Target              | Sim       | **Manter**              |
| Schedule            | Sim       | **Manter**              |
| Next run            | Sim       | **Manter**              |
| Retention           | Sim       | **Manter**              |
| Last run            | Sim       | **Manter**              |
| Enabled             | Toggle    | **Manter**              |
| Run now             | Botão     | **Manter**              |
| Disable             | Botão     | **Manter**              |
| **Create Job**      | ❌ Ausente | **Adicionar**           |
| **Edit Job**        | ❌ Ausente | **Adicionar**           |
| **Clone Job**       | ❌ Ausente | Recomendo adicionar     |
| **View runs**       | ❌ Ausente | Recomendo adicionar     |
| Delete              | ❌ Ausente | Adicionar no menu `...` |

-> DENTRO DE> ( Jobs ) TEMOS ALGUMAS COISAS MUITO BOAS JÁ, MAS NÃO TEMOS BOTÃO DE MANIPULAÇÃO DE BACKUPS TIPO: (VEEAM BACKUP & REPLICATION) DEVE TER!
- DENTRO DE ( OPERATIONS ) DEVE SER UM CENTRO DE ADMINISTRAÇÃO DE BACKUPS COMPLETO!
- NÃO PERDER O QUE JÁ SE TEM, MAS DEVE ADICIONAR FUNCIONALIDADES!
- PRECISO DE BOTÕES E FUNCÕES PARA:
├── Jobs
│    ├── Create ---> CRIAR NOVOS JOBS, COMPLETO COM NOME, SCHEDULER, QUAL LXC QUERO POR, REPOSITORIO! ETC!
│    ├── Edit ---> POSSIBILIDADE DE EDITAR
│    ├── Run Now -> JÁ EXISTE!
│    ├── Clone -> JÁ EXISTE EM OUTRA TELA!
│    └── Delete -> JÁ EXISTE!


--- TESTES
- todos os testes de backups devem ser feitos apenas com o LXC: teste-backup
