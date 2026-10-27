/**
 * Benachrichtigungen (INT-33): Web Push mit VAPID ({@code NotificationService.send}, {@code WebPushClient}),
 * Push-Subscriptions pro Gerät ({@code /api/v1/push}), Erinnerungs-Job ({@code ReminderService}), Hinweise auf
 * Buchungsereignisse ({@code BookingNotificationListener}) und die In-App-Liste ({@code /api/v1/notifications}).
 * Jede Nachricht zu einer Buchung geht höchstens einmal raus (Marker an der Buchung, {@code BookingNotifier}).
 * E-Mail gibt es noch nicht.
 */
package at.mci.meetingroombooking.notification;
