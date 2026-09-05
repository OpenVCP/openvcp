package org.openvcp.manager.inventory.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Connection settings for the local Incus server (LXC hypervisor).
 * The Manager authenticates to Incus using a client certificate so it can
 * list and manage the host's instances (the source of truth for the UI).
 */
@ConfigurationProperties(prefix = "openvcp.inventory.incus")
public class IncusProperties {

    /** Incus REST API base URL, e.g. https://10.124.0.1:8445 */
    private String baseUrl = "https://10.124.0.1:8445";

    /** PKCS12 keystore holding the client certificate + private key. */
    private String keystorePath = "/etc/openvcp/incus/manager.p12";

    /** Keystore password. */
    private String keystorePassword = "changeit";

    /** PEM file with the Incus server certificate used for TLS verification. */
    private String serverCaPath = "/etc/openvcp/incus/incus-server.crt";

    public String getBaseUrl() {
        return baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public String getKeystorePath() {
        return keystorePath;
    }

    public void setKeystorePath(String keystorePath) {
        this.keystorePath = keystorePath;
    }

    public String getKeystorePassword() {
        return keystorePassword;
    }

    public void setKeystorePassword(String keystorePassword) {
        this.keystorePassword = keystorePassword;
    }

    public String getServerCaPath() {
        return serverCaPath;
    }

    public void setServerCaPath(String serverCaPath) {
        this.serverCaPath = serverCaPath;
    }
}
