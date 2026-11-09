package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Neuer Link für das Kalender-Abo. Er steht nur in dieser Antwort; gespeichert ist nur ein Hash.")
public record CalendarFeedCreatedResponse(
        @Schema(description = "Abo-Adresse für Outlook, Google und Apple Kalender; geheim halten",
                example = "https://raumbuchung.example.org/api/v1/bookings/me.ics?token=…") String url,
        @Schema(example = "2026-11-07T09:00:00Z") Instant createdAt) {
}
