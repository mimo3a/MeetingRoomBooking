package at.mci.meetingroombooking.identity;

/**
 * Ein Admin hat ein Konto deaktiviert (INT-14). Wird innerhalb der Transaktion veröffentlicht; das Package
 * {@code booking} storniert darauf die laufenden und künftigen Buchungen der Person in derselben Transaktion, damit
 * ihre Tür-PINs nicht mehr gelten und die Räume frei werden.
 *
 * @param userId  das deaktivierte Konto
 * @param actorId der Admin, der es deaktiviert hat
 */
public record UserDeactivated(Long userId, Long actorId) {
}
