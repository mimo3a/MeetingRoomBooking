package at.mci.meetingroombooking.analytics;

import at.mci.meetingroombooking.analytics.StatsResponse.Bucket;
import at.mci.meetingroombooking.analytics.StatsResponse.HeatmapCell;
import at.mci.meetingroombooking.analytics.StatsResponse.RoomStats;
import at.mci.meetingroombooking.analytics.StatsResponse.Summary;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * CSV für Excel mit deutschem Gebietsschema (INT-39): eine Datei mit Abschnitten untereinander (Kennzahlen, Räume,
 * Top 5, Flop 5, Zeitreihe, Stoßzeiten), Trennzeichen {@code ;}, Dezimalkomma, UTF-8 mit BOM, Zeilenende CRLF.
 * Leere Zelle = nicht berechenbar. Text, der mit {@code = + - @} beginnt, bekommt ein {@code '} davor, damit Excel
 * ihn nicht als Formel ausführt (Raumnamen pflegt der Admin frei).
 */
final class StatsCsv {

    private static final String BOM = "﻿";
    private static final String SEP = ";";
    private static final String EOL = "\r\n";

    private StatsCsv() {
    }

    static String write(StatsResponse stats) {
        StringBuilder csv = new StringBuilder(BOM);
        row(csv, "Statistik Meetingräume");
        row(csv, "Von", stats.fromDate(), "Bis", stats.toDate(), "Zeiteinheit", unitName(stats.granularity()),
                "Gebäude", stats.buildingName() == null ? "alle" : stats.buildingName());
        csv.append(EOL);

        Summary s = stats.summary();
        row(csv, "Kennzahlen");
        row(csv, "Kennzahl", "Wert");
        row(csv, "Räume", s.rooms());
        row(csv, "Buchungen (ohne Stornos)", s.bookings());
        row(csv, "Gebuchte Stunden", s.bookedHours());
        row(csv, "Ø Buchungsdauer (Minuten)", s.averageDurationMinutes());
        row(csv, "No-Shows (ohne Check-in freigegeben)", s.noShows());
        row(csv, "Entschiedene Buchungen", s.decided());
        row(csv, "Ghost-Rate %", s.ghostRatePercent());
        row(csv, "Öffnungsstunden", s.openHours());
        row(csv, "Belegte Stunden", s.occupiedHours());
        row(csv, "Auslastung %", s.utilizationPercent());
        row(csv, "Gebucht %", s.bookedPercent());
        csv.append(EOL);

        rooms(csv, "Räume", stats.rooms());
        csv.append(EOL);
        rooms(csv, "Top 5 (höchste Auslastung)", stats.top());
        csv.append(EOL);
        rooms(csv, "Flop 5 (niedrigste Auslastung)", stats.flop());
        csv.append(EOL);

        row(csv, "Buchungen pro " + unitName(stats.granularity()));
        row(csv, "Beginn", "Buchungen", "Gebuchte Stunden");
        for (Bucket bucket : stats.series()) {
            row(csv, bucket.start(), bucket.bookings(), bucket.bookedHours());
        }
        csv.append(EOL);

        row(csv, "Stoßzeiten (belegte Zeit, Ortszeit Europe/Vienna)");
        row(csv, "Wochentag", "Stunde", "Belegte Stunden", "Ø belegte Räume");
        for (HeatmapCell cell : stats.heatmap()) {
            row(csv, DayOfWeek.of(cell.weekday()).getDisplayName(TextStyle.FULL, Locale.GERMAN),
                    "%02d:00".formatted(cell.hour()), cell.occupiedHours(), cell.averageOccupiedRooms());
        }
        return csv.toString();
    }

    private static void rooms(StringBuilder csv, String title, List<RoomStats> rooms) {
        row(csv, title);
        row(csv, "Raum-ID", "Raum", "Gebäude", "Plätze", "Aktiv", "Öffnungsstunden", "Belegte Stunden",
                "Auslastung %", "Gebucht %", "Buchungen", "Gebuchte Stunden", "No-Shows", "Entschieden",
                "Ghost-Rate %");
        for (RoomStats room : rooms) {
            row(csv, room.roomId(), room.roomName(), room.buildingName(), room.seats(), room.active() ? "ja" : "nein",
                    room.openHours(), room.occupiedHours(), room.utilizationPercent(), room.bookedPercent(),
                    room.bookings(), room.bookedHours(), room.noShows(), room.decided(), room.ghostRatePercent());
        }
    }

    private static String unitName(Granularity granularity) {
        return switch (granularity) {
            case DAY -> "Tag";
            case WEEK -> "Woche";
            case MONTH -> "Monat";
        };
    }

    private static void row(StringBuilder csv, Object... cells) {
        csv.append(Stream.of(cells).map(StatsCsv::cell).collect(Collectors.joining(SEP))).append(EOL);
    }

    static String cell(Object value) {
        if (value == null) {
            return "";
        }
        if (value instanceof Double number) {
            return BigDecimal.valueOf(number).stripTrailingZeros().toPlainString().replace('.', ',');
        }
        if (value instanceof Number) {
            return value.toString();
        }
        String text = value.toString();
        if (!text.isEmpty() && "=+-@\t\r".indexOf(text.charAt(0)) >= 0) {
            text = "'" + text;
        }
        if (text.contains(SEP) || text.contains("\"") || text.contains("\n") || text.contains("\r")) {
            text = "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return text;
    }
}
