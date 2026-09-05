# OpenVCP UI — Padrão Implementado

> Documento vivo que descreve o padrão **atual** do frontend `openvcp-ui` conforme
> implementado. Complementa `docs/09-frontend/react.md` (que é um plano/projeção)
> e `branding.md` (guia de cores/estilo).

## 1. Visão Geral

- **Componente LXC:** `openvcp-ui` (`10.124.0.14`)
- **Stack:** React 18 + TypeScript + Vite 5 + TanStack Query + Zustand + Ant Design 5
- **Servido por:** nginx dentro do LXC em `8443` (TLS), publicada 1:1 no host
  (`https://10.105.0.205` em `443` e `8443`)
- **Backend:** proxy para o Manager (`10.124.0.15:8080`) via `/api/v1/**`
- **Estilo:** dark minimalista, tokens de `branding.md` (fundo `#1b2a32`, acento `#4aaed9`)

## 2. Estrutura de Diretórios

```
frontend/openvcp-ui/
├── index.html
├── vite.config.ts            # porta 8443, proxy /api e /actuator
├── tailwind.config.js
├── src/
│   ├── main.tsx              # ConfigProvider com tema dark (hex de branding.md)
│   ├── App.tsx               # Rotas (todas as páginas)
│   ├── layouts/
│   │   ├── AppLayout.tsx     # Sidebar + Header + Footer (layout principal)
│   │   └── AuthLayout.tsx
│   ├── components/
│   │   ├── PageHeader.tsx    # Título + subtítulo + ações
│   │   ├── EmptyState.tsx    # Estado vazio / NOT_IMPLEMENTED
│   │   ├── DataTablePage.tsx # Página de listagem reutilizável
│   │   └── ErrorBoundary.tsx
│   ├── pages/
│   │   ├── dashboard/Overview.tsx
│   │   ├── Hosts.tsx  Storage.tsx  Networks.tsx
│   │   ├── Containers.tsx  VirtualMachines.tsx
│   │   ├── Vdcs.tsx
│   │   ├── Tasks.tsx
│   │   ├── Users.tsx  Roles.tsx  ApiKeys.tsx  Settings.tsx  Integrations.tsx  About.tsx
│   │   └── Login.tsx  Login.css
│   ├── services/api.ts       # Axios baseURL '/api/v1'
│   ├── store/
│   │   ├── authStore.ts
│   │   └── uiStore.ts        # collapsed, theme, notificações
│   ├── theme/index.css       # CSS variables --ovcp-* (1:1 de branding.md)
│   └── components/...
```

## 3. Rotas (hierarquia exata)

Per `componentes.md`:

| Camada | Rota | Página |
|--------|------|--------|
| Dashboard | `/overview` | `dashboard/Overview` |
| Infrastructure | `/infrastructure/hosts` | `Hosts` |
| Infrastructure | `/infrastructure/storage` | `Storage` |
| Infrastructure | `/infrastructure/networks` | `Networks` |
| Workloads | `/workloads/containers` | `Containers` |
| Workloads | `/workloads/vms` | `VirtualMachines` |
| Resources | `/resources/vdcs` | `Vdcs` |
| Operations | `/operations/tasks` | `Tasks` |
| Administration | `/administration/users` | `Users` |
| Administration | `/administration/roles` | `Roles` |
| Administration | `/administration/api-keys` | `ApiKeys` |
| Administration | `/administration/settings` | `Settings` |
| Administration | `/administration/integrations` | `Integrations` |
| Administration | `/administration/about` | `About` |

## 4. Layout (`AppLayout.tsx`)

- **Header:** marca **OpenVCP** exatamente **uma vez** (à esquerda), indicador de
  status do Manager (Online / Degraded / Offline), divisor, e dropdown do usuário.
- **Sidebar:** menu de grupos (Overview, Infrastructure, Workloads, Resources,
  Operations, Administration). **Sem** marca no topo. O botão de
  **collapse/expand existe apenas no rodapé**, junto com o Logout.
