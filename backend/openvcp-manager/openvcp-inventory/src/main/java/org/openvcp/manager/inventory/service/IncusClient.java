package org.openvcp.manager.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.config.IncusProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLEngine;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509ExtendedTrustManager;
import java.io.InputStream;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.cert.Certificate;
import java.security.cert.CertificateException;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;

/**
 * Thin HTTP client for the local Incus REST API, authenticated with a client
 * certificate. The Incus server certificate is pinned so the Manager can talk
 * to the hypervisor without depending on its self-signed certificate's SANs.
 */
@Service
public class IncusClient {

    private final IncusProperties props;
    private final ObjectMapper mapper = new ObjectMapper();
    private final Duration operationTimeout;
    private final HttpClient httpClient;
    private final SSLContext sslContext;

    public IncusClient(IncusProperties props,
                       @Value("${openvcp.inventory.incus.operation-timeout-seconds:600}") long operationTimeoutSeconds) throws Exception {
        this.props = props;
        this.sslContext = buildSslContext();
        this.operationTimeout = Duration.ofSeconds(operationTimeoutSeconds);
        this.httpClient = HttpClient.newBuilder()
            .sslContext(sslContext)
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(10))
            .build();
    }

    public JsonNode get(String path) throws Exception {
        return send(props.getBaseUrl(), "GET", path, null);
    }

    public JsonNode put(String path, String body) throws Exception {
        return send(props.getBaseUrl(), "PUT", path, body);
    }

    public JsonNode patch(String path, String body) throws Exception {
        return send(props.getBaseUrl(), "PATCH", path, body);
    }

    public JsonNode post(String path, String body) throws Exception {
        return send(props.getBaseUrl(), "POST", path, body);
    }

    /**
     * POSTs to an endpoint and blocks until the returned operation completes.
     * Incus answers resource creation with {@code 202 Accepted} plus an
     * operation object; this method polls it to {@code success} and throws on
     * failure, so callers observe a finished resource instead of a half-applied
     * one.
     */
    public JsonNode postAndWait(String path, String body) throws Exception {
        JsonNode response = send(props.getBaseUrl(), "POST", path, body);
        String operation = response == null ? null : response.path("operation").asText("");
        if (operation != null && !operation.isBlank()) {
            return waitForOperation(operation);
        }
        return response;
    }

    public JsonNode putAndWait(String path, String body) throws Exception {
        JsonNode response = send(props.getBaseUrl(), "PUT", path, body);
        String operation = response == null ? null : response.path("operation").asText("");
        if (operation != null && !operation.isBlank()) {
            return waitForOperation(operation);
        }
        return response;
    }

    public JsonNode deleteAndWait(String path) throws Exception {
        JsonNode response = send(props.getBaseUrl(), "DELETE", path, null);
        String operation = response == null ? null : response.path("operation").asText("");
        if (operation != null && !operation.isBlank()) {
            return waitForOperation(operation);
        }
        return response;
    }

    public JsonNode waitForOperation(String operationUrl) throws Exception {
        long deadline = System.currentTimeMillis() + operationTimeout.toMillis();
        while (System.currentTimeMillis() < deadline) {
            JsonNode op = get(operationUrl).path("metadata");
            String status = op.path("status").asText("");
            if ("success".equalsIgnoreCase(status)) {
                return op;
            }
            if ("failure".equalsIgnoreCase(status) || "cancelled".equalsIgnoreCase(status)) {
                String err = op.path("err").asText("operation failed");
                throw new RuntimeException("Operation " + operationUrl + " failed: " + err);
            }
            Thread.sleep(500);
        }
        throw new RuntimeException("Timed out waiting for operation " + operationUrl);
    }

    public JsonNode delete(String path) throws Exception {
        return send(props.getBaseUrl(), "DELETE", path, null);
    }

    /** Sends a request to a specific Incus endpoint (used when registering hosts). */
    public JsonNode probe(String baseUrl, String path) throws Exception {
        return send(baseUrl, "GET", path, null);
    }

    /**
     * Downloads a binary payload (e.g. an image export). Incus
     * {@code /1.0/images/.../export} answers with raw bytes; the shared client
     * follows HTTP redirects (NORMAL) so the storage redirect is transparent.
     */
    public byte[] rawGet(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(props.getBaseUrl() + path))
            .header("Accept", "application/octet-stream")
            .GET()
            .build();
        HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new RuntimeException("API error " + response.statusCode() + ": " + new String(response.body()));
        }
        return response.body();
    }

    /**
     * Uploads a raw binary body as an Incus image import. Mirrors
     * {@code incus image import} which POSTs the archive with an
     * {@code X-LXD-filename} header so the server can detect unified vs split
     * archives and the image type.
     */
    public JsonNode uploadImage(String path, byte[] body, String fileName) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(props.getBaseUrl() + path))
            .header("Accept", "application/json")
            .header("Content-Type", "application/octet-stream")
            .header("X-LXD-filename", fileName)
            .POST(HttpRequest.BodyPublishers.ofByteArray(body))
            .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new RuntimeException("API error " + response.statusCode() + ": " + response.body());
        }
        if (response.body() == null || response.body().isBlank()) {
            return mapper.createObjectNode();
        }
        return mapper.readTree(response.body());
    }

    private JsonNode send(String baseUrl, String method, String path, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
            .uri(URI.create(baseUrl + path))
            .header("Accept", "application/json");
        if (body != null) {
            builder.header("Content-Type", "application/json");
        }
        builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        HttpResponse<String> response = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new RuntimeException("API error " + response.statusCode() + ": " + response.body());
        }
        if (response.body() == null || response.body().isBlank()) {
            return mapper.createObjectNode();
        }
        return mapper.readTree(response.body());
    }

    public JsonNode metadata(String path) throws Exception {
        return get(path).path("metadata");
    }

    /** Reads metadata for a specific Incus endpoint (used when registering hosts). */
    public JsonNode metadataFor(String baseUrl, String path) throws Exception {
        return probe(baseUrl, path).path("metadata");
    }

    public String serverName() throws Exception {
        return metadata("/1.0").path("environment").path("server_name").asText("openvcp");
    }

    /** Exposes the SSLContext (client cert + pinned CA) for WebSocket console proxying. */
    public SSLContext sslContext() {
        return sslContext;
    }

    public String baseUrl() {
        return props.getBaseUrl();
    }

    private SSLContext buildSslContext() throws Exception {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream is = Files.newInputStream(Path.of(props.getKeystorePath()))) {
            ks.load(is, props.getKeystorePassword().toCharArray());
        }
        KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        kmf.init(ks, props.getKeystorePassword().toCharArray());

        SSLContext sslContext = SSLContext.getInstance("TLS");
        sslContext.init(kmf.getKeyManagers(), buildPinnedTrustManagers(), new SecureRandom());
        return sslContext;
    }

    private TrustManager[] buildPinnedTrustManagers() throws Exception {
        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        List<X509Certificate> pinned = new ArrayList<>();
        try (InputStream is = Files.newInputStream(Path.of(props.getServerCaPath()))) {
            Collection<? extends Certificate> certs = cf.generateCertificates(is);
            for (Certificate c : certs) {
                pinned.add((X509Certificate) c);
            }
        }

        TrustManager trustManager = new X509ExtendedTrustManager() {
            @Override
            public void checkClientTrusted(X509Certificate[] chain, String authType, Socket socket) {
            }

            @Override
            public void checkServerTrusted(X509Certificate[] chain, String authType, Socket socket) throws CertificateException {
                checkPinned(chain);
            }

            @Override
            public void checkClientTrusted(X509Certificate[] chain, String authType, SSLEngine engine) {
            }

            @Override
            public void checkServerTrusted(X509Certificate[] chain, String authType, SSLEngine engine) throws CertificateException {
                checkPinned(chain);
            }

            @Override
            public void checkClientTrusted(X509Certificate[] chain, String authType) {
            }

            @Override
            public void checkServerTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                checkPinned(chain);
            }

            @Override
            public X509Certificate[] getAcceptedIssuers() {
                return pinned.toArray(new X509Certificate[0]);
            }

            private void checkPinned(X509Certificate[] chain) throws CertificateException {
                if (chain == null || chain.length == 0) {
                    throw new CertificateException("Empty certificate chain");
                }
                for (X509Certificate c : pinned) {
                    if (Arrays.equals(c.getEncoded(), chain[0].getEncoded())) {
                        return;
                    }
                }
                throw new CertificateException("Untrusted server certificate");
            }
        };
        return new TrustManager[]{trustManager};
    }
}
