package at.mci.meetingroombooking.notification;

/**
 * Eine In-App-Benachrichtigung ist angelegt; nach dem Commit geht derselbe Inhalt per Push raus
 * ({@link PushDispatcher}). Innerhalb der Transaktion publiziert, damit nichts gesendet wird, was zurückgerollt ist.
 */
record NotificationCreated(Long userId, NotificationService.PushMessage message) {
}
