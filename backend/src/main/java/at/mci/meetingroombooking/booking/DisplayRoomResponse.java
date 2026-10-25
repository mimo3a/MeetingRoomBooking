package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.RoomTimelineResponse.OpeningWindow;
import at.mci.meetingroombooking.roomstate.RoomState;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;

/**
 * Türanzeige eines Raums für die Kiosk-Seite {@code /display/{roomId}} (Tablet an der Tür). Öffentlich und
 * nur lesend, deshalb ohne jede Personendaten: keine Nutzer, keine Buchungs-IDs, kein {@code mine}, kein PIN,
 * kein Boxcode, kein Schlüsselhinweis. Alle Zeitpunkte in UTC; „heute“ ist ein Kalendertag in Europe/Vienna.
 */
@Schema(description = "Türanzeige eines Raums ohne Personendaten; alle Zeitpunkte in UTC")
public record DisplayRoomResponse(
        @Schema(example = "11") Long roomId,
        @Schema(example = "I-1.04 Meeting") String roomName,
        @Schema(example = "MCI I") String buildingName,
        @Schema(example = "1. Obergeschoss") String floorName,
        @Schema(description = "Status jetzt, berechnet wie in der Raumsuche", example = "RESERVED")
        RoomState status,
        @Schema(description = "Beginn der laufenden Buchung; null, wenn der Raum frei ist",
                example = "2026-10-19T08:00:00Z")
        Instant currentStart,
        @Schema(description = "Ende der laufenden Buchung; null, wenn der Raum frei ist",
                example = "2026-10-19T09:30:00Z")
        Instant currentEnd,
        @Schema(description = "Check-in-Frist der laufenden Reservierung; nur bei RESERVED, sonst null",
                example = "2026-10-19T08:05:00Z")
        Instant checkinDeadline,
        @Schema(description = "Beginn der nächsten Buchung nach jetzt, auch an einem späteren Tag; null, wenn "
                + "keine ansteht", example = "2026-10-19T12:00:00Z")
        Instant nextStart,
        @Schema(description = "Ende der nächsten Buchung; null, wenn keine ansteht", example = "2026-10-19T13:00:00Z")
        Instant nextEnd,
        @Schema(description = "Öffnungszeit heute; null = heute geschlossen")
        OpeningWindow openToday,
        @Schema(description = "Nächste Öffnung nach jetzt in den kommenden sieben Tagen (heute vor Beginn oder ein "
                + "späterer Tag); null, wenn keine", example = "2026-10-20T05:00:00Z")
        Instant nextOpening,
        @Schema(description = "Buchungen, die heute liegen, sortiert nach Beginn; abgelaufene Reservierungen, "
                + "stornierte und freigegebene fehlen")
        List<DisplayBooking> todayBookings,
        @Schema(description = "Zeitpunkt, zu dem die Antwort berechnet wurde", example = "2026-10-19T08:42:10Z")
        Instant generatedAt) {

    /** Belegter Zeitraum von heute, ohne ID und ohne Person: nur Zeiten und Status. */
    @Schema(description = "Belegter Zeitraum ohne Personendaten")
    public record DisplayBooking(
            @Schema(example = "2026-10-19T08:00:00Z") Instant start,
            @Schema(example = "2026-10-19T09:30:00Z") Instant end,
            @Schema(description = "RESERVED, CHECKED_IN oder COMPLETED", example = "CHECKED_IN") BookingStatus status) {
    }
}
