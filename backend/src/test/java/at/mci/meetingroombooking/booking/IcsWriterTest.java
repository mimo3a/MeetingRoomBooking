package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.time.zone.ZoneOffsetTransition;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * iCalendar nach RFC 5545 (INT-41): Zeilenenden, Falten nach 75 Oktetten, Schutz von Texten, Zeiten in Wien mit
 * {@code TZID} und {@code VTIMEZONE}, auch an den Tagen der Zeitumstellung. Ohne Spring und ohne Datenbank.
 */
class IcsWriterTest {

    private static final Instant STAMP = Instant.parse("2026-11-07T09:00:00Z");

    private static IcsEvent event(Instant start, Instant end) {
        return new IcsEvent("buchung-42@raumbuchung.example.org", 0, false, start, end,
                Instant.parse("2026-11-01T08:00:00Z"), "Raumbuchung I-0.15 Projektraum",
                "I-0.15 Projektraum, Erdgeschoss, MCI I, Universitätsstraße 15, 6020 Innsbruck",
                "Zeile eins\nZeile zwei", "https://raumbuchung.example.org/buchungen");
    }

    private static String single(IcsEvent event) {
        return IcsWriter.write(new IcsWriter.Header(null, null, STAMP), List.of(event));
    }

    /** Inhaltszeilen nach dem Entfalten (CRLF + Leerzeichen fällt weg). */
    private static List<String> unfolded(String calendar) {
        return Arrays.asList(calendar.replace("\r\n ", "").split("\r\n"));
    }

    private static Instant vienna(int year, int month, int day, int hour, int minute) {
        return LocalDateTime.of(year, month, day, hour, minute).atZone(IcsWriter.VIENNA).toInstant();
    }

    @Test
    void writesCalendarWithRequiredPropertiesAndOneEvent() {
        String ics = single(event(vienna(2026, 11, 9, 10, 0), vienna(2026, 11, 9, 11, 0)));

        assertThat(unfolded(ics)).startsWith("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MCI Raumbuchung//Buchungen//DE",
                        "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VTIMEZONE")
                .endsWith("END:VEVENT", "END:VCALENDAR")
                .contains("UID:buchung-42@raumbuchung.example.org", "DTSTAMP:20261107T090000Z",
                        "CREATED:20261101T080000Z", "SEQUENCE:0", "STATUS:CONFIRMED", "TRANSP:OPAQUE",
                        "SUMMARY:Raumbuchung I-0.15 Projektraum",
                        "LOCATION:I-0.15 Projektraum\\, Erdgeschoss\\, MCI I\\, Universitätsstraße 15\\, 6020 Innsbruck",
                        "DESCRIPTION:Zeile eins\\nZeile zwei", "URL:https://raumbuchung.example.org/buchungen");
        // Eine Datei zum Importieren hat keinen Kalendernamen (Apple legte sonst einen neuen Kalender an)
        assertThat(unfolded(ics)).noneMatch(line -> line.startsWith("NAME:") || line.startsWith("X-WR-CALNAME:"));
        assertThat(ics).endsWith("END:VCALENDAR\r\n");
    }

    @Test
    void everyLineEndsWithCrlfAndIsAtMost75Octets() {
        String longText = "Schlüsselbox links neben der Tür – Code „steht“ in der App; bitte zurücklegen, danke! "
                .repeat(6) + "😀".repeat(30);
        IcsEvent event = new IcsEvent("buchung-1@x", 0, false, vienna(2026, 11, 9, 10, 0),
                vienna(2026, 11, 9, 11, 0), null, longText, longText, longText, null);

        String ics = single(event);

        assertThat(ics).doesNotContain("\n\n").doesNotContainPattern("[^\r]\n").doesNotContainPattern("\r[^\n]");
        for (String line : ics.split("\r\n")) {
            assertThat(line.getBytes(StandardCharsets.UTF_8).length).as(line).isLessThanOrEqualTo(75);
        }
        // Gefaltet und wieder entfaltet ergibt den geschützten Text unverändert, kein Zeichen ist zerteilt
        assertThat(unfolded(ics)).contains("SUMMARY:" + IcsWriter.text(longText));
        assertThat(new String(ics.getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8)).isEqualTo(ics);
    }

