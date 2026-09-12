package org.openvcp.manager.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.cert.X509Certificate;

/**
 * Minimal Proxmox Backup Server (PBS) REST client.
 *
 * <p>PBS is used as an external backup target in addition to the OpenVCP
 * backup appliance. Authentication happens with an API token
 * ({@code Authorization: PBSAPIToken=<user@realm!name>:<secret>}), which the
 * operator creates in the PBS web UI. Only admin/datastore status and the
 * version endpoints are consumed here; full instance backup/restore is
 * performed by the backup appliance, which pushes to PBS itself.</p>
 *
 * <p>The internal test PBS uses a self-signed certificate that only carries a
 * hostname SAN (not the IP we reach it on), so this client trusts the peer and
 * skips hostname verification — the same trust posture the UI applies.</p>
 */
@Service
public class PbsClient {

    private final ObjectMapper mapper = new ObjectMapper();
    private final SSLContext sslContext = trustAllContext();
    private final javax.net.ssl.HostnameVerifier noopVerifier = (host, session) -> true;

    /** Normalizes the stored endpoint and appends the PBS API prefix. */
    public String apiBase(String endpoint) {
        String base = endpoint == null ? "" : endpoint.trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        if (base.endsWith("/api2/json")) {
            return base;
        }
        return base + "/api2/json";
    }

    /** GETs a PBS API endpoint relative to {@code /api2/json}. */
    public JsonNode get(String endpoint, String apiToken, String secret, String apiPath) throws Exception {
        if (apiToken == null || apiToken.isBlank() || secret == null) {
            throw new IllegalArgumentException("PBS API token and secret are required");
        }
        java.net.HttpURLConnection conn = connect(endpoint, apiPath);
        conn.setRequestProperty("Authorization", "PBSAPIToken=" + apiToken + ":" + secret);
        conn.setRequestMethod("GET");
        return read(conn);
    }

    /** Reads the PBS server version (used as a cheap authentication probe). */
    public String version(String endpoint, String apiToken, String secret) throws Exception {
        JsonNode data = get(endpoint, apiToken, secret, "/version");
        return data.path("version").asText("?");
    }

    /** Lists datastores; when {@code configured} is set and exists, its usage is included. */
    public JsonNode datastores(String endpoint, String apiToken, String secret, String configured) throws Exception {
        com.fasterxml.jackson.databind.node.ArrayNode all = mapper.createArrayNode();
        JsonNode list = get(endpoint, apiToken, secret, "/admin/datastore");
        for (JsonNode ds : list) {
            com.fasterxml.jackson.databind.node.ObjectNode node = (com.fasterxml.jackson.databind.node.ObjectNode) ds.deepCopy();
            String store = ds.path("store").asText("");
            if (store.equals(configured)) {
                node.set("usage", get(endpoint, apiToken, secret, "/admin/datastore/" + store + "/status"));
            }
            all.add(node);
        }
        return all;
    }

    private java.net.HttpURLConnection connect(String endpoint, String apiPath) throws Exception {
        URL url = new URL(apiBase(endpoint) + apiPath);
        java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(20000);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("User-Agent", "openvcp-manager");
        if (conn instanceof HttpsURLConnection https) {
            https.setSSLSocketFactory(sslContext.getSocketFactory());
            https.setHostnameVerifier(noopVerifier);
        }
        return conn;
    }

    private JsonNode read(java.net.HttpURLConnection conn) throws Exception {
        int code = conn.getResponseCode();
        InputStream stream = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
        String body = stream == null ? "" : new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        if (code < 200 || code >= 300) {
            throw new RuntimeException("PBS API error " + code + ": " + body);
        }
        if (body.isBlank()) {
            return mapper.createObjectNode();
        }
        return mapper.readTree(body).path("data");
    }

    private SSLContext trustAllContext() {
        try {
            TrustManager[] trustAll = {new X509TrustManager() {
                public X509Certificate[] getAcceptedIssuers() {
                    return new X509Certificate[0];
                }

                public void checkClientTrusted(X509Certificate[] chain, String authType) {}

                public void checkServerTrusted(X509Certificate[] chain, String authType) {}
            }};
            SSLContext ctx = SSLContext.getInstance("TLS");
            ctx.init(null, trustAll, new java.security.SecureRandom());
            return ctx;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to build PBS trust context", e);
        }
    }
}