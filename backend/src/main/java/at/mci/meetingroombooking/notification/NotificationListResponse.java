package at.mci.meetingroombooking.notification;

import java.util.List;

/** In-App-Liste: neueste zuerst, höchstens {@link NotificationService#LIST_LIMIT}; {@code unreadCount} für die Glocke. */
public record NotificationListResponse(long unreadCount, List<NotificationResponse> items) {
}
