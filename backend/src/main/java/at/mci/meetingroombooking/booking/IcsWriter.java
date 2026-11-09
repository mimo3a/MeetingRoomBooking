package at.mci.meetingroombooking.booking;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Schreibt iCalendar nach RFC 5545 ohne Bibliothek (INT-41; der Build läuft offline, und es sind nur wenige Regeln):
 * Zeilen enden mit CRLF und werden nach 75 Oktetten gefaltet (die Folgezeile beginnt mit einem Leerzeichen, ein
 * UTF-8-Zeichen wird nie zerteilt), Texte sind geschützt ({@code \\}, {@code \;}, {@code \,}, {@code \n}).
 *
 * <p>Zeiten: Die Datenbank speichert UTC. Beginn und Ende stehen als Wiener Ortszeit mit {@code TZID=Europe/Vienna}
 * und eigener {@code VTIMEZONE}, damit der Termin auch nach einer Zeitumstellung richtig steht; {@code DTSTAMP} und
 * {@code CREATED} stehen in UTC ({@code Z}). Liegt ein Zeitpunkt in der doppelten Stunde der Umstellung im Oktober
 * (02:00 bis 03:00 gibt es zweimal) und ist es die zweite, stehen Beginn und Ende in UTC: Mit {@code TZID} meint
 * RFC 5545 bei einer doppelten Uhrzeit immer die erste.
 */
final class IcsWriter {

    static final String CRLF = "\r\n";
    /** Höchstlänge einer Zeile in Oktetten, ohne CRLF (RFC 5545, 3.1). */
    static final int MAX_OCTETS = 75;
    static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    static final String TZID = "Europe/Vienna";
    static final String PRODID = "-//MCI Raumbuchung//Buchungen//DE";

    private static final DateTimeFormatter LOCAL = DateTimeFormatter.ofPattern("uuuuMMdd'T'HHmmss");
    private static final DateTimeFormatter UTC = DateTimeFormatter.ofPattern("uuuuMMdd'T'HHmmss'Z'")
            .withZone(ZoneOffset.UTC);

    /**
     * Zeitzone Wien mit den Regeln der EU seit 1996: Sommerzeit ab dem letzten Sonntag im März um 02:00, Winterzeit
     * ab dem letzten Sonntag im Oktober um 03:00 (Ortszeit). {@code IcsWriterTest} prüft die Regel gegen die
     * Zeitzonendaten der JVM.
     */
    static final List<String> VTIMEZONE = List.of(
            "BEGIN:VTIMEZONE",
            "TZID:" + TZID,
            "X-LIC-LOCATION:" + TZID,
            "BEGIN:DAYLIGHT",
            "TZNAME:CEST",
            "TZOFFSETFROM:+0100",
            "TZOFFSETTO:+0200",
            "DTSTART:19700329T020000",
            "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
            "END:DAYLIGHT",
            "BEGIN:STANDARD",
            "TZNAME:CET",
            "TZOFFSETFROM:+0200",
            "TZOFFSETTO:+0100",
            "DTSTART:19701025T030000",
            "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
            "END:STANDARD",
            "END:VTIMEZONE");

    /**
     * Kopf eines Kalenders.
     *
     * @param name Name des Kalenders für ein Abo ({@code NAME}, {@code X-WR-CALNAME}) mit Aktualisierungs-Hinweis;
     *     {@code null} für eine einzelne Datei zum Importieren (sonst legt Apple Kalender beim Import einen neuen
     *     Kalender mit diesem Namen an)
     * @param description Beschreibung des Abos, nur mit {@code name}
     * @param stamp Zeitpunkt der Erzeugung ({@code DTSTAMP} jedes Termins)
     */
    record Header(String name, String description, Instant stamp) {
    }

    /** Wie oft eine Kalender-App das Abo neu holen soll (Google hält sich nicht daran, Apple und Outlook schon). */
    static final String REFRESH = "PT1H";

    private IcsWriter() {
    }

    static String write(Header header, List<IcsEvent> events) {
        StringBuilder out = new StringBuilder();
        line(out, "BEGIN:VCALENDAR");
        line(out, "VERSION:2.0");
        line(out, "PRODID:" + PRODID);
        line(out, "CALSCALE:GREGORIAN");
        line(out, "METHOD:PUBLISH");
        if (header.name() != null) {
            line(out, "NAME:" + text(header.name()));
            line(out, "X-WR-CALNAME:" + text(header.name()));
            if (header.description() != null) {
                line(out, "X-WR-CALDESC:" + text(header.description()));
            }
            line(out, "X-WR-TIMEZONE:" + TZID);
            line(out, "REFRESH-INTERVAL;VALUE=DURATION:" + REFRESH);
            line(out, "X-PUBLISHED-TTL:" + REFRESH);
        }
        // Immer dabei: auch ein Abo ohne Buchungen braucht mindestens eine Komponente (RFC 5545, 3.6)
        VTIMEZONE.forEach(zoneLine -> line(out, zoneLine));
        for (IcsEvent event : events) {
            event(out, event, header.stamp());
        }
        line(out, "END:VCALENDAR");
        return out.toString();
    }

