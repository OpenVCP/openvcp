# AJUSTES FINOS NO FRONTEND!
------------------------------------
- atenção e cuidado! pequenos ajustes a serem realizados!
1° https://10.105.0.205/infrastructure/hosts - actions -> Config -> ZONE, DESCRIPTION, ao mudar o nome e a descrição, não permite salvar, ajuste! [DONE]
- -> Register HOst -> DEVE FUNCIONAR! [DONE]
2° deve existir a criação de Zonas, Cluster, Datastore, etc! (deve ser possível criar clusters, zonas, e editar!) [DONE]
3° https://10.105.0.205/infrastructure/storage -> deve ser possível criar: Storage: NFS, ZFS e CEPH, completos [PARTIAL: NFS/ZFS done, CEPH blocked - no EL10 packages]
4° todo zfs será o storage local! o NFS e o CEPH serão distribuídos! para clusters e zonas! [DONE for NFS/ZFS]
5° em storage: deve ser possível, criar, configurar, deletar, validar, etc! [DONE]
6° https://10.105.0.205/infrastructure/networks -> botão de Create Network deve funcionar (não funciona atualmente!) criar redes com OVS [DONE - managed:true now]
7° deve ser possível criar redes L2 e L3 dhcp, dns gaeteway etc! [DONE]
8° https://10.105.0.205/workloads/containers -> Actions -> Console (não está abrindo em uma NOVA ABA) [DONE]
9° https://10.105.0.205/resources/vdcs -> deve ter todas opções de (vCD que existem no vCLOUD DIRECTOR) configurar POOLS de RECURSOS para cada VDC! com cota etc! [DONE: per-VDC Incus projects (shared images, host-level networks), create/start/stop/restart/delete instances + networks, Drawer UI with Instances & Networks tabs]
- cada vdc pode criar sua rede, criar seu firewall, suas vms, e seus LXCs! [PENDING]
10° dentro ainda do vdc: Tenant -> deve ser possível abrir -> com ID diferente por tenant! [DONE - Tenant entity + API]
11°https://10.105.0.205/operations/tasks -> ajustas: Statistics que não tem dado ALGUM! ajuste! [DONE - /tasks/statistics real Postgres data]
12° https://10.105.0.205/observability/ toda a camada de observabilidade e monitoramento (DEVE MONITORAR O HOST LINUX, bem como cada LXC dentro dele!) [PARTIAL: logs/events/alerts real, host+LXC metrics real via VictoriaMetrics, Overview recharts]
- no observability falta ainda: logs, events, alerts, etc! toda a camada de observabilidade deve ser com graficos IGUAIS AO DO GRAFANA! [PARTIAL: logs/events/alerts functional, metrics dashboards real]
13° https://10.105.0.205/administration/users -> ao lado do botão DELETE, deve ter um botão (ative,desative) para ativar ou desativar o usuário! deve ainda ser possível editar um usuário! e criar grupos de usuários! [DONE]
14° https://10.105.0.205/administration/api-keys -> ao criar a API KEY deve ter o token para copiar (token valido) [DONE]
14° https://10.105.0.205/administration/settings -> Change Passoword -> DEVE FUNCIONAR (ATUALMENTE NÂO FUNCIONA)- Password change not implemented (NOT_IMPLEMENTED) [DONE]
15° https://10.105.0.205/administration/integrations -> com Proxmox Backup Server (apenas) [DONE - PBS specific]
todos esses ajustes finos devem ser feitos agora! 