- **Footer:** barra inferior com `OpenVCP Administrator` e versão.
- **Status do Manager:** não usa apenas `health.status === 'UP'` (o agregado cai
  para `DOWN` se qualquer componente, ex. LDAP, falha). Usa liveness/readiness/ping
  para determinar "Online" e mostra "Degraded" quando o agregado é `DOWN` mas o
  núcleo está vivo.

## 5. Componentes Reutilizáveis

- `PageHeader` — cabeçalho de página (título, subtítulo, ações).
- `EmptyState` — estado vazio / mensagem de endpoint não implementado.
- `DataTablePage<T>` — consome um endpoint da API do Manager e renderiza uma
  `Card` + `Table`. Lida com `response.data.data ?? response.data`, loading e
  estado vazio. É a base das telas de listagem.
- `ErrorBoundary` — captura erros de renderização.

### Assinatura de `DataTablePage`
```tsx
<DataTablePage<Foo>
  title="Foo"
  subtitle="..."
  endpoint="/foo"
  queryKey="foo"
  columns={columns}
  rowKey="id"
  actions={<Button>...</Button>}
  refetchInterval={15000}
/>
```

## 6. Integração com a API

- `api.ts` cria um axios com `baseURL = import.meta.env.VITE_API_URL || '/api/v1'`.
- No build de produção `VITE_API_URL` não é definido, logo usa `/api/v1`.
- O nginx do LXC encaminha `/api/v1/**` e `/actuator/health` para o Manager.
- Endpoints usados: `/instances`, `/hosts`, `/storage-pools`, `/networks`,
  `/tasks`, `/vdcs`, `/users`, `/roles`, `/api-keys`, `/integrations`,
  `/dashboard/stats`.

## 7. Estilo (branding 1:1)

- Tokens CSS em `src/theme/index.css` e `tailwind.config.js` vêm exatamente de
  `branding.md` (não aproximar).
- Fundo base `#1b2a32`, card `#17242b`, borda `#21333b`, acento `#4aaed9`,
  texto `#eaedf0`, secundário `#acbac3`, terciário `#495865`.
- Tema dark no `main.tsx` via `ConfigProvider` + `theme.darkAlgorithm`.
- Raio de borda `3px`, fonte `Inter` (corpo) e `JetBrains Mono` (código/IDs).

## 8. Build & Deploy

```bash
cd frontend/openvcp-ui
pnpm install
pnpm build        # gera dist/
```

Deploy para o LXC (nginx serve `/usr/share/nginx/openvcp-ui`):

```bash
incus exec openvcp-ui -- rm -rf /usr/share/nginx/openvcp-ui/assets /usr/share/nginx/openvcp-ui/index.html
incus file push dist/index.html openvcp-ui/usr/share/nginx/openvcp-ui/index.html
incus file push -r dist/assets openvcp-ui/usr/share/nginx/openvcp-ui/assets
incus exec openvcp-ui -- nginx -s reload
```

Configuração do nginx (LXC `openvcp-ui`):
- `root /usr/share/nginx/openvcp-ui;`
- `location = /index.html` → `Cache-Control: no-cache, no-store, must-revalidate`
- `location /assets/` → `Cache-Control: public, max-age=31536000, immutable`
- `location /` → `try_files $uri $uri/ /index.html` + `Cache-Control: no-cache`
- `location /api/v1/` → proxy para `10.124.0.15:8080`
- `location /actuator/health` → proxy para `10.124.0.15:8080`

## 9. Verificação

```bash
npx tsc --noEmit      # typecheck
npm run build         # build
```

## 10. Dados de Containers (source of truth = Manager)

Os LXC do host **não** são consultados diretamente pelo frontend (a API do Incus
é apenas unix-socket no host). O frontend consome **exclusivamente** a API do
Manager (`/api/v1/instances`, `/api/v1/hosts`, etc.). O Manager deve expor os
dados de todos os LXC; enquanto os endpoints não estiverem implementados, as
telas mostram um estado vazio `NOT_IMPLEMENTED`.
