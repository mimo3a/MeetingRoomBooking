package at.mci.meetingroombooking.booking;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Kalenderexport (INT-41) aus {@code application.yml} (Präfix {@code calendar}), siehe CLAUDE.md
 * „Konfigurationsparameter“.
 *
 * @param appUrl öffentliche Adresse der App ({@code APP_PUBLIC_URL}), unter der auch {@code /api} erreichbar ist
 *     (nginx bzw. Vite-Proxy). Daraus entstehen der Abo-Link und der Link zurück zur App in jedem Termin, nicht die
 *     UID der Termine ({@code BookingCalendar.UID_DOMAIN}). Das Gerät oder der Dienst, der das Abo abholt, muss sie
 *     erreichen: Google und Outlook im Web holen es von ihren Servern (Adresse aus dem Internet), ein iPhone im WLAN
 *     braucht mindestens die Adresse des Rechners im Netz; {@code localhost} geht nur auf dem Rechner selbst.
 * @param feedPastDays so viele Tage zurück enthält das Abo noch Buchungen (endet danach); künftige immer alle
 */
@Validated
@ConfigurationProperties(prefix = "calendar")
public record CalendarProperties(@NotNull URI appUrl, @Positive int feedPastDays) {

    public CalendarProperties {
        if (appUrl != null && (!appUrl.isAbsolute() || appUrl.getHost() == null
                || !("http".equals(appUrl.getScheme()) || "https".equals(appUrl.getScheme())))) {
            throw new IllegalArgumentException("calendar.app-url (APP_PUBLIC_URL) muss eine absolute http(s)-Adresse sein: "
                    + appUrl);
        }
    }

    /** Adresse der App ohne Schrägstrich am Ende, z. B. {@code https://raumbuchung.mci.edu}. */
    public String base() {
        String text = appUrl.toString();
        return text.endsWith("/") ? text.substring(0, text.length() - 1) : text;
    }
}