    private static void event(StringBuilder out, IcsEvent event, Instant stamp) {
        line(out, "BEGIN:VEVENT");
        line(out, "UID:" + text(event.uid()));
        line(out, "DTSTAMP:" + utc(stamp));
        if (event.created() != null) {
            line(out, "CREATED:" + utc(event.created()));
        }
        if (secondOccurrence(event.start()) || secondOccurrence(event.end())) {
            line(out, "DTSTART:" + utc(event.start()));
            line(out, "DTEND:" + utc(event.end()));
        } else {
            line(out, "DTSTART;TZID=" + TZID + ":" + vienna(event.start()));
            line(out, "DTEND;TZID=" + TZID + ":" + vienna(event.end()));
        }
        line(out, "SEQUENCE:" + event.sequence());
        line(out, "STATUS:" + (event.cancelled() ? "CANCELLED" : "CONFIRMED"));
        // Ein stornierter Termin blockiert in Kalendern, die ihn noch zeigen, keine Zeit mehr
        line(out, "TRANSP:" + (event.cancelled() ? "TRANSPARENT" : "OPAQUE"));
        line(out, "SUMMARY:" + text(event.summary()));
        if (event.location() != null) {
            line(out, "LOCATION:" + text(event.location()));
        }
        if (event.description() != null) {
            line(out, "DESCRIPTION:" + text(event.description()));
        }
        if (event.url() != null) {
            line(out, "URL:" + event.url());
        }
        line(out, "END:VEVENT");
    }

    /** Wiener Ortszeit ohne Zone, z. B. {@code 20261109T100000}. */
    static String vienna(Instant instant) {
        return LOCAL.format(instant.atZone(VIENNA));
    }

    /** UTC mit {@code Z}, z. B. {@code 20261109T090000Z}. */
    static String utc(Instant instant) {
        return UTC.format(instant);
    }

    /**
     * Der Zeitpunkt liegt in der zweiten der beiden gleichen Stunden bei der Umstellung auf Winterzeit; seine
     * Ortszeit allein meinte nach RFC 5545 die erste.
     */
    static boolean secondOccurrence(Instant instant) {
        ZonedDateTime local = instant.atZone(VIENNA);
        return !local.withEarlierOffsetAtOverlap().toInstant().equals(instant);
    }

    /**
     * Schützt einen Wert vom Typ TEXT: Backslash, Semikolon, Komma, Zeilenumbruch ({@code \n}); CR und andere
     * Steuerzeichen außer dem Tabulator fallen weg (RFC 5545, 3.3.11).
     */
    static String text(String value) {
        String normalized = value.replace("\r\n", "\n").replace('\r', '\n');
        StringBuilder out = new StringBuilder(normalized.length() + 8);
        for (int i = 0; i < normalized.length(); i++) {
            char c = normalized.charAt(i);
            switch (c) {
                case '\\' -> out.append("\\\\");
                case ';' -> out.append("\\;");
                case ',' -> out.append("\\,");
                case '\n' -> out.append("\\n");
                default -> {
                    if (c == '\t' || (c >= 0x20 && c != 0x7f)) {
                        out.append(c);
                    }
                }
            }
        }
        return out.toString();
    }

    /** Hängt eine Inhaltszeile an, gefaltet und mit CRLF. */
    private static void line(StringBuilder out, String content) {
        out.append(fold(content));
    }

    /**
     * Faltet eine Inhaltszeile nach höchstens 75 Oktetten (UTF-8), jede Folgezeile mit einem Leerzeichen davor (das
     * mitzählt), und schließt mit CRLF. Getrennt wird nur zwischen Zeichen, nie mitten in einem UTF-8-Zeichen. Ein
     * Zeilenumbruch im Inhalt fällt weg (die Werte sind vorher geschützt), damit er keine Zeile einschleusen kann.
     */
    static String fold(String content) {
        String line = content.replace("\r", "").replace("\n", "");
        StringBuilder out = new StringBuilder(line.length() + 8);
        int octets = 0;
        for (int i = 0; i < line.length(); ) {
            int codePoint = line.codePointAt(i);
            int length = utf8Length(codePoint);
            if (octets + length > MAX_OCTETS) {
                out.append(CRLF).append(' ');
                octets = 1;
            }
            out.appendCodePoint(codePoint);
            octets += length;
            i += Character.charCount(codePoint);
        }
        return out.append(CRLF).toString();
    }

    private static int utf8Length(int codePoint) {
        if (codePoint < 0x80) {
            return 1;
        }
        if (codePoint < 0x800) {
            return 2;
        }
        return codePoint < 0x10000 ? 3 : 4;
    }

    /** Text als UTF-8 für die Antwort ({@code text/calendar; charset=utf-8}). */
    static byte[] bytes(String calendar) {
        return calendar.getBytes(StandardCharsets.UTF_8);
    }
}
