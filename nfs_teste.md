# TENHO UM SERVIDOR NFS, PARA TESTAR NO OPENVCP -> O CADASTRO DE UM NOVO STORAGE NFS:
- DADOS:
Field Parameters

Name: nfs-repo-301 (or any descriptive name like repo301)

Driver: NFS (distributed)

NFS server: 10.105.0.191

Share: /FSNF_LREPO301 (you can create separate storage pools for /FSNF_LREPO302 or /FSNF_LREPO303 as needed)

Cluster / Zone: Leave as default or select your target cluster/zone if applicable.

Description: NFS Storage Pool LREPO301 (optional)



------
# SERVIDOR NFS:
[root@REPONFS ~]# cat /etc/exports
/FSNF_LREPO301 10.105.0.0/24(rw,sync,no_subtree_check,root_squash)
/FSNF_LREPO302 10.105.0.0/24(rw,sync,no_subtree_check,root_squash)
/FSNF_LREPO303 10.105.0.0/24(rw,sync,no_subtree_check,root_squash)
[root@REPONFS ~]# ip a
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
    inet 127.0.0.1/8 scope host lo
       valid_lft forever preferred_lft forever
    inet6 ::1/128 scope host noprefixroute
       valid_lft forever preferred_lft forever
2: ens192: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP group default qlen 1000
    link/ether 00:0c:29:2a:46:b4 brd ff:ff:ff:ff:ff:ff
    altname enp11s0
    altname enx000c292a46b4
    inet 10.105.0.191/24 brd 10.105.0.255 scope global noprefixroute ens192
       valid_lft forever preferred_lft forever
    inet6 fe80::20c:29ff:fe2a:46b4/64 scope link noprefixroute
       valid_lft forever preferred_lft forever
[root@REPONFS ~]# exportfs -ra
[root@REPONFS ~]# chmod 777 /FSNF_LREPO301
# depois de dar as permissões: chmod 777 no repo, foi possível adicionar!
[root@REPONFS ~]# ls -ld /FSNF_LREPO3*
drwxrwxrwx. 10 root root 177 Sep 11 14:39 /FSNF_LREPO301
drwxrwxrwx.  2 root root   6 Sep  9 16:43 /FSNF_LREPO302
drwxrwxrwx.  2 root root   6 Sep  9 16:43 /FSNF_LREPO303
[root@REPONFS ~]#



