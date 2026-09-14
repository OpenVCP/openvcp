# OBWS — Branding & Guia de Estilos do Frontend

**Domínio:** https://obws.fun
**Backend:** Go (`main.go` → porta 8080)
**Frontend:** PHP + JavaScript nativo (sem framework)
**Origem dos arquivos:** `/opt/bws-server/admin/`
**CSS vigente:** `style.v9.css`
**JS vigente:** `app.v9.js`

---

## 1. Identidade Visual

### 1.1 Marca / Naming
- **Nome do produto:** OBWS (estilizado em maiúsculas)
- **Título da página (login):** "OBWS - Login"
- **Título da página (painel):** "OBWS SERVER"
- **Slogan (login):** "Administração de Agentes Remotos"
- **Ícone da marca:** Font Awesome `fa-solid fa-server` (servidor)

### 1.2 Logotipos
| Arquivo        | Formato | Uso                                    |
|----------------|---------|----------------------------------------|
| `logo.webp`    | WebP   | Login (`64x64px`, `border-radius: 6px`)|
| `favicon.webp` | WebP   | Favicon do navegador (`<link rel="icon">`) |
| `icons.svg`    | SVG    | Sprite de ícones auxiliares            |

- **Header (painel):** logo exibido via ícone `fa-server` + texto "OBWS" — sem imagem, apenas tipografia e ícone.
- **Dropdown do usuário:** ícone `fa-regular fa-circle-user` + nome do usuário logado.

### 1.3 Tipografia

| Finalidade               | Família de fontes                                                                                       |
|--------------------------|---------------------------------------------------------------------------------------------------------|
| **Corpo / UI geral**     | `'Inter'` (principal, via Google Fonts), fallback: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` |
| **Código / monoespaço**  | `'SF Mono'` → `Monaco` → `'Cascadia Code'` → `'Courier New'` → `monospace`                              |
| **Código inline (`<code>`)** | `'SF Mono', Monaco, 'Cascadia Code', 'Courier New', monospace`                                       |

- **Tamanho base:** `14px` no `<body>`
- **Título de página:** `1.35em`, peso `600`, cor `#eaedf0`
- **Título de seção:** `1em`, peso `600`
- **Rótulos de grupos de sidebar:** `0.68em`, `UPPERCASE`, `letter-spacing: 0.8px`
- **Anti-aliasing:** `-webkit-font-smoothing: antialiased`

---

## 2. Paleta de Cores

Tema **escuro** (dark theme) em tons de **azul-petróleo profundo**.

### 2.1 Cores Primárias (Marca)

| Nome          | Hex       | Uso                                                        |
|---------------|-----------|------------------------------------------------------------|
| **Acento / Destaque** | `#4aaed9` | Links, botões primários, foco de inputs, ícones de destaque, estatísticas, elementos interativos |
| **Acento Hover**      | `#7bc8f0` | Links/back em hover                                        |
| **Acento ativo (btn)**| `#3d9bc4` | Botão primário em hover                                    |
| **Texto claro**       | `#eaedf0` | Títulos, textos principais, nomes                          |
| **Texto secundário**  | `#acbac3` | Corpo de texto, placeholders, descrições                   |
| **Texto terciário/mudo** | `#495865` | Rótulos, metadados, headers de grupos, vazios              |

### 2.2 Fundos

| Nome               | Hex       | Uso                                                 |
|--------------------|-----------|-----------------------------------------------------|
| **Fundo base**     | `#1b2a32` | `<body>`, sidebar, inputs                          |
| **Fundo elevado**  | `#17242b` | Cards, painéis, boxes (login, broadcast, profile), código |
| **Fundo hover/ativo** | `#28404d` | Hover em links/sidebar/linhas, avatar             |
| **Borda**          | `#21333b` | Bordas de cards, separadores, tr-hover             |
| **Fundo mais profundo** | `#0f1922` / `#0a1219` | Variações de fundo escuro            |
| **Cabeçalho (header)** | `#00364d` | Barra superior |                                            |
| **Scrollbar track** | `#1b2a32` |                                                      |

