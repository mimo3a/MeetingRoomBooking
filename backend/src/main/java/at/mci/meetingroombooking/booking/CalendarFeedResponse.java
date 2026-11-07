package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Kalender-Abo der angemeldeten Person (ohne Link: den gibt es nur beim Erstellen); Zeiten in UTC")
public record CalendarFeedResponse(
        @Schema(description = "Es gibt einen gültigen Link", example = "true") boolean active,
        @Schema(description = "Link erstellt bzw. zuletzt ersetzt", example = "2026-11-07T09:00:00Z") Instant createdAt,
        @Schema(description = "Zuletzt von einer Kalender-App abgeholt; leer bis zum ersten Abruf",
                example = "2026-11-07T10:42:00Z") Instant lastUsedAt) {
}
