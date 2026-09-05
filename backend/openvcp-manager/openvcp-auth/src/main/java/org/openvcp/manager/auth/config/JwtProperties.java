package org.openvcp.manager.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "openvcp.manager.jwt")
public class JwtProperties {

    private String secret;
    private String accessTokenTtl = "15m";
    private String refreshTokenTtl = "7d";

    public String getSecret() {
        return secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }

    public String getAccessTokenTtl() {
        return accessTokenTtl;
    }

    public void setAccessTokenTtl(String accessTokenTtl) {
        this.accessTokenTtl = accessTokenTtl;
    }

    public String getRefreshTokenTtl() {
        return refreshTokenTtl;
    }

    public void setRefreshTokenTtl(String refreshTokenTtl) {
        this.refreshTokenTtl = refreshTokenTtl;
    }
}