### 2.3 Cores Semânticas de Status

| Estado   | Fundo      | Borda    | Texto/Ícone | Uso                                   |
|----------|------------|----------|-------------|---------------------------------------|
| **OK / Success** | `#1a3a00` | `#1d5100` | `#4cd400` | badges, botão success, dot ao vivo, itens concluídos |
| **Erro**  | `#3d1214` | `#c21d00` | `#EA400D` | badges, botão danger, itens falhos   |
| **Warning / Pending** | `#3d2e00` | `#e8b339` | `#e8b339` | badges, itens pendentes |
| **Info / Sent** | `#00355c` | `#4aaed9` | `#4aaed9` | badges, itens enviados |

**Variações de hover de botões:**
- Danger: `#c21d00` → `#a32100`
- Success: `#1d5100` → `#2a7500`
- Warning: `#a64700` → `#c25400`

### 2.4 Outras Cores Usuais

| Hex       | Uso                                                       |
|-----------|-----------------------------------------------------------|
| `#ffffff` | Texto em botões coloridos e toasts                        |
| `#c4d4e0` | Texto de tabelas / variação de texto claro                |
| `#8ea9b8` | Metadados / texto secundário em tabelas                   |
| `#6a8a9a` | Metadados de agente                                       |
| `#b0c4d0` | Variação de texto                                         |
| `rgba(74,174,217,.15)` | Glow de foco em inputs (`box-shadow`)         |
| `rgba(29,81,0,.3)`     | Sombra do toast de sucesso                    |
| `rgba(194,29,0,.3)`    | Sombra do toast de erro                       |
| `#fafafa` | Divisor do header (opacity `.15`)                         |

---

## 3. Componentes & Estilos

### 3.1 Header (Barra superior)
- Altura: `48px`; fundo `#00364d`; padding `0 16px`
- Marca: ícone `fa-server` + título "OBWS" (600, `0.95em`, `letter-spacing 0.3px`)
- Dropdown do usuário: ícone `fa-circle-user` + nome + seta `fa-chevron-down`
- Divisor vertical: `1px`, `#fafafa`, `opacity: .15`, `height: 24px`
- Menu dropdown: itens Perfil, Preferências, Alterar Senha, Sobre, Sair

### 3.2 Sidebar
- Largura: `192px` (colapsada: `48px`, com transição `.2s`)
- Fundo `#1b2a32`; borda direita `#21333b`
- Link ativo/hover: fundo `#28404d`, texto `#eaedf0`
- Grupos: **Network** (Hosts, Analyze Network Flow, Radar), **Applications** (Services, Containers, Processes), **Monitoring** (Metrics, Alerts, Logs, Traces, Dashboards), **SIEM/SOAR/SDR** (Comandos, Broadcast)
- Rodapé: toggle recolher/expandir + Sair

### 3.3 Botões (`.btn`)
- Borda `1px #21333b`, raio `3px`, fundo transparente, texto `#acbac3` → hover `#28404d`
- Variantes: `btn-primary` (azul), `btn-danger`, `btn-success`, `btn-warning`
- Tamanhos: `btn-xs`, `btn-sm`, `btn-full`
- Desabilitado: `opacity .4`, cursor `not-allowed`

### 3.4 Tabelas
- Envoltório `.tbl-wrap` (scroll horizontal); célula de ID em `monospace` azul `#4aaed9`
- Cabeçalho/dados secundários: `#495865`
- Hover em linhas de host/proc/svc/ctr: fundo `#1e303a`

### 3.5 Badges
- `badge-pending` (âmbar), `badge-sent` (azul), `badge-success` (verde), `badge-error` (vermelho)
- Estilo: fundo escuro + borda + texto na cor da categoria

### 3.6 Badge "Ao Vivo" (Live)
- Texto verde `#4cd400` + ponto pulsante (`width/height: 8px`, bordo `50%`)
- Animação `pulse-dot`: `opacity 1 → .3`, duração `2s`, infinita

