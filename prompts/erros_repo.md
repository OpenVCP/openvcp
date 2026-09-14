# ERROS ENCONTRADOS NA RUI EM: https://10.105.0.205/protection/repositories
- Minified React error #31; visit https://reactjs.org/docs/error-decoder.html?invariant=31&args[]=object%20with%20keys%20%7Bid%2C%20name%2C%20description%2C%20zone%2C%20hosts%2C%20status%2C%20createdAt%7D for the full message or use the non-minified dev environment for full errors and additional helpful warnings.
-> Something went wrong
- DENTRO DE: https://10.105.0.205/protection/repositories -> TEM OS BOTÕES: VOLUMES | EDIT | E DELETAR!
- O BOTÃO EDIT AO CLICAR NELE, AINDA FUNCIONA E APARECE:
Edit Pool — default
Name
default
Cluster
Associate with cluster
Zone
Associate with zone
Description
-> MAS AO CLICAR EM: CLUSTER OU ZONES, PARA SELECIONAR UM CLUSTER OU ZONA, QUEBRA A UI E APARECE O ERRO ACIMA! ANALISE!
-------------------------------------------------------------------------------------
# AINDA EM REPOSITORIES/ QUERO QUE EM: NEW REPOSITORY (BOTÃO)
- TESTE ADICIONANDO OS REPOSITÓRIOS DO NFS -> zfs.md
- TESTE MANUAL! DENTRO DO REPOSITORIO -> TENTEI ADICIONAR UM NFS:
-> ERRO: Failed to create pool: API error 500: {"type":"error","status":"","status_code":0,"operation":"","error_code":500,"error":"Source path '/mnt/openvcp/LREPO301' isn't empty","metadata":null}
- obs: e ao tentar selecionar: Cluster e Zone quebra o frontend tambem! (valide todo ele!)