    @Test
    void foldsAfterExactly75OctetsAndContinuesWithASpace() {
        String content = "DESCRIPTION:" + "a".repeat(63) + "b".repeat(80);

        String folded = IcsWriter.fold(content);

        String[] lines = folded.split("\r\n");
        assertThat(lines[0]).hasSize(75).isEqualTo("DESCRIPTION:" + "a".repeat(63));
        assertThat(lines[1]).hasSize(75).startsWith(" b");
        assertThat(lines[2]).isEqualTo(" " + "b".repeat(6));
        assertThat(IcsWriter.fold("SHORT:x")).isEqualTo("SHORT:x\r\n");
    }

    @Test
    void neverSplitsAMultiByteCharacter() {
        // 74 Oktette ASCII, dann ein „ü“ (2 Oktette): es passt nicht mehr in die erste Zeile
        String content = "X".repeat(74) + "ü" + "€" + "😀";

        String[] lines = IcsWriter.fold(content).split("\r\n");

        assertThat(lines[0]).isEqualTo("X".repeat(74));
        assertThat(lines[1]).isEqualTo(" ü€😀");
    }

    @Test
    void escapesTextValues() {
        assertThat(IcsWriter.text("a,b;c\\d\ne\r\nf\rg")).isEqualTo("a\\,b\\;c\\\\d\\ne\\nf\\ng");
        // Steuerzeichen außer dem Tabulator fallen weg, Doppelpunkt und Anführungszeichen bleiben
        assertThat(IcsWriter.text("x\u0007y\tz:\"q\"\u007f")).isEqualTo("xy\tz:\"q\"");
    }

    @Test
    void aLineBreakInARawValueCannotInjectAProperty() {
        assertThat(IcsWriter.fold("URL:https://a.example\r\nATTACH:evil")).isEqualTo("URL:https://a.exampleATTACH:evil\r\n");
    }

    @Test
    void startAndEndAreViennaLocalTimeWithTzidInSummerAndWinter() {
        String summer = single(event(vienna(2026, 7, 1, 10, 0), vienna(2026, 7, 1, 11, 30)));
        String winter = single(event(vienna(2026, 12, 1, 10, 0), vienna(2026, 12, 1, 11, 30)));

        assertThat(unfolded(summer)).contains("DTSTART;TZID=Europe/Vienna:20260701T100000",
                "DTEND;TZID=Europe/Vienna:20260701T113000");
        assertThat(unfolded(winter)).contains("DTSTART;TZID=Europe/Vienna:20261201T100000",
                "DTEND;TZID=Europe/Vienna:20261201T113000");
        // In UTC wären es 08:00 bzw. 09:00: das ist der Unterschied, den die VTIMEZONE trägt
        assertThat(vienna(2026, 7, 1, 10, 0)).isEqualTo(Instant.parse("2026-07-01T08:00:00Z"));
        assertThat(vienna(2026, 12, 1, 10, 0)).isEqualTo(Instant.parse("2026-12-01T09:00:00Z"));
    }

    /** Sonntag, 29. März 2026: 02:00 springt auf 03:00. Eine Buchung am Vormittag steht in Ortszeit. */
    @Test
    void dayOfTheChangeToSummerTime() {
        Instant start = vienna(2026, 3, 29, 10, 0);
        String ics = single(event(start, vienna(2026, 3, 29, 12, 0)));

        assertThat(start).isEqualTo(Instant.parse("2026-03-29T08:00:00Z"));
        assertThat(unfolded(ics)).contains("DTSTART;TZID=Europe/Vienna:20260329T100000",
                "DTEND;TZID=Europe/Vienna:20260329T120000");
        // Über die Umstellung hinweg: 01:30 Winterzeit bis 03:30 Sommerzeit sind eine Stunde
        String night = single(event(Instant.parse("2026-03-29T00:30:00Z"), Instant.parse("2026-03-29T01:30:00Z")));
        assertThat(unfolded(night)).contains("DTSTART;TZID=Europe/Vienna:20260329T013000",
                "DTEND;TZID=Europe/Vienna:20260329T033000");
    }