### 3.7 Toasts
- Fixos: `bottom: 24px; right: 24px`, empilhadas verticalmente
- `toast-ok` verde `#1d5100`; `toast-err` vermelho `#c21d00`; texto branco
- Transição: `transform translateY(20px) → 0` + `opacity`, `.25s ease`

### 3.8 Modal (Confirmação)
- Overlay fixo semi-escuro; caixa com cabeçalho "Confirmar", corpo e rodapé com Cancelar/Confirmar
- Título `#eaedf0`, corpo `#acbac3` (`0.85em`)

### 3.9 Página de Login
- Fundo `#1b2a32` centralizado; box `#17242b` + borda `#21333b`, raio `3px`, padding `40px 36px`, max-width `400px`
- Logo `logo.webp` `64x64px` arredondado
- Título "OBWS" + ícone `fa-server` azul; subtítulo "Administração de Agentes Remotos"
- Campos com fundo `#1b2a32`, foco com borda `#4aaed9` e glow `rgba(74,174,217,.15)`

### 3.10 Cards & Painéis
- `.card-grid`: grid responsivo `minmax(200px, 1fr)`, gap `12px`
- `.c-info`: card com rótulo UPPERCASE (`0.68em`, `letter-spacing .6px`) + valor em destaque
- `.section-title`: com borda inferior `#21333b`
- `.cmd-panel` / `.broadcast-form` / `.pw-form` / `.about-card`: boxes `#17242b` + borda `#21333b`

### 3.11 Perfil / Sobre
- Avatar circular (`80px`) fundo `#28404d`, ícone azul `#4aaed9`
- Página Sobre: logo (ícone `fa-server`, `3em`, azul), versão, descrição, estatísticas (número azul `1.8em` + rótulo UPPERCASE)

### 3.12 Scrollbar (WebKit)
- Largura `8px`; track `#1b2a32`; thumb `#495865` com raio `4px`

### 3.13 Ícones
- **Font Awesome 6.5.1** (CDN: `cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css`)
- **Chart.js 4.4.0** (CDN: `cdn.jsdelivr.net/npm/chart.js@4.4.0`)
- Ícones usados: `server`, `circle-user`, `chevron-down`, `chevron-left/right`, `right-from-bracket`, `chart-line`, `satellite-dish`, `gear`, `cubes`, `microchip`, `bell`, `list`, `code-branch`, `columns`, `terminal`, `bullhorn`, `sliders`, `key`, `circle-info`, `triangle-exclamation`, `circle-exclamation`

---

## 4. Aparência Geral / Diretrizes

- **Tema:** Dark, monocromático azul-petróleo com acento azul-água (`#4aaed9`)
- **Estética:** "terminal/ops" — painel administrativo de C2/agentes remotos, denso e funcional
- **Raio de borda padrão:** `3px` (cards, botões, inputs, badges)
- **Sombreados:** suaves, apenas em toasts e foco de inputs
- **Transições:** curtas (`.1s`–`.25s`) para hover/abertura; chevrons giram `180deg`
- **Comportamento de cache:** CSS/JS versionados (`app.v9.js`, `style.v9.css`) com anti-cache via `Cache-Control: no-cache` + `expires epoch`

---

## 5. Evolução de Versões (Frontend)

| Versão | CSS                     | JS                      | Observação              |
|--------|-------------------------|-------------------------|-------------------------|
| v1     | `style.css`             | `app.js`                | Base                    |
| v2     | `style.v2.css`          | `app.v2.js`             | —                       |
| v3     | `style.v3.css`          | `app.v3.js`             | —                       |
| v4     | `style.v4.css`          | `app.v4.js`             | —                       |
| v5     | `style.v5.css`          | `app.v5.js`             | —                       |
| v6     | `style.v6.css`          | `app.v6.js`             | —                       |
| v7     | `style.v7.css`          | `app.v7.js`             | —                       |
| v8     | `style.v8.css`          | `app.v8.js`             | —                       |
| **v9 (atual)** | `style.v9.css`  | `app.v9.js`             | Referenciado pelo `index.php` |

---

*Documento gerado a partir do estado atual do frontend de https://obws.fun (arquivos `admin/` em produção).*
