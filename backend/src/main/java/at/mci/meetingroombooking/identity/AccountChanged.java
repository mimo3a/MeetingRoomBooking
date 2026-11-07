package at.mci.meetingroombooking.identity;

/**
 * Rolle, Aktiv-Status oder Passwort eines Kontos hat sich geändert (INT-14). Nach dem Commit vergisst
 * {@link AccountLookup} den gemerkten Stand, damit ältere Tokens auf dieser Instanz sofort nicht mehr gelten.
 */
public record AccountChanged(Long userId) {
}
