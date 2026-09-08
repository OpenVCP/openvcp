# FRONTEND -> https://10.105.0.205/workloads/containers
- A TELA DE CONTAINERS ESTÁ BOA! MAS DEVE SER COMPLETAMENTE MELHORADA!
- BOTÕES E ICONES DEVEM SER MELHORADOS!
- EM ACTIONS -> SUBOPÇOES: Power On, Power Off, Restart, Reset, Delete
- BOTÃO: CREATE CONTAINER: DEVE FUNCIONAR!
- adicione mais funcionalidades -> mapear com o backend (devem ser funcionais cada botão!)
- criar snapshot tambem!
------------------------------------------------------
# FRONTEND -> https://10.105.0.205/infrastructure/hosts
- A TELA DE HOSTS -> BOTÃO ACTIONS: CONFIG (DEVE FUNCIONAR) BOTÃO (REBOOT) DEVE FUNCIONAR!
# botão: REGISTRE HOST: DEVE FUNCIONAR!
- DEVE SER Possível criar: Zones
- A TELA DE STORAGE: https://10.105.0.205/infrastructure/storage -> DEVE FUNCIONAR! DEVE MOSTRAR DADOS DO STORAGE QUE SERÁ O: openvcp-nfs (storage do proprio host! e openvcp-ceph, que será o storage distribuído para workloads !) BOTÃO: Volumes (DEVE FUNCIONAR)
- A TELA DE NETWORKS: https://10.105.0.205/infrastructure/networks -> BOTÃO: DETAILS DEVE FUNCIONAR! (DEVE SER COMPLETAMENTE POSSÍVEL MANIPULAR AS INTERFACES DO HOST BEM COMO CRIAR REDES VIRTUAIS NO INCUS! e no futuro: OVS:
Fase 1
       Incus
         │
         ▼
   Linux Bridge
         │
      workloads


Fase 2
       Incus
         │
         ▼
        OVN
         │
    ┌────┴────┐
    │         │
  Host 01   Host 02
    │         │
    └────┬────┘
         │
    rede distribuída
- para isso aí teria: openvcp-ovs
-------------------------------------------------------
# criar: https://10.105.0.205/resources/vdcs - desenvolver completamente o frontend, backend api, e integração com databse!
# https://10.105.0.205/workloads/vms -> botões e funcionalidades devem ser criadas e funcionais!
# https://10.105.0.205/operations/tasks -> consumindo dados do: openvcp-observability (que deve ser uma ampla e completa stack usando golang + open telemetry e prometheus para monitorar tudo! todos os componenets!
# todas as camadas devem ser devicamente funcionais: Recent Tasks
Statistics
Logs
Audit
