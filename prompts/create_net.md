# TESTAR A CRIAÇÃO DE REDE VIA API, PARA VALIDAR:
Create Network
Name
bond0
Type
Bridge driver
VLAN (tag 802.1Q)
0
MTU
9000
10.128.0.2
0
10.128.0.25
IPv4 subnet (L3 / gateway + DHCP)
10.128.0.1/24
IPv4 gateway
10.128.0.1
DNS nameservers
1.1.1.1
DHCP start
10.128.0.2
DHCP end
NAT (internet)
DHCP
Description

--- NO FRONTEND: Failed to create network: API error 404: {"type":"error","status":"","status_code":0,"operation":"","error_code":404,"error":"Failed loading network: Failed to connect to OVN: failed to connect to unix:/run/ovn/ovnnb_db.sock: failed to open connection: dial unix /run/ovn/ovnnb_db.sock: connect: no such file or directory","metadata":null}

