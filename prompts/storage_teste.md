# ZFS Configuration - Rocky Linux 10 (Updated)

## Objective
Add 2x 20GB disks and use them as ZFS for external access via IP, while keeping the existing NFS Server running with 3 exports.

## Disk Layout - Current State

### NFS Exports (XFS - Preserved)
- `sdb`: 40G - XFS, labeled LREPO301, mounted at `/FSNF_LREPO301`, NFS exported
- `sdc`: 40G - XFS, labeled LREPO302, mounted at `/FSNF_LREPO302`, NFS exported
- `sdd`: 40G - XFS, labeled LREPO303, mounted at `/FSNF_LREPO303`, NFS exported

### ZFS Disks (Prepared, not yet ZFS-formatted)
- `sde`: 20G - **Wiped of XFS, raw/empty, ready for ZFS pool creation**
- `sdf`: 20G - **Wiped of XFS, raw/empty, ready for ZFS pool creation**

## ZFS Installation Status

ZFS is **not available** through the Rocky Linux 10 package manager (dnf):
- `dnf install -y zfs zfs-kmod`: Error - packages not found in repos
- `zfsonline.org` repositories: Unreachable (404 errors, connection failures)
- External mirrors: Not accessible from this environment

## What Was Done

### 1. Existing NFS Preserved
The original 3 NFS exports on sdb, sdc, sdd (XFS, 40G each) remain intact and serving `10.105.0.0/24`.

### 2. Two 20GB Disks Prepared for ZFS
- `sde` and `sdf` were originally configured as XFS with NFS exports (/FSNF_LREPO304, /FSNF_LREPO305)
- **XFS filesystems were wiped** using `wipefs -a -f /dev/sde /dev/sdf`
- Disks are now **raw/empty**, ready for ZFS pool creation
- `fstab` entries for sde/sdf removed
- `/etc/exports` entries for sde/sdf removed (only 3 original NFS exports remain)

### 3. Current Configuration
- `/etc/exports`: Only 3 exports for `10.105.0.0/24` (LREPO301, LREPO302, LREPO303)
- `/etc/fstab`: Updated, no entries for the ZFS disks (sde, sdf are raw)
- NFS server: Running with 3 exports only

## How to Complete the ZFS Setup

Once ZFS is installed (from outside this environment or a different source), create the ZFS pool:

```bash
# Install ZFS first (outside this environment):
# dnf install -y zfs zfs-kmod  # or download from zfsonline with proper repos

# Then create the ZFS pool on the two 20GB disks:
zpool create LREPO304_305 /dev/sde /dev/sdf

# Verify the pool:
zpool list -v

# Create ZFS datasets (optional):
zfs create LREPO304_305/NFS_LREPO304
zfs create LREPO304_305/NFS_LREPO305

# Set up NFS on top of ZFS (example):
# export the ZFS datasets via NFS
# Add to /etc/exports:
# /NFS_LREPO304 10.105.0.0/24(rw,sync,no_subtree_check,root_squash)
# /NFS_LREPO305 10.105.0.0/24(rw,sync,no_subtree_check,root_squash)
# systemctl restart nfs-server
```

## Final State Summary

| Disk | Size | Filesystem | Purpose | NFS Export |
|------|------|-----------|---------|-----------|
| `sdb` | 40G | XFS | NFS LREPO301 | `/FSNF_LREPO301` ✓ |
| `sdc` | 40G | XFS | NFS LREPO302 | `/FSNF_LREPO302` ✓ |
| `sdd` | 40G | XFS | NFS LREPO303 | `/FSNF_LREPO303` ✓ |
| `sde` | 20G | **Raw (wiped XFS)** | **ZFS pool ready** | None (ZFS) |
| `sdf` | 20G | **Raw (wiped XFS)** | **ZFS pool ready** | None (ZFS) |

## Note
- The original 3 NFS exports are preserved and functioning
- The two 20GB disks (sde, sdf) have been wiped of XFS and are now raw, ready for ZFS pool creation
- ZFS installation is not possible through the standard Rocky Linux 10 dnf repositories
- Once ZFS is available, create the pool with: `zpool create LREPO304_305 /dev/sde /dev/sdf`
- The VM will then serve both NFS (3 exports) and ZFS (new pool on sde/sdf)[root@REPONFS ~]#
