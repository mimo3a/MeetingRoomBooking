package at.mci.meetingroombooking.notification;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Welche Push-Endpoints der Server anschreiben darf (Bug INT-98). Ein Endpoint kommt vom Browser und damit von der
 * angemeldeten Person; ohne Prüfung könnte sie eine beliebige Adresse speichern, und der Erinnerungs-Job schickte
 * vom Server aus POST-Anfragen dorthin, auch an interne Adressen wie andere Container (Server-Side Request Forgery).
 * Erlaubt sind deshalb nur die Push-Dienste der Browser, über https auf dem Standardport, ohne Zugangsdaten in der
 * Adresse. Verglichen wird der Host exakt oder als Unterdomain mit führendem Punkt, damit
 * {@code fcm.googleapis.com.example.org} nicht durchgeht.
 */
final class PushEndpoints {

    /** Hosts, die genau so passen müssen: Chrome, Edge auf Android, Opera (Google), Safari (Apple). */
    private static final Set<String> EXACT_HOSTS = Set.of("fcm.googleapis.com", "web.push.apple.com");

    /** Unterdomains dieser Hosts: Firefox (Mozilla), Edge unter Windows (Microsoft). */
    private static final List<String> HOST_SUFFIXES = List.of(".push.services.mozilla.com", ".notify.windows.com");

    private PushEndpoints() {
    }

    /** {@code true}, wenn der Server an diese Adresse senden darf. */
    static boolean isAllowed(String endpoint) {
        if (endpoint == null) {
            return false;
        }
        URI uri;
        try {
            uri = new URI(endpoint.trim());
        } catch (URISyntaxException e) {
            return false;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getRawUserInfo() != null || uri.getHost() == null) {
            return false;
        }
        if (uri.getPort() != -1 && uri.getPort() != 443) {
            return false;
        }
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        return EXACT_HOSTS.contains(host) || HOST_SUFFIXES.stream().anyMatch(host::endsWith);
    }
}