    /**
     * Sonntag, 25. Oktober 2026: 03:00 springt zurück auf 02:00, 02:30 gibt es zweimal. Die erste meint RFC 5545 mit
     * TZID ohnehin; die zweite steht deshalb in UTC.
     */
    @Test
    void dayOfTheChangeToWinterTime() {
        String morning = single(event(vienna(2026, 10, 25, 10, 0), vienna(2026, 10, 25, 11, 0)));
        assertThat(unfolded(morning)).contains("DTSTART;TZID=Europe/Vienna:20261025T100000");

        Instant firstHalfPastTwo = Instant.parse("2026-10-25T00:30:00Z");
        Instant secondHalfPastTwo = Instant.parse("2026-10-25T01:30:00Z");
        assertThat(IcsWriter.vienna(firstHalfPastTwo)).isEqualTo(IcsWriter.vienna(secondHalfPastTwo))
                .isEqualTo("20261025T023000");
        assertThat(IcsWriter.secondOccurrence(firstHalfPastTwo)).isFalse();
        assertThat(IcsWriter.secondOccurrence(secondHalfPastTwo)).isTrue();

        String first = single(event(firstHalfPastTwo, Instant.parse("2026-10-25T00:45:00Z")));
        assertThat(unfolded(first)).contains("DTSTART;TZID=Europe/Vienna:20261025T023000",
                "DTEND;TZID=Europe/Vienna:20261025T024500");
        String second = single(event(secondHalfPastTwo, Instant.parse("2026-10-25T02:30:00Z")));
        assertThat(unfolded(second)).contains("DTSTART:20261025T013000Z", "DTEND:20261025T023000Z");
    }

    /** Die feste VTIMEZONE stimmt mit den Zeitzonendaten der JVM überein (letzter Sonntag im März bzw. Oktober). */
    @ParameterizedTest
    @ValueSource(ints = {2026, 2027, 2028, 2029, 2030, 2035, 2040})
    void vtimezoneRuleMatchesTheJvmTimeZoneData(int year) {
        assertThat(IcsWriter.VTIMEZONE).contains("TZID:Europe/Vienna", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200",
                "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "TZOFFSETFROM:+0200",
                "TZOFFSETTO:+0100", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU");

        LocalDate lastSundayInMarch = LocalDate.of(year, 3, 1).with(TemporalAdjusters.lastInMonth(DayOfWeek.SUNDAY));
        LocalDate lastSundayInOctober = LocalDate.of(year, 10, 1).with(TemporalAdjusters.lastInMonth(DayOfWeek.SUNDAY));
        ZoneOffsetTransition spring = IcsWriter.VIENNA.getRules()
                .nextTransition(LocalDate.of(year, 1, 1).atStartOfDay(ZoneOffset.UTC).toInstant());
        ZoneOffsetTransition autumn = IcsWriter.VIENNA.getRules().nextTransition(spring.getInstant());

        assertThat(spring.getDateTimeBefore()).isEqualTo(lastSundayInMarch.atTime(2, 0));
        assertThat(spring.getOffsetBefore()).isEqualTo(ZoneOffset.ofHours(1));
        assertThat(spring.getOffsetAfter()).isEqualTo(ZoneOffset.ofHours(2));
        assertThat(autumn.getDateTimeBefore()).isEqualTo(lastSundayInOctober.atTime(3, 0));
        assertThat(autumn.getOffsetBefore()).isEqualTo(ZoneOffset.ofHours(2));
        assertThat(autumn.getOffsetAfter()).isEqualTo(ZoneOffset.ofHours(1));
    }

    @Test
    void cancelledEventIsCancelledAndTransparent() {
        IcsEvent cancelled = new IcsEvent("buchung-7@x", 1, true, vienna(2026, 11, 9, 10, 0),
                vienna(2026, 11, 9, 11, 0), null, "Storniert: Raumbuchung I-0.15", null, null, null);

        List<String> lines = unfolded(single(cancelled));

        assertThat(lines).contains("STATUS:CANCELLED", "TRANSP:TRANSPARENT", "SEQUENCE:1");
        assertThat(lines).noneMatch(line -> line.startsWith("CREATED:") || line.startsWith("LOCATION:")
                || line.startsWith("DESCRIPTION:") || line.startsWith("URL:"));
    }

    @Test
    void feedHasNameRefreshHintAndStaysValidWithoutBookings() {
        String feed = IcsWriter.write(new IcsWriter.Header("MCI Raumbuchung", "Deine Buchungen, alle", STAMP),
                List.of());

        assertThat(unfolded(feed)).containsSubsequence("BEGIN:VCALENDAR", "METHOD:PUBLISH", "NAME:MCI Raumbuchung",
                "X-WR-CALNAME:MCI Raumbuchung", "X-WR-CALDESC:Deine Buchungen\\, alle", "X-WR-TIMEZONE:Europe/Vienna",
                "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H", "BEGIN:VTIMEZONE", "END:VTIMEZONE",
                "END:VCALENDAR");
        assertThat(feed).doesNotContain("BEGIN:VEVENT");
    }

    @Test
    void rejectsAnEventThatEndsBeforeItStarts() {
        Instant start = vienna(2026, 11, 9, 10, 0);
        assertThatThrownBy(() -> event(start, start)).isInstanceOf(IllegalArgumentException.class);
    }
}
