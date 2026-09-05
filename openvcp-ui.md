OPENVCP-UI
────────────────────────────────────────────

Componente:
  openvcp-ui

Tipo:
  LXC

IP interno:
  10.21.27.10

Porta:
  3000

Função:
  Frontend Web do OpenVCP
  React + TypeScript

Exposição:
  NÃO possui IP diretamente na rede de gerenciamento.

Endpoint da Appliance:
  Host Rocky Linux
  10.105.0.205:443

Fluxo:
  Usuário
    │
    ▼
  https://10.105.0.205
    │
    ▼
  Reverse Proxy no Host
    │
    ▼
  10.21.27.10:3000
    │
    ▼
  openvcp-ui

Regra:
  IP do Host 1:1 com o endpoint do OpenVCP UI.
  O IP do LXC permanece interno ao Incus.
