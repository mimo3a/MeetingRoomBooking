package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Plan einer Serie (INT-93, docs/serienbuchungen.md 2.2) ohne Datenbank: Rhythmus, 16 Wochen, Enddatum einschließlich,
 * Wiener statt UTC-Tag und die Zeitumstellung (Herbst 25.10.2026, Frühling 28.03.2027), über die die Wanduhrzeit des
 * ersten Termins bleibt. Die gemeinsamen Fälle mit den Ersatz-Backends stehen in {@code SeriesRulesTest}.
 */
class SeriesPlanTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");

    private static Instant vienna(int year, int month, int day, int hour, int minute) {
        return LocalDate.of(year, month, day).atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private static SeriesPlan plan(Instant start, int minutes, SeriesRhythm rhythm, LocalDate until) {
        return SeriesPlan.of(start, start.plus(Duration.ofMinutes(minutes)), rhythm, until);
    }

    private static List<String> starts(SeriesPlan plan) {
        return plan.occurrences().stream().map(slot -> slot.start().toString()).toList();
    }

    @Test
    void sixteenWeeksEndOnTheDayBeforeTheSeventeenthOccurrence() {
        // Dienstag, 10. November 2026: 16 Wochen = 112 Tage mit dem ersten, also bis Montag, 1. März 2027
        LocalDate firstDay = LocalDate.of(2026, 11, 10);
        LocalDate latest = SeriesPlan.lastAllowedDay(firstDay, 16);
        assertThat(latest).isEqualTo(LocalDate.of(2027, 3, 1));

        SeriesPlan weekly = plan(vienna(2026, 11, 10, 10, 0), 60, SeriesRhythm.WEEKLY, latest);
        assertThat(weekly.count()).isEqualTo(16);
        assertThat(weekly.occurrences().get(15).start()).isEqualTo(vienna(2027, 2, 23, 10, 0));

        SeriesPlan biweekly = plan(vienna(2026, 11, 10, 10, 0), 60, SeriesRhythm.BIWEEKLY, latest);
        assertThat(biweekly.count()).isEqualTo(8);
        assertThat(biweekly.occurrences().get(1).start()).isEqualTo(vienna(2026, 11, 24, 10, 0));
        assertThat(biweekly.occurrences().get(7).start()).isEqualTo(vienna(2027, 2, 16, 10, 0));

        // Ein Tag mehr gäbe den 17. Termin
        assertThat(plan(vienna(2026, 11, 10, 10, 0), 60, SeriesRhythm.WEEKLY, latest.plusDays(1)).count())
                .isEqualTo(17);
    }

    @Test
    void untilCountsTheDayItself() {
        Instant first = vienna(2026, 11, 10, 10, 0);
        assertThat(plan(first, 60, SeriesRhythm.WEEKLY, LocalDate.of(2026, 11, 24)).count()).isEqualTo(3);
        assertThat(plan(first, 60, SeriesRhythm.WEEKLY, LocalDate.of(2026, 11, 23)).count()).isEqualTo(2);
        assertThat(plan(first, 60, SeriesRhythm.WEEKLY, LocalDate.of(2026, 11, 9)).occurrences()).isEmpty();
    }

    @Test
    void autumnTimeChangeKeepsTheWallClockTime() {
        // 25.10.2026 endet die Sommerzeit: 10:00 ist davor 08:00Z, danach 09:00Z
        SeriesPlan plan = plan(Instant.parse("2026-10-20T08:00:00Z"), 60, SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 11, 3));

        assertThat(starts(plan)).containsExactly("2026-10-20T08:00:00Z", "2026-10-27T09:00:00Z",
                "2026-11-03T09:00:00Z");
        plan.occurrences().forEach(slot -> {
            assertThat(slot.start().atZone(VIENNA).toLocalTime()).isEqualTo(LocalTime.of(10, 0));
            assertThat(Duration.between(slot.start(), slot.end())).isEqualTo(Duration.ofMinutes(60));
        });
    }

    @Test
    void springTimeChangeKeepsTheWallClockTime() {
        // 28.03.2027 beginnt die Sommerzeit: 10:00 ist davor 09:00Z, danach 08:00Z
        SeriesPlan weekly = plan(Instant.parse("2027-03-23T09:00:00Z"), 90, SeriesRhythm.WEEKLY,
                LocalDate.of(2027, 4, 6));
        assertThat(starts(weekly)).containsExactly("2027-03-23T09:00:00Z", "2027-03-30T08:00:00Z",
                "2027-04-06T08:00:00Z");
        assertThat(weekly.occurrences().get(1).end()).isEqualTo(Instant.parse("2027-03-30T09:30:00Z"));

        SeriesPlan biweekly = plan(Instant.parse("2027-03-16T09:00:00Z"), 60, SeriesRhythm.BIWEEKLY,
                LocalDate.of(2027, 4, 13));
        assertThat(starts(biweekly)).containsExactly("2027-03-16T09:00:00Z", "2027-03-30T08:00:00Z",
                "2027-04-13T08:00:00Z");
    }

    @Test
    void aMissingWallClockTimeMovesForwardAndADoubleOneTakesTheEarlierOffset() {
        // 02:30 gibt es am 28.03.2027 nicht: ZonedDateTime.of rückt um die Umstellung auf 03:30 vor
        SeriesPlan spring = plan(vienna(2027, 3, 21, 2, 30), 60, SeriesRhythm.WEEKLY, LocalDate.of(2027, 3, 28));
        assertThat(spring.occurrences().get(1).start().atZone(VIENNA).toLocalTime()).isEqualTo(LocalTime.of(3, 30));

        // 02:30 gibt es am 25.10.2026 zweimal: es gilt die frühere (noch Sommerzeit, +02:00)
        SeriesPlan autumn = plan(Instant.parse("2026-10-18T00:30:00Z"), 60, SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 10, 25));
        assertThat(autumn.occurrences().get(1).start()).isEqualTo(Instant.parse("2026-10-25T00:30:00Z"));
    }

    @Test
    void daysAreViennaCalendarDaysNotUtcDays() {
        // 00:30 in Wien am 10.11. ist 23:30Z am 9.11.
        Instant first = Instant.parse("2026-11-09T23:30:00Z");
        SeriesPlan plan = plan(first, 60, SeriesRhythm.WEEKLY, LocalDate.of(2026, 11, 17));

        assertThat(plan.firstDay()).isEqualTo(LocalDate.of(2026, 11, 10));
        assertThat(starts(plan)).containsExactly("2026-11-09T23:30:00Z", "2026-11-16T23:30:00Z");
        assertThat(plan(first, 60, SeriesRhythm.WEEKLY, LocalDate.of(2026, 11, 16)).count()).isEqualTo(1);
    }

    @Test
    void numberAndCountComeFromThePlanIncludingSkippedOccurrences() {
        SeriesPlan plan = plan(vienna(2026, 11, 10, 10, 0), 60, SeriesRhythm.BIWEEKLY, LocalDate.of(2026, 12, 22));

        assertThat(plan.count()).isEqualTo(4);
        assertThat(plan.numberOf(vienna(2026, 11, 10, 10, 0))).isEqualTo(1);
        assertThat(plan.numberOf(vienna(2026, 12, 8, 10, 0))).isEqualTo(3);
        assertThat(plan.numberOf(vienna(2026, 12, 22, 10, 0))).isEqualTo(4);
        // Kein Termin des Plans: eine Woche dazwischen, eine andere Uhrzeit
        assertThat(plan.numberOf(vienna(2026, 11, 17, 10, 0))).isZero();
        assertThat(plan.numberOf(vienna(2026, 11, 24, 10, 15))).isZero();
    }

    @Test
    void theFirstOccurrenceIsExactlyTheRequestedOne() {
        Instant start = Instant.parse("2026-11-10T09:00:00Z");
        SeriesPlan plan = SeriesPlan.of(start, Instant.parse("2026-11-10T10:45:00Z"), SeriesRhythm.WEEKLY,
                LocalDate.of(2026, 11, 17));

        assertThat(plan.occurrences().get(0)).isEqualTo(new TimeSlot(start, Instant.parse("2026-11-10T10:45:00Z")));
        assertThat(plan.duration()).isEqualTo(Duration.ofMinutes(105));
    }
}
