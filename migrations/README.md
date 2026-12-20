# SQL compartilhado do OpenVCP

Os arquivos V1, V4, V5, V8 e V10 são migrations Flyway originais que o appliance nativo também usa para criar um banco novo. Os números, nomes e bytes foram preservados. Não renumerar, editar ou acrescentar dados de demonstração aos arquivos existentes. A V23 é nativa: acrescenta a tabela durável de reservas do cluster e é aditiva para o legado, que a aplica sem uso.

O build Alpine concatena explicitamente essas seis versões em ordem numérica e acrescenta o papel local de leitura de os/alpine/standalone/manager-role.sql, que também declara as funções SQL das reservas. A instalação do primeiro administrador é feita pelo bootstrap Go. O script resultante destina-se apenas ao banco novo do appliance.

O empacotamento Maven de transição combina este diretório e os recursos de openvcp-database no classpath db/migration. As outras 17 versões continuam no legado. Qualquer nova migration compartilhada requer testes dos dois caminhos; a V23 é validada no caminho nativo pelo CI Alpine e pelo teste de integração do Manager. O instalador nativo ainda não atualiza bancos Flyway existentes.
