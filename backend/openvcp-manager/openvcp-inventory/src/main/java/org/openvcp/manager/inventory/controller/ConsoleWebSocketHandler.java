package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bridges a browser WebSocket to the Incus interactive console for a given
 * instance (LXC container or VM). The browser connects to
 * /ws/console/{name}?token=... and this handler pipes terminal I/O both ways
 * to the Incus operations WebSocket(s), authenticated with the pinned client cert.
 */
@Component
public class ConsoleWebSocketHandler extends AbstractWebSocketHandler {

    private final IncusClient incusClient;
    private final ObjectMapper mapper = new ObjectMapper();
    private final ConcurrentHashMap<WebSocketSession, Upstream> sessions = new ConcurrentHashMap<>();

    public ConsoleWebSocketHandler(IncusClient incusClient) {
        this.incusClient = incusClient;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession browser) throws Exception {
        String path = browser.getUri().getPath();
        String name = path.substring(path.lastIndexOf('/') + 1);

        JsonNode resp = incusClient.post("/1.0/instances/" + name + "/console",
            mapper.writeValueAsString(Map.of("width", 80, "height", 24, "force", true)));
        JsonNode op = resp.path("metadata");
        String opUuid = op.path("id").asText("");
        JsonNode fds = op.path("metadata").path("fds");
        String dataSecret = fds.path("0").asText("");
        String controlSecret = fds.path("control").asText("");

        if (dataSecret.isBlank()) {
            browser.close(CloseStatus.SERVER_ERROR.withReason("Could not open console for " + name));
            return;
        }

        String base = wsBase(incusClient.baseUrl());
        String dataUrl = base + "/1.0/operations/" + opUuid + "/websocket?secret=" + dataSecret;
        String controlUrl = controlSecret.isBlank()
            ? null
            : base + "/1.0/operations/" + opUuid + "/websocket?secret=" + controlSecret;

        HttpClient client = HttpClient.newBuilder()
            .sslContext(incusClient.sslContext())
            .connectTimeout(Duration.ofSeconds(10))
            .build();

        Upstream up = new Upstream(browser, client, dataUrl, controlUrl);
        sessions.put(browser, up);
        up.start();
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        Upstream up = sessions.get(session);
        if (up == null) {
            return;
        }
        // xterm.js sends JSON control messages ({type:resize,...}); anything
        // that does not parse is raw terminal input for the Incus data pipe.
        String payload = message.getPayload();
        if (payload.startsWith("{")) {
            try {
                JsonNode msg = mapper.readTree(payload);
                if ("resize".equals(msg.path("type").asText())) {
                    up.resize(msg.path("cols").asInt(80), msg.path("rows").asInt(24));
                    return;
                }
            } catch (Exception ignored) {
                // fall through and treat as terminal data
            }
        }
        up.sendBrowserData(ByteBuffer.wrap(payload.getBytes()));
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
        Upstream up = sessions.get(session);
        if (up != null) {
            up.sendBrowserData(ByteBuffer.wrap(message.getPayload().array()));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Upstream up = sessions.remove(session);
        if (up != null) {
            up.close();
        }
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        Upstream up = sessions.remove(session);
        if (up != null) {
            up.close();
        }
        try {
            session.close(CloseStatus.SERVER_ERROR);
        } catch (Exception ignored) {
        }
    }

    /** Converts an https/http Incus base URL into a wss/ws WebSocket base. */
    private static String wsBase(String base) {
        if (base.startsWith("https://")) {
            return "wss://" + base.substring("https://".length());
        }
        if (base.startsWith("http://")) {
            return "ws://" + base.substring("http://".length());
        }
        return base;
    }

    private void sendToBrowser(WebSocketSession browser, WebSocketMessage<?> msg) {
        if (sessions.containsKey(browser) && browser.isOpen()) {
            try {
                browser.sendMessage(msg);
            } catch (Exception ignored) {
            }
        }
    }

    /** Holds the Incus data + control WebSockets for one browser session. */
    private final class Upstream {
        private final WebSocketSession browser;
        private final HttpClient client;
        private final String dataUrl;
        private final String controlUrl;
        private volatile WebSocket data;
        private volatile WebSocket control;

        Upstream(WebSocketSession browser, HttpClient client, String dataUrl, String controlUrl) {
            this.browser = browser;
            this.client = client;
            this.dataUrl = dataUrl;
            this.controlUrl = controlUrl;
        }

        void start() throws Exception {
            data = client.newWebSocketBuilder()
                .buildAsync(URI.create(dataUrl), new DataListener())
                .get();
            if (controlUrl != null) {
                control = client.newWebSocketBuilder()
                    .buildAsync(URI.create(controlUrl), new ControlListener())
                    .get();
            }
        }

        void sendBrowserData(ByteBuffer dataBuf) {
            WebSocket d = data;
            if (d != null) {
                try {
                    d.sendBinary(dataBuf, true);
                } catch (Exception ignored) {
                }
            }
        }

        void resize(int cols, int rows) {
            WebSocket c = control;
            if (c == null) {
                return;
            }
            try {
                c.sendText(mapper.writeValueAsString(
                    Map.of("command", "resize", "width", Math.max(cols, 2), "height", Math.max(rows, 1))), true);
            } catch (Exception ignored) {
            }
        }

        void close() {
            try {
                if (control != null) {
                    control.sendClose(1000, "bye");
                }
            } catch (Exception ignored) {
            }
            try {
                if (data != null) {
                    data.sendClose(1000, "bye");
                }
            } catch (Exception ignored) {
            }
            sessions.remove(browser);
        }

        private class DataListener implements WebSocket.Listener {
            @Override
            public void onOpen(WebSocket webSocket) {
                webSocket.request(1);
            }

            @Override
            public CompletionStage<?> onText(WebSocket webSocket, CharSequence data, boolean last) {
                webSocket.request(1);
                sendToBrowser(browser, new TextMessage(data.toString()));
                return null;
            }

            @Override
            public CompletionStage<?> onBinary(WebSocket webSocket, ByteBuffer data, boolean last) {
                webSocket.request(1);
                byte[] bytes = new byte[data.remaining()];
                data.get(bytes);
                sendToBrowser(browser, new BinaryMessage(bytes));
                return null;
            }

            @Override
            public CompletionStage<?> onClose(WebSocket webSocket, int statusCode, String reason) {
                closeBrowser();
                return null;
            }

            @Override
            public void onError(WebSocket webSocket, Throwable error) {
                closeBrowser();
            }
        }

        private class ControlListener implements WebSocket.Listener {
            @Override
            public void onOpen(WebSocket webSocket) {
                webSocket.request(1);
                try {
                    webSocket.sendText(mapper.writeValueAsString(
                        Map.of("command", "start", "width", 80, "height", 24)), true);
                } catch (Exception ignored) {
                }
            }

            @Override
            public CompletionStage<?> onText(WebSocket webSocket, CharSequence data, boolean last) {
                webSocket.request(1);
                return null;
            }

            @Override
            public void onError(WebSocket webSocket, Throwable error) {
                closeBrowser();
            }
        }

        private void closeBrowser() {
            sessions.remove(browser);
            try {
                if (browser.isOpen()) {
                    browser.close(CloseStatus.NORMAL);
                }
            } catch (Exception ignored) {
            }
        }
    }
}
