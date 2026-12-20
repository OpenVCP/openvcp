# OpenVCP Mineral Iris

A fonte dos 13 valores oficiais é o bloco inicial de [index.css](frontend/openvcp-ui/src/theme/index.css). O tema Ant Design lê as propriedades do documento na inicialização e Tailwind referencia as mesmas variáveis. O guia anterior em docs/branding.md serve como registro histórico.

| Uso | Token CSS com prefixo --ovcp- |
|---|---|
| Ações | primary, primary-hover, primary-active, secondary |
| Superfícies | bg, card, hover, border |
| Conteúdo | text, text-secondary |
| Operação | success, warning, error |

Usar texto escuro bg em botão primário, inclusive em estado ativo. O contraste calculado é 8,65:1 no estado normal e 4,90:1 no ativo. Usar primary-hover para links ativos. Em card, primary-active como texto atingiria apenas 4,28:1. Reservar secondary e border para decoração, sem depender deles para identificar controles. Combinar cor de estado com texto ou ícone rotulado e manter o foco visível por teclado.

Validar cada tela com dados reais, indisponibilidade, lista vazia e erro de permissão. A aplicação do tema global não conclui a revisão de gráficos, console, wizard e componentes com estilos próprios.

## Identidade do appliance

A marca exibida é **Openvcp**. Usar **openvcp** em identificadores de sistema e **ovc** como comando interno exclusivo dos appliances OpenVCP e OpenVCP Backup. Navegação, login, títulos e comandos usam os termos Machine e Container. Não exibir nomes dos drivers como marcas do produto. Preservar os identificadores dos protocolos, nomes de pacotes, atribuições legais e valores recebidos de sistemas reais.
