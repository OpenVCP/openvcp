# Legacy Installation Guide

For OpenVCP 2.0 on Alpine Linux, see the [diagnostic ISO and RAM boot procedure](../../os/README.md). The installer below is a legacy design proposal. It is unavailable on the diagnostic image.

## Prerequisites

### Hardware (Minimum)
| Component | Minimum | Recommended |
|-----------|---------|-------------|
| CPU | 4 cores | 8+ cores |
| RAM | 8 GB | 16+ GB |
| Disk | 50 GB | 200+ GB (SSD/NVMe) |
| Network | 1 Gbps | 10+ Gbps |

### Hardware (Production Cluster)
| Component | Minimum |
|-----------|---------|
| Manager Nodes | 3 (odd number for quorum) |
| Worker Hosts | 2+ |
| Shared Storage | Ceph/NFS for HA |

### Software
- Incus installed and configured on all hosts
- Network connectivity between all nodes
- DNS resolution (or /etc/hosts) for all hostnames
- NTP synchronized (chrony)

## Installation Methods

### Method 1: Appliance ISO (planned)

1. No production ISO is available. See [standalone boot validation](../../os/README.md) for the current development procedure.

2. **Boot from ISO**
   - Physical: USB (Ventoy, dd, Rufus)
   - Virtual: Mount ISO in hypervisor
   - PXE: Extract kernel/initrd, configure TFTP/HTTP

3. **Installer Wizard**
   ```
   ┌─────────────────────────────────────┐
   │ OpenVCP Appliance Installer v1.0.0  │
   ├─────────────────────────────────────┤
   │ [1] Install OpenVCP Manager         │
   │ [2] Install OpenVCP Agent           │
   │ [3] Install Full Appliance (Both)   │
   │ [4] Join Existing Cluster           │
   │ [5] Shell                           │
   └─────────────────────────────────────┘
   Select option: 3
   ```

4. **Configuration Steps**
   - Disk selection (auto-partition or manual)
   - Network (DHCP or static IP, VLAN, bond)
   - Hostname, domain, timezone
   - Root password + SSH authorized keys
   - Cluster name (new or join)
   - Admin user (email, password)
   - TLS: Self-signed / Let's Encrypt / Custom cert
   - Storage backend: dir / lvm / zfs / ceph

5. **Completion**
   - Installer writes config, installs packages, configures services
   - Reboot into appliance
   - Access UI at `https://<ip>/`

### Method 2: Manual Install (Development)

#### On Manager Node
```bash
# Install dependencies
dnf install -y java-21-openjdk postgresql-server redis openvcp-engine

# Initialize PostgreSQL
postgresql-setup --initdb
systemctl enable --now postgresql

# Configure PostgreSQL
sudo -u postgres psql -c "CREATE USER openvcp WITH PASSWORD 'changeme';"
sudo -u postgres psql -c "CREATE DATABASE openvcp OWNER openvcp;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE openvcp TO openvcp;"

# Configure Redis
systemctl enable --now redis

# Build and install Manager
cd backend/openvcp-manager
./mvnw clean package -DskipTests
cp target/openvcp-manager.jar /opt/openvcp/manager/
# Create systemd unit, config, start service
```

#### On Worker Hosts
```bash
# Install Incus
dnf install -y openvcp-engine

# Configure Incus (preseed)
cat > /etc/openvcp/engine-preseed.yaml <<EOF
config:
  core.https_address: "[::]:8443"
  core.trust_password: "changeme"
storage_pools:
  - name: default
    driver: dir
networks:
  - name: openvcpbr0
    type: bridge
    bridge: openvcpbr0
profiles:
  - name: default
    devices:
      eth0:
        name: eth0
        network: openvcpbr0
        type: nic
EOF
openvcp-engine admin init --preseed < /etc/openvcp/engine-preseed.yaml

# Install Agent
cd agent/openvcp-agent
make build
cp bin/openvcp-agent /usr/local/bin/
# Create systemd unit, config, start service
```

### Method 3: Ansible (Automated)

```bash
# From repository root
cd appliance/installer/ansible
ansible-playbook -i inventory/production site.yml
```

Inventory example:
```yaml
all:
  vars:
    openvcp_version: "1.0.0"
    cluster_name: "production"
    admin_email: "admin@example.com"
  children:
    managers:
      hosts:
        manager-01:
        manager-02:
        manager-03:
    workers:
      hosts:
        worker-01:
        worker-02:
        worker-03:
```

## Post-Installation

### Verify Installation
```bash
# Check services
systemctl status openvcp-manager openvcp-agent openvcp-engine postgresql redis

# Check API
curl -k https://localhost/api/v1/health

# Check Agent registration
openvcp-cli host list
```

### Initial Configuration
```bash
# Create first tenant/project
openvcp-cli tenant create --name "production"
openvcp-cli project create --tenant production --name "platform"

# Add storage pool
openvcp-cli storage-pool create --name default --type dir --host worker-01

# Add network
openvcp-cli network create --name vm-network --type bridge --bridge incusbr0

# Import image
openvcp-cli image import --url https://images.linuxcontainers.org/images/ubuntu/24.04/amd64/default/ --name ubuntu-24.04
```

## Troubleshooting

### Manager Won't Start
```bash
# Check logs
journalctl -u openvcp-manager -f

# Common issues:
# - Database connection (check PostgreSQL, credentials, firewall)
# - Port 443/8443/9090 already in use
# - Certificate errors (check /etc/openvcp/certs/)
```

### Agent Won't Register
```bash
# Check Agent logs
journalctl -u openvcp-agent -f

# Common issues:
# - Manager endpoint unreachable (firewall, DNS)
# - Certificate mismatch (delete /etc/openvcp/certs/, restart)
# - Incus not running or socket permission
```

### Incus Issues
```bash
# Check Incus logs
journalctl -u openvcp-engine -f
openvcp-engine info
```

## Uninstall
```bash
# Stop services
systemctl stop openvcp-manager openvcp-agent openvcp-engine postgresql redis

# Remove packages
dnf remove -y openvcp-manager openvcp-agent openvcp-engine

# Remove data (CAREFUL)
rm -rf /var/lib/openvcp /etc/openvcp /var/lib/openvcp-engine /var/lib/pgsql /var/lib/redis
```