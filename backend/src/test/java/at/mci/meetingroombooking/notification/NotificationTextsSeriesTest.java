package at.mci.meetingroombooking.notification;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.notification.NotificationTexts.SeriesFacts;
import at.mci.meetingroombooking.notification.NotificationTexts.Text;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Hinweis „Serie storniert“ (INT-93, docs/serienbuchungen.md 2.9): Wortlaut beim Auto-Storno und bei der Verwaltung,
 * Rhythmus als Wort, Uhrzeit des ersten Termins in Wien (auch nach der Zeitumstellung), Einzahl bei einem Termin.
 */
class NotificationTextsSeriesTest {

    /** Dienstag, 10. November 2026, 10:00 bis 11:00 in Wien. */
    private static final Instant FIRST = Instant.parse("2026-11-10T09:00:00Z");
    private static final Instant TUESDAY_24 = Instant.parse("2026-11-24T09:00:00Z");

    private static SeriesFacts series(String rhythm, Instant firstStart, int minutes) {
        return new SeriesFacts(7, 2, "I-0.12 Besprechung", rhythm, firstStart, minutes);
    }

    @Test
    void autoCancelNamesTheRoomRhythmTimeDayAndCount() {
        Text text = NotificationTexts.seriesCancelled(series("WEEKLY", FIRST, 60), true, 12, TUESDAY_24);

        assertThat(text.title()).isEqualTo("Serie storniert");
        assertThat(text.body()).isEqualTo("Zweimal hintereinander kein Check-in: Deine Serie in I-0.12 Besprechung "
                + "(dienstags, 10:00–11:00) ist ab Dienstag, 24. November storniert, 12 Termine sind wieder frei.");
        assertThat(text.url()).isEqualTo("/buchungen?ansicht=vergangen");
    }

    @Test
    void oneOccurrenceIsSingular() {
        assertThat(NotificationTexts.seriesCancelled(series("BIWEEKLY", FIRST, 90), true, 1, TUESDAY_24).body())
                .isEqualTo("Zweimal hintereinander kein Check-in: Deine Serie in I-0.12 Besprechung "
                        + "(jeden zweiten Dienstag, 10:00–11:30) ist ab Dienstag, 24. November storniert, "
                        + "1 Termin ist wieder frei.");
        assertThat(NotificationTexts.seriesCancelled(series("WEEKLY", FIRST, 60), false, 1, TUESDAY_24).body())
                .endsWith("storniert (1 Termin).");
    }

    @Test
    void administrationCancellingSaysSo() {
        Text text = NotificationTexts.seriesCancelled(series("WEEKLY", FIRST, 60), false, 3, TUESDAY_24);

        assertThat(text.title()).isEqualTo("Serie storniert");
        assertThat(text.body()).isEqualTo("Die Verwaltung hat deine Serie in I-0.12 Besprechung (dienstags, "
                + "10:00–11:00) ab Dienstag, 24. November storniert (3 Termine).");
    }

    @Test
    void timesAreViennaTimesOfTheFirstOccurrence() {
        // 20.10.2026 10:00 Sommerzeit (08:00Z); storniert ab dem 3.11., schon Winterzeit (09:00Z): weiter 10:00
        Text text = NotificationTexts.seriesCancelled(series("WEEKLY", Instant.parse("2026-10-20T08:00:00Z"), 60),
                true, 2, Instant.parse("2026-11-03T09:00:00Z"));

        assertThat(text.body()).contains("(dienstags, 10:00–11:00) ist ab Dienstag, 3. November storniert");
    }

    @Test
    void everyWeekdayAsAdverbAndEveryOtherWeekAsPhrase() {
        List<String> weekly = new ArrayList<>();
        List<String> biweekly = new ArrayList<>();
        // Montag, 9. November 2026, bis Sonntag, 15. November
        for (int day = 9; day <= 15; day++) {
            Instant start = LocalDate.of(2026, 11, day).atTime(10, 0).atZone(NotificationTexts.MCI_ZONE).toInstant();
            weekly.add(NotificationTexts.rhythm("WEEKLY", start));
            biweekly.add(NotificationTexts.rhythm("BIWEEKLY", start));
        }

        assertThat(weekly).containsExactly("montags", "dienstags", "mittwochs", "donnerstags", "freitags",
                "samstags", "sonntags");
        assertThat(biweekly).containsExactly("jeden zweiten Montag", "jeden zweiten Dienstag",
                "jeden zweiten Mittwoch", "jeden zweiten Donnerstag", "jeden zweiten Freitag",
                "jeden zweiten Samstag", "jeden zweiten Sonntag");
        // Der Wochentag gilt in Wien: 00:30 am Mittwoch ist 23:30Z am Dienstag
        assertThat(NotificationTexts.rhythm("WEEKLY", Instant.parse("2026-11-10T23:30:00Z"))).isEqualTo("mittwochs");
    }
}
