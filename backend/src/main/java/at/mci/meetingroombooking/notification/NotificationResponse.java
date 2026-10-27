package at.mci.meetingroombooking.notification;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/** Ein Eintrag der In-App-Liste; derselbe Inhalt wie die Push-Nachricht. */
public record NotificationResponse(
        Long id,
        NotificationKind kind,
        String title,
        String body,
        @Schema(description = "Pfad in der App, z. B. /buchungen?ansicht=aktuell oder /raeume/12")
        String url,
        Long bookingId,
        Instant createdAt,
        boolean read) {

    static NotificationResponse of(Notification notification) {
        return new NotificationResponse(notification.getId(), notification.getKind(), notification.getTitle(),
                notification.getBody(), notification.getUrl(), notification.getBookingId(),
                notification.getCreatedAt(), notification.getReadAt() != null);
    }
}
