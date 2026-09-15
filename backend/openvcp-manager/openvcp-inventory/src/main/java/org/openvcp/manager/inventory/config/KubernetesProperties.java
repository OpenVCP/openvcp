package org.openvcp.manager.inventory.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** K3s provisioning settings (Fase 6). */
@ConfigurationProperties(prefix = "openvcp.inventory.kubernetes")
public class KubernetesProperties {

    /** Directory on the Manager host containing K3s airgap artifacts (k3s binary, install.sh, airgap images). */
    private String k3sDir = "/opt/openvcp-k3s";

    /** Default image alias for node containers (must exist in Incus). */
    private String defaultImage = "rockylinux-10";

    /** Default Incus network for node instances. */
    private String defaultNetwork = "openvcpbr0";

    /** First IP to allocate for control-plane (sequential allocation from this base). */
    private String ipStart = "10.124.0.30";

    /** Max seconds to wait for K3s install to complete per node. */
    private int installTimeoutSeconds = 600;

    public String getK3sDir() {
        return k3sDir;
    }

    public void setK3sDir(String k3sDir) {
        this.k3sDir = k3sDir;
    }

    public String getDefaultImage() {
        return defaultImage;
    }

    public void setDefaultImage(String defaultImage) {
        this.defaultImage = defaultImage;
    }

    public String getDefaultNetwork() {
        return defaultNetwork;
    }

    public void setDefaultNetwork(String defaultNetwork) {
        this.defaultNetwork = defaultNetwork;
    }

    public String getIpStart() {
        return ipStart;
    }

    public void setIpStart(String ipStart) {
        this.ipStart = ipStart;
    }

    public int getInstallTimeoutSeconds() {
        return installTimeoutSeconds;
    }

    public void setInstallTimeoutSeconds(int installTimeoutSeconds) {
        this.installTimeoutSeconds = installTimeoutSeconds;
    }
}