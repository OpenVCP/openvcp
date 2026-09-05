Somente openvcp-ui será publicado no IP do host na porta 8443.
Todos os demais componentes ficam acessíveis somente pela rede interna 10.124.0.0/24.
---------------------
# Mapa oficial de portas
- DEFINIR COMO REGRA IMULTÁVEL EXATAMENTE ESSAS PORTAS! 
- PROIBIDO MUDAR AS PORTAS! 
| Componente            | LXC | IP             |    Porta | Protocolo       | Exposição     |
| --------------------- | --: | -------------- | -------: | --------------- | ------------- |
| **openvcp-ui**        | 105 | `10.124.0.14`  | **8443** | HTTPS           | **PUBLICADA** |
| openvcp-api           | 106 | `10.124.0.16`  |     8080 | HTTP/REST       | Interna       |
| openvcp-manager       | 104 | `10.124.0.13`  |     8081 | HTTP/API        | Interna       |
| openvcp               | 101 | `10.124.0.10`  |     8082 | HTTP/API        | Interna       |
| openvdc               | 102 | `10.124.0.11`  |     8083 | HTTP/API        | Interna       |
| openvp                | 103 | `10.124.0.12`  |     8084 | HTTP/API        | Interna       |
| openvcp-db            | 107 | `10.124.0.16`* |     5432 | PostgreSQL      | Interna       |
| openvcp-terraform     | 108 | `10.124.0.17`  |        — | —               | Interna       |
| openvcp-appliance     | 109 | `10.124.0.18`  |     8086 | HTTP/API        | Interna       |
| openvcp-observability | 110 | `10.124.0.19`  |     3000 | HTTP/Grafana    | Interna       |
|                       |     |                |     9090 | HTTP/Prometheus | Interna       |
| openvcp-docs          | 111 | `10.124.0.20`  |     8088 | HTTP            | Interna       |
---------------------
⚠️ Um detalhe MUITO importante

Se o IP do host 10.105.0.205:8443 será usado exclusivamente para chegar ao openvcp-ui, o próprio host não pode ocupar a porta 8443.
Isso é especialmente importante porque você mostrou anteriormente:

*:8443  java

Ou seja, atualmente existe um processo Java escutando na 8443 do host.

Para a arquitetura final:

10.105.0.205:8443
        │
        ▼
10.124.0.14:8443
não pode existir outro serviço do host fazendo:

0.0.0.0:8443

Também precisamos tomar cuidado com o Incus API, que normalmente pode usar 8443 quando habilitado para acesso remoto. Eu deixaria o Incus administrativo restrito ao host/rede de gerenciamento e não utilizaria a 8443 do host para ele.

Sobre o Terraform

Eu faria uma exceção: openvcp-terraform não precisa necessariamente escutar uma porta TCP.

Um Terraform Provider normalmente funciona como processo/plugin:

Terraform
   │
   └── OpenVCP Terraform Provider
                │
                └── HTTPS → openvcp-api:8080

Portanto, o LXC pode existir para hospedar o provider, registry, build/runtime etc., mas não devemos inventar uma porta só para dizer que cada LXC possui uma.
