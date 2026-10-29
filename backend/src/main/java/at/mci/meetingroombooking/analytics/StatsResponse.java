package at.mci.meetingroombooking.analytics;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Statistik eines Zeitraums, nur aggregiert, ohne Personendaten (INT-39). Stunden mit zwei, Prozent mit einer
 * Nachkommastelle; {@code null} heißt „nicht berechenbar“ (keine Öffnungszeit bzw. keine entschiedene Buchung).
 *
 * <p>Gezählt werden Buchungen mit Beginn im Zeitraum außer CANCELLED. Als No-Show (Ghost) zählen RELEASED und
 * RESERVED mit abgelaufener Check-in-Frist; „entschieden“ sind zusätzlich CHECKED_IN und COMPLETED.
 */
public record StatsResponse(
        @Schema(description = "Erster Tag (Europe/Vienna)") LocalDate fromDate,
        @Schema(description = "Letzter Tag inklusive (Europe/Vienna)") LocalDate toDate,
        @Schema(description = "Beginn des ausgewerteten Zeitraums (UTC)") Instant from,
        @Schema(description = "Ende des ausgewerteten Zeitraums (UTC), höchstens jetzt") Instant to,
        Granularity granularity,
        @Schema(description = "Gebäudefilter, sonst null") Long buildingId,
        @Schema(description = "Name des gefilterten Gebäudes, sonst null") String buildingName,
        Summary summary,
        @Schema(description = "Alle ausgewerteten Räume, nach Gebäude und Name") List<RoomStats> rooms,
        @Schema(description = "Höchstens 5 Räume mit der höchsten Auslastung") List<RoomStats> top,
        @Schema(description = "Höchstens 5 Räume mit der niedrigsten Auslastung") List<RoomStats> flop,
        @Schema(description = "Buchungen pro Zeiteinheit, lückenlos") List<Bucket> series,
        @Schema(description = "Stoßzeiten: 7 × 24 Zellen, Montag 0 Uhr zuerst") List<HeatmapCell> heatmap) {

    public record Summary(
            @Schema(description = "Ausgewertete Räume") int rooms,
            @Schema(description = "Buchungen mit Beginn im Zeitraum, ohne CANCELLED") long bookings,
            @Schema(description = "Summe der gebuchten Dauer dieser Buchungen") double bookedHours,
            @Schema(description = "Durchschnittliche gebuchte Dauer in Minuten") Double averageDurationMinutes,
            @Schema(description = "Buchungen ohne Check-in (RELEASED oder Frist abgelaufen)") long noShows,
            @Schema(description = "Buchungen, deren Check-in entschieden ist (No-Show, CHECKED_IN, COMPLETED)")
            long decided,
            @Schema(description = "noShows / decided in Prozent") Double ghostRatePercent,
            @Schema(description = "Öffnungszeit aller Räume im Zeitraum") double openHours,
            @Schema(description = "Belegte Zeit (Status OCCUPIED) innerhalb der Öffnungszeit") double occupiedHours,
            @Schema(description = "occupiedHours / openHours in Prozent") Double utilizationPercent,
            @Schema(description = "Gebuchte Zeit innerhalb der Öffnungszeit / openHours in Prozent")
            Double bookedPercent) {
    }

    public record RoomStats(
            long roomId,
            String roomName,
            long buildingId,
            String buildingName,
            int seats,
            @Schema(description = "false bei deaktivierten Räumen, die im Zeitraum noch Buchungen hatten")
            boolean active,
            double openHours,
            double occupiedHours,
            @Schema(description = "Auslastung: belegte Zeit in % der Öffnungszeit; null ohne Öffnungszeit")
            Double utilizationPercent,
            @Schema(description = "Gebuchte Zeit innerhalb der Öffnungszeit in % der Öffnungszeit")
            Double bookedPercent,
            long bookings,
            @Schema(description = "Volle gebuchte Dauer der Buchungen mit Beginn im Zeitraum") double bookedHours,
            long noShows,
            long decided,
            Double ghostRatePercent) {
    }

    public record Bucket(
            @Schema(description = "Erster Tag der Zeiteinheit (Europe/Vienna); kann vor fromDate liegen")
            LocalDate start,
            long bookings,
            double bookedHours) {
    }

    public record HeatmapCell(
            @Schema(description = "ISO-Wochentag, 1 = Montag … 7 = Sonntag") int weekday,
            @Schema(description = "Stunde in Ortszeit Europe/Vienna, 0–23") int hour,
            @Schema(description = "Belegte Raumstunden in dieser Zelle über den ganzen Zeitraum")
            double occupiedHours,
            @Schema(description = "Durchschnittlich gleichzeitig belegte Räume in dieser Stunde")
            double averageOccupiedRooms) {
    }
}
