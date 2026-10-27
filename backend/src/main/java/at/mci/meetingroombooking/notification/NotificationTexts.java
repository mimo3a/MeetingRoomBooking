package at.mci.meetingroombooking.notification;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Texte der Nachrichten zu Buchungen (Du-Form wie in der Oberfläche). Zeiten in Wiener Ortszeit, weil der Text auf
 * dem Server entsteht; die Datenbank bleibt in UTC. Links sind Pfade der App (Frontend-Routen).
 */
final class NotificationTexts {

    static final ZoneId MCI_ZONE = ZoneId.of("Europe/Vienna");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE, d. MMMM", Locale.GERMAN);
    static final int MAX_TITLE = 120;
    static final int MAX_BODY = 500;

    /** Angaben zur Buchung, die die Texte brauchen. */
    record BookingFacts(long bookingId, long userId, long roomId, String roomName, String accessType,
            String keyPickupInfo, Instant start, Instant end, Instant checkinDeadline) {

        boolean keybox() {
            return "KEYBOX".equals(accessType);
        }
    }

    record Text(String title, String body, String url) {
    }

    private NotificationTexts() {
    }

    static Text of(NotificationKind kind, BookingFacts b) {
        String span = time(b.start()) + "–" + time(b.end());
        Text text = switch (kind) {
            case REMINDER_START -> new Text(
                    "Deine Buchung beginnt um " + time(b.start()),
                    b.roomName() + ", " + span + ". Check-in bis " + time(b.checkinDeadline())
                            + ", sonst wird der Raum freigegeben.",
                    "/buchungen");
            case REMINDER_DEADLINE -> new Text(
                    "Check-in nur noch bis " + time(b.checkinDeadline()),
                    b.roomName() + ", " + span + ". Ohne Check-in wird der Raum um " + time(b.checkinDeadline())
                            + " freigegeben.",
                    "/buchungen?ansicht=aktuell");
            case RELEASED -> new Text(
                    "Buchung freigegeben",
                    "Kein Check-in bis " + time(b.checkinDeadline()) + ": " + b.roomName() + " (" + span
                            + ") ist wieder für alle frei.",
                    "/raeume/" + b.roomId());
            case ENDED -> b.keybox()
                    ? new Text(
                            "Schlüssel zurücklegen",
                            "Deine Buchung in " + b.roomName() + " ist um " + time(b.end())
                                    + " zu Ende. Bitte leg den Schlüssel zurück in die Schlüsselbox."
                                    + (blank(b.keyPickupInfo()) ? "" : " " + b.keyPickupInfo().trim()),
                            "/buchungen?ansicht=vergangen")
                    : new Text(
                            "Buchung beendet",
                            b.roomName() + ", " + span + ". Der Raum ist wieder frei.",
                            "/buchungen?ansicht=vergangen");
            case CANCELLED -> new Text(
                    "Buchung storniert",
                    "Die Verwaltung hat deine Buchung " + b.roomName() + " am " + day(b.start()) + ", " + span
                            + " storniert.",
                    "/buchungen?ansicht=vergangen");
        };
        return new Text(cut(text.title(), MAX_TITLE), cut(text.body(), MAX_BODY), text.url());
    }

    static String time(Instant instant) {
        return TIME.format(instant.atZone(MCI_ZONE));
    }

    private static String day(Instant instant) {
        return DAY.format(instant.atZone(MCI_ZONE));
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private static String cut(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max - 1) + "…";
    }
}
