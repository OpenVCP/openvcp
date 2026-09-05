# PARA CONSEGUIR ACESSAR EXTERNAMENTE O WEB GUI DO OPENVCP-UI TIVE QUE FAZER O SEGUINTE:
[root@openvcp openvcp]# curl -vk https://10.105.0.205:8443/
*   Trying 10.105.0.205:8443...
* connect to 10.105.0.205 port 8443 from 10.105.0.205 port 52618 failed: Connection refused
* Failed to connect to 10.105.0.205 port 8443 after 0 ms: Could not connect to server
* closing connection #0
curl: (7) Failed to connect to 10.105.0.205 port 8443 after 0 ms: Could not connect to server
[root@openvcp openvcp]# incus exec openvcp-ui -- ss -lntp
State                Recv-Q               Send-Q                               Local Address:Port                               Peer Address:Port               Process
LISTEN               0                    511                                        0.0.0.0:8443                                    0.0.0.0:*                   users:(("nginx",pid=543,fd=6),("nginx",pid=542,fd=6),("nginx",pid=541,fd=6),("nginx",pid=540,fd=6),("nginx",pid=538,fd=6),("nginx",pid=537,fd=6),("nginx",pid=535,fd=6),("nginx",pid=534,fd=6),("nginx",pid=533,fd=6))
[root@openvcp openvcp]# ss -lntp | grep ':8443'
[root@openvcp openvcp]# incus config device add openvcp-ui ui-https proxy \
  listen=tcp:0.0.0.0:8443 \
  connect=tcp:10.124.0.14:8443
[root@openvcp openvcp]# incus config device add openvcp-ui ui-https proxy \
  listen=tcp:0.0.0.0:8443 \
  connect=tcp:10.124.0.14:8443
Device ui-https added to openvcp-ui
[root@openvcp openvcp]# incus config device show openvcp-ui
eth0:
  ipv4.address: 10.124.0.14
  name: eth0
  network: openvcpbr0
  type: nic
ui-https:
  connect: tcp:10.124.0.14:8443
  listen: tcp:0.0.0.0:8443
  type: proxy
[root@openvcp openvcp]# ss -lntp | grep ':8443'
LISTEN 0      4096               *:8443            *:*    users:(("incusd",pid=138764,fd=7),("incusd",pid=138764,fd=3))
[root@openvcp openvcp]#
[root@openvcp openvcp]# incus config device show openvcp-ui
eth0:
  ipv4.address: 10.124.0.14
  name: eth0
  network: openvcpbr0
  type: nic
ui-https:
  connect: tcp:10.124.0.14:8443
  listen: tcp:0.0.0.0:8443
  type: proxy
[root@openvcp openvcp]# ss -lntp | grep ':8443'
LISTEN 0      4096               *:8443            *:*    users:(("incusd",pid=138764,fd=7),("incusd",pid=138764,fd=3))
[root@openvcp openvcp]#

- MAS NÃO QUERO TER QUE FAZER ISSO MANUALMENTE! DEVE TER ISSO JÁ AUTOMATICO, (PARA QUE QUALQUER QUE SEJA O IP DO HOST, EU CONSIGA ACESSAR O GUI)
- TAMBEM NÃO QUERO TER QUE PASSAR A PORTA: 8443, ELE DEVE REDIRECIONAR! OU SEJA; USAR O HTTPS://IP -> E ELE USAR APENAS A PORTA 8443, NÃO TENDO QUE COLOCAR: https://10.105.0.205:8443/
