/**
 * Regeln für neue Passwörter wie `identity/PasswordPolicy` im Backend (INT-14), damit Fehler schon
 * vor dem Absenden am Feld stehen. Die Texte sind dieselben; das Backend prüft trotzdem selbst.
 * Länge statt Zusammensetzung (NIST SP 800-63B): mindestens 10 Zeichen, keine Pflicht zu Ziffern
 * oder Sonderzeichen; höchstens 72 Byte, weil BCrypt nicht mehr liest; nicht die E-Mail-Adresse
 * und nicht ihr Teil vor dem @.
 */

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_BYTES = 72;

/** Was an einem neuen Passwort nicht passt, als Satz für das Feld; `undefined`, wenn es passt. */
export function passwordProblem(password: string, email?: string): string | undefined {
  if (!password.trim()) return 'Gib ein Passwort ein.';
  // Zeichen, nicht UTF-16-Einheiten: ein Emoji zählt einmal, wie `codePointCount` im Backend
  if ([...password].length < PASSWORD_MIN_LENGTH) {
    return `Mindestens ${PASSWORD_MIN_LENGTH} Zeichen.`;
  }
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return `Zu lang: höchstens ${PASSWORD_MAX_BYTES} Zeichen, Umlaute und Sonderzeichen zählen mehrfach.`;
  }
  if (email && isEmailOrLocalPart(password, email)) {
    return 'Darf nicht die E-Mail-Adresse sein, auch nicht der Teil vor dem @.';
  }
  return undefined;
}

function isEmailOrLocalPart(password: string, email: string): boolean {
  const candidate = password.trim().toLowerCase();
  const address = email.trim().toLowerCase();
  const at = address.indexOf('@');
  return candidate === address || (at > 0 && candidate === address.slice(0, at));
}

/** Zeichen für Vorschläge: ohne solche, die man beim Vorlesen verwechselt (0/O, 1/l/I). */
const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Ein zufälliges Startpasswort für ein neues Konto: vier Gruppen zu vier Zeichen mit Bindestrich
 * („k7Qm-xP3a-…“), leicht vorzulesen und weiterzugeben, rund 93 Bit Zufall
 * (`crypto.getRandomValues`, ohne Verzerrung durch Modulo).
 */
export function suggestPassword(): string {
  const chars: string[] = [];
  const limit = 256 - (256 % ALPHABET.length);
  while (chars.length < 16) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    for (const byte of bytes) {
      if (byte < limit && chars.length < 16) chars.push(ALPHABET[byte % ALPHABET.length]!);
    }
  }
  return [0, 4, 8, 12].map((start) => chars.slice(start, start + 4).join('')).join('-');
}
