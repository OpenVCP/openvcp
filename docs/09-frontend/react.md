# React Frontend Architecture

## Project Structure
```
frontend/openvcp-ui/
├── package.json
├── pnpm-lock.yaml
├── vite.config.ts
├── tsconfig.json
├── .eslintrc.cjs
├── .prettierrc
├── index.html
├── public/
│   ├── favicon.svg
│   └── manifest.json
├── src/
│   ├── main.tsx                    # Entry point
│   ├── App.tsx                     # Root component, routing
│   ├── vite-env.d.ts
│   ├── theme/                      # Design tokens (see branding.md)
│   │   ├── colors.ts
│   │   ├── typography.ts
│   │   ├── spacing.ts
│   │   ├── shadows.ts
│   │   ├── radius.ts
│   │   └── tokens.ts
│   ├── components/                 # Reusable UI components
│   │   ├── Button/
│   │   ├── Table/
│   │   ├── Card/
│   │   ├── Status/
│   │   ├── Modal/
│   │   ├── Form/
│   │   ├── Navigation/
│   │   ├── Sidebar/
│   │   ├── Header/
│   │   └── Charts/
│   ├── layouts/
│   │   ├── AppLayout/              # Main layout with sidebar
│   │   └── AuthLayout/             # Login, error pages
│   ├── pages/                      # Page components (routes)
│   │   ├── Dashboard/
│   │   ├── Datacenters/
│   │   ├── Clusters/
│   │   ├── Hosts/
│   │   ├── VirtualMachines/
│   │   ├── Containers/
│   │   ├── Storage/
│   │   ├── Networks/
│   │   ├── Tasks/
│   │   ├── Events/
│   │   └── Administration/
│   ├── hooks/                      # Custom React hooks
│   │   ├── useQuery.ts             # TanStack Query wrappers
│   │   ├── useWebSocket.ts         # WebSocket connection
│   │   └── useAuth.ts              # Auth state
│   ├── services/                   # API clients
│   │   ├── api.ts                  # Axios instance, interceptors
│   │   ├── auth.ts                 # Auth API
│   │   ├── instances.ts            # Instances API
│   │   ├── hosts.ts                # Hosts API
│   │   ├── networks.ts             # Networks API
│   │   ├── storage.ts              # Storage API
│   │   └── tasks.ts                # Tasks API
│   ├── store/                      # Zustand stores
│   │   ├── authStore.ts
│   │   ├── uiStore.ts              # Sidebar, theme, notifications
│   │   └── tenantStore.ts          # Current tenant/project
│   ├── types/                      # TypeScript types (from OpenAPI)
│   │   ├── api.ts
│   │   ├── models.ts
│   │   └── enums.ts
│   └── utils/                      # Helpers
│       ├── format.ts               # Date, bytes, duration formatting
│       ├── validation.ts           # Form validation schemas (Zod)
│       └── constants.ts
├── tests/                          # Unit/integration tests
│   ├── components/
│   ├── pages/
│   └── setup.ts
└── e2e/                            # Playwright E2E tests
    ├── fixtures/
    └── specs/
```

## Technology Stack
- **Framework**: React 18+ (functional components, hooks)
- **Language**: TypeScript 5+ (strict mode)
- **Build**: Vite 5+
- **State**: TanStack Query (server state), Zustand (client state)
- **Routing**: React Router 6+
- **UI Library**: Ant Design 5+ (customized with design tokens)
- **Icons**: Lucide React
- **Forms**: React Hook Form + Zod validation
- **Charts**: Recharts / Ant Design Charts
- **WebSocket**: Native WebSocket + reconnection logic
- **Testing**: Vitest (unit), React Testing Library, Playwright (E2E)
- **Linting**: ESLint (typescript-eslint, react-hooks), Prettier
- **Type Generation**: openapi-typescript-codegen from Manager's OpenAPI spec

## Design System

See `docs/09-frontend/design-system.md` and `docs/branding.md` for complete specification.

