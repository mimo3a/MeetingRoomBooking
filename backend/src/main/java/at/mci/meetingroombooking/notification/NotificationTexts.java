package at.mci.meetingroombooking.notification;

import java.time.Duration;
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
    private static final DateTimeFormatter WEEKDAY = DateTimeFormatter.ofPattern("EEEE", Locale.GERMAN);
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

    /** Angaben zur Serie, die der Hinweis {@link NotificationKind#SERIES_CANCELLED} braucht (INT-93). */
    record SeriesFacts(long seriesId, long userId, String roomName, String rhythm, Instant firstStart,
            int durationMinutes) {
    }

    private NotificationTexts() {
    }

    static Text of(NotificationKind kind, BookingFacts b) {
        return of(kind, b, null);
    }

    /**
     * @param previousAccessType nur für {@link NotificationKind#ACCESS_CHANGED}: Zugangsart vor dem Wechsel. Der Text
     *     enthält nie einen Code (Push läuft über fremde Dienste); den gibt es nur unter „Meine Buchungen“.
     */
    static Text of(NotificationKind kind, BookingFacts b, String previousAccessType) {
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
            case ACCESS_CHANGED -> new Text(
                    "Neuer Zutritt zu " + b.roomName(),
                    accessChangedBody(b, "am " + day(b.start()) + ", " + span, previousAccessType),
                    "/buchungen");
            case SERIES_CANCELLED -> throw new IllegalArgumentException(
                    "SERIES_CANCELLED gehört zu einer Serie, siehe seriesCancelled");
        };
        return new Text(cut(text.title(), MAX_TITLE), cut(text.body(), MAX_BODY), text.url());
    }

    /**
     * Hinweis „Serie storniert“ (INT-93, docs/serienbuchungen.md 2.9), Zeiten des ersten Termins in Wien.
     *
     * @param automatic  {@code true} = Auto-Storno des Freigabe-Jobs, sonst hat die Verwaltung storniert
     * @param cancelled  Zahl der stornierten Termine
     * @param firstStart Beginn des ersten stornierten Termins
     */
    static Text seriesCancelled(SeriesFacts s, boolean automatic, int cancelled, Instant firstStart) {
        Instant firstEnd = s.firstStart().plus(Duration.ofMinutes(s.durationMinutes()));
        String plan = s.roomName() + " (" + rhythm(s.rhythm(), s.firstStart()) + ", " + time(s.firstStart()) + "–"
                + time(firstEnd) + ")";
        String body = automatic
                ? "Zweimal hintereinander kein Check-in: Deine Serie in " + plan + " ist ab " + day(firstStart)
                        + " storniert, " + (cancelled == 1 ? "1 Termin ist" : cancelled + " Termine sind")
                        + " wieder frei."
                : "Die Verwaltung hat deine Serie in " + plan + " ab " + day(firstStart) + " storniert ("
                        + (cancelled == 1 ? "1 Termin" : cancelled + " Termine") + ").";
        return new Text("Serie storniert", cut(body, MAX_BODY), "/buchungen?ansicht=vergangen");
    }

    /** „dienstags“ (jede Woche) bzw. „jeden zweiten Dienstag“ (alle 2 Wochen), Wochentag des ersten Termins in Wien. */
    static String rhythm(String rhythm, Instant firstStart) {
        String weekday = WEEKDAY.format(firstStart.atZone(MCI_ZONE));
        return "BIWEEKLY".equals(rhythm) ? "jeden zweiten " + weekday : weekday.toLowerCase(Locale.GERMAN) + "s";
    }

    private static String accessChangedBody(BookingFacts b, String when, String previousAccessType) {
        String now = switch (b.accessType()) {
            case "DIGITAL" -> b.roomName() + " hat jetzt ein Türsystem. Für deine Buchung " + when
                    + " gibt es einen PIN für die Tür, du findest ihn unter „Meine Buchungen“.";
            case "KEYBOX" -> b.roomName() + " hat jetzt eine Schlüsselbox. Den Code für deine Buchung " + when
                    + " findest du unter „Meine Buchungen“."
                    + (blank(b.keyPickupInfo()) ? "" : " " + b.keyPickupInfo().trim());
            default -> b.roomName() + " ist jetzt unversperrt. Für deine Buchung " + when
                    + " brauchst du keinen Code.";
        };
        return "DIGITAL".equals(previousAccessType) ? now + " Dein bisheriger PIN für die Tür gilt nicht mehr." : now;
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
