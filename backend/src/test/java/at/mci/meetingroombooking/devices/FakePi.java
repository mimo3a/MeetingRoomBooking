package at.mci.meetingroombooking.devices;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Nachbau der HTTP-Schnittstelle des Raspberry Pi (TASKS.md, INT-89) fÃ¼r Tests: {@code POST /api/send} und
 * {@code GET /api/state}. Antwortet wie der Pi mit {@code Connection: close}; anders als der Pi mit HTTP/1.1
 * (der JDK-Server kann kein HTTP/1.0).
 */
public final class FakePi implements AutoCloseable {

    public static final String OK = "{\"ok\": true, \"error\": \"\"}";
    private static final Pattern VALUE = Pattern.compile("\"value\"\\s*:\\s*(-?\\d+)");

    private final HttpServer server;
    private final ExecutorService executor = Executors.newCachedThreadPool();

    public volatile int sendStatus = 200;
    public volatile String sendBody = OK;
    public volatile long sendDelayMillis;
    /** Antwort von {@code /api/state}, solange {@link #stateQueue} leer ist. */
    public volatile String state = state(null);
    /** Antworten von {@code /api/state} der Reihe nach, danach gilt {@link #state}. */
    public final Deque<String> stateQueue = new ConcurrentLinkedDeque<>();
    /** Werte aller Sendeversuche, auch fehlgeschlagener. */
    public final List<Integer> sendAttempts = new CopyOnWriteArrayList<>();
    /** Werte der mit 200 beantworteten Sendeversuche. */
    public final List<Integer> sent = new CopyOnWriteArrayList<>();
    public final AtomicInteger stateRequests = new AtomicInteger();
    /** Zählt {@link #reset()}; eine verzögerte Antwort aus dem vorigen Test zählt danach nicht mehr mit. */
    private final AtomicInteger generation = new AtomicInteger();

    public FakePi() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/send", this::send);
        server.createContext("/api/state", this::stateRequest);
        server.setExecutor(executor);
        server.start();
    }

    public static String state(Integer status) {
        return "{\"status\": " + status + ", \"send\": " + status + ", \"knxd\": true}";
    }

    public String baseUrl() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public void reset() {
        generation.incrementAndGet();
        sendStatus = 200;
        sendBody = OK;
        sendDelayMillis = 0;
        state = state(null);
        stateQueue.clear();
        sendAttempts.clear();
        sent.clear();
        stateRequests.set(0);
    }

    private void send(HttpExchange exchange) throws IOException {
        // Wie der Pi (Pythons http.server): Er liest genau Content-Length Bytes und kennt kein
        // Transfer-Encoding: chunked; ohne Content-Length ist der Body leer und die Antwort 400 (INT-101)
        String contentLength = exchange.getRequestHeaders().getFirst("Content-Length");
        String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        if (contentLength == null) {
            body = "";
        }
        Matcher matcher = VALUE.matcher(body);
        Integer value = matcher.find() ? Integer.valueOf(matcher.group(1)) : null;
        int startedIn = generation.get();
        int status = sendStatus;
        String response = sendBody;
        if (value == null || (value != 0 && value != 1)) {
            status = 400;
            response = "{\"ok\": false, \"error\": \"value muss 0 oder 1 sein\"}";
        }
        long delay = sendDelayMillis;
        sendAttempts.add(value);
        if (delay > 0) {
            try {
                Thread.sleep(delay);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        // Der Client hat bei einer Verzögerung womöglich längst aufgegeben und der nächste Test läuft schon
        if (status == 200 && startedIn == generation.get()) {
            sent.add(value);
        }
        respond(exchange, status, response);
    }

    private void stateRequest(HttpExchange exchange) throws IOException {
        stateRequests.incrementAndGet();
        String next = stateQueue.poll();
        respond(exchange, 200, next != null ? next : state);
    }

    private static void respond(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.getResponseHeaders().set("Connection", "close");
        try {
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        } catch (IOException e) {
            // Client hat nach seinem Timeout schon aufgelegt
        } finally {
            exchange.close();
        }
    }

    @Override
    public void close() {
        server.stop(0);
        executor.shutdownNow();
    }
}