### Key Principles
- **Density**: Compact tables, 14px base font, minimal whitespace
- **Dark Sidebar**: `#263238` background, persistent, collapsible
- **Status Colors**: Semantic (success/warning/error/info) + text labels
- **Typography**: Inter / JetBrains Mono for technical IDs
- **Border Radius**: 4px default (restrained)
- **Dark Mode**: Required, not inverted

## API Integration

### TanStack Query Setup
```typescript
// src/services/api.ts
import axios from 'axios';
import { getToken, refreshToken } from '../store/authStore';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      await refreshToken();
      return api.request(error.config);
    }
    return Promise.reject(error);
  }
);
```

### Query Keys
```typescript
// src/hooks/useQuery.ts
export const queryKeys = {
  tenants: ['tenants'] as const,
  tenant: (id: string) => ['tenants', id] as const,
  projects: (tenantId: string) => ['tenants', tenantId, 'projects'] as const,
  clusters: (tenantId: string) => ['tenants', tenantId, 'clusters'] as const,
  hosts: (clusterId: string) => ['clusters', clusterId, 'hosts'] as const,
  instances: (projectId: string, filters?: InstanceFilters) => 
    ['projects', projectId, 'instances', filters] as const,
  instance: (id: string) => ['instances', id] as const,
  instanceConsole: (id: string) => ['instances', id, 'console'] as const,
  tasks: (projectId?: string) => ['tasks', projectId] as const,
  task: (id: string) => ['tasks', id] as const,
  events: (filters?: EventFilters) => ['events', filters] as const,
  alarms: (projectId?: string) => ['alarms', projectId] as const,
};
```

### Mutations
```typescript
// Example: Create VM
export const useCreateVm = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateVmRequest) => api.post('/instances', data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.instances(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks() });
    }
  });
};
```

## WebSocket Integration

```typescript
// src/hooks/useWebSocket.ts
export const useWebSocket = (channels: string[]) => {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [messages, setMessages] = useState<WsMessage[]>([]);
  
  useEffect(() => {
    const token = getToken();
    const url = `${import.meta.env.VITE_WS_URL}/api/v1/ws?token=${token}`;
    const socket = new WebSocket(url);
    
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'subscribe', channels }));
    };
    
    socket.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      setMessages(prev => [...prev.slice(-100), msg]);
    };
    
    setWs(socket);
    return () => socket.close();
  }, [channels]);
  
  return { messages, send: ws?.send.bind(ws) };
};
```

## Routing Structure
```
/                          → Dashboard
/infrastructure
  /datacenters             → Datacenter list
  /datacenters/:id         → Datacenter detail
  /clusters                → Cluster list
  /clusters/:id            → Cluster detail
  /hosts                   → Host list (filtered by cluster)
  /hosts/:id               → Host detail
/workloads
  /virtual-machines        → VM list
  /virtual-machines/:id    → VM detail (overview, performance, console, snapshots)
  /containers              → Container list
  /containers/:id          → Container detail
  /images                  → Image list
  /templates               → Template list
/resources
  /storage                 → Storage pools, volumes
  /networks                → Networks, IP pools, security groups
/operations
  /tasks                   → Task list with filters
  /tasks/:id               → Task detail (progress, logs)
  /events                  → Event log
  /alarms                  → Active alarms
/administration
  /users                   → User management
  /roles                   → Role management
  /authentication          → OIDC/LDAP config
  /settings                → Global settings
  /audit                   → Audit log
/login                     → AuthLayout
/404                       → AuthLayout
/500                       → AuthLayout
```

## Build & Test

```bash
# Install dependencies
pnpm install

# Dev server
pnpm dev

# Type check
pnpm typecheck

# Lint
pnpm lint

# Unit tests
pnpm test

# E2E tests (requires running backend)
pnpm e2e

# Production build
pnpm build

# Preview build
pnpm preview
```

## Docker
```dockerfile
# Multi-stage build
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## Environment Variables
| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Manager REST API base URL | `/api/v1` |
| `VITE_WS_URL` | Manager WebSocket URL | `wss://<host>` |
| `VITE_APP_TITLE` | Browser tab title | `OpenVCP` |
| `VITE_ENABLE_MOCK` | Enable mock API (dev only) | `false` |