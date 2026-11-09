package at.mci.meetingroombooking.booking;

import java.time.Instant;
import java.util.Objects;

/**
 * Ein Termin (VEVENT) für {@link IcsWriter}, schon in Worten: Texte ungeschützt, das Schützen ({@code \,}, {@code \;},
 * {@code \n}) übernimmt der Writer. Enthält nie einen Code: weder Tür-PIN noch Boxcode (INT-41, wie bei Push).
 *
 * @param uid gleich bleibende Kennung der Buchung, damit Kalender den Termin wiedererkennen
 * @param sequence Revision: steigt, wenn sich der Termin wesentlich ändert (Ende, Storno)
 * @param cancelled {@code STATUS:CANCELLED}, abonnierte Kalender entfernen den Termin
 * @param created Zeitpunkt der Buchung, {@code null} wenn unbekannt
 * @param url Link zurück in die App, {@code null} ohne
 */
record IcsEvent(String uid, int sequence, boolean cancelled, Instant start, Instant end, Instant created,
        String summary, String location, String description, String url) {

    IcsEvent {
        Objects.requireNonNull(uid, "uid");
        Objects.requireNonNull(start, "start");
        Objects.requireNonNull(end, "end");
        Objects.requireNonNull(summary, "summary");
        if (!end.isAfter(start)) {
            throw new IllegalArgumentException("Ende muss nach dem Beginn liegen: " + start + " bis " + end);
        }
        if (sequence < 0) {
            throw new IllegalArgumentException("sequence darf nicht negativ sein");
        }
    }
}
