import { passwordProblem, suggestPassword } from '@/auth/passwordPolicy';

/** Dieselben Fälle wie `PasswordPolicyTest` im Backend (INT-14). */
describe('passwordProblem', () => {
  const email = 'lena.lehrende@mci.edu';

  it('nimmt 10 Zeichen an, 9 nicht', () => {
    expect(passwordProblem('abcdefghij', email)).toBeUndefined();
    expect(passwordProblem('abcdefghi', email)).toBe('Mindestens 10 Zeichen.');
  });

  it('verlangt keine Ziffern oder Sonderzeichen', () => {
    expect(passwordProblem('pferd batterie heftklammer', email)).toBeUndefined();
  });

  it('zählt Zeichen, nicht UTF-16-Einheiten (ein Emoji ist eines)', () => {
    expect(passwordProblem('😀'.repeat(9), email)).toBe('Mindestens 10 Zeichen.');
    expect(passwordProblem('😀'.repeat(10), email)).toBeUndefined();
  });

  it('lässt höchstens 72 Byte zu, Umlaute zählen doppelt', () => {
    expect(passwordProblem('a'.repeat(72), email)).toBeUndefined();
    expect(passwordProblem('a'.repeat(73), email)).toMatch(/^Zu lang/);
    expect(passwordProblem('ä'.repeat(36), email)).toBeUndefined();
    expect(passwordProblem('ä'.repeat(37), email)).toMatch(/^Zu lang/);
  });

  it('lehnt die E-Mail-Adresse und ihren Teil vor dem @ ab, ohne auf Groß- und Kleinschreibung zu achten', () => {
    const message = 'Darf nicht die E-Mail-Adresse sein, auch nicht der Teil vor dem @.';
    expect(passwordProblem('Lena.Lehrende@MCI.edu', email)).toBe(message);
    expect(passwordProblem(' lena.lehrende ', email)).toBe(message);
    expect(passwordProblem('lena.lehrende!', email)).toBeUndefined();
  });

  it('nennt ein leeres Passwort fehlend', () => {
    expect(passwordProblem('          ', email)).toBe('Gib ein Passwort ein.');
  });
});

describe('suggestPassword', () => {
  it('liefert vier Gruppen zu vier Zeichen ohne verwechselbare Zeichen, die die Regel erfüllen', () => {
    for (let run = 0; run < 50; run += 1) {
      const password = suggestPassword();
      expect(password).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{4}(-[a-km-zA-HJ-NP-Z2-9]{4}){3}$/);
      expect(passwordProblem(password, 'mia@mci.edu')).toBeUndefined();
    }
  });

  it('ist jedes Mal ein anderes', () => {
    const seen = new Set(Array.from({ length: 20 }, () => suggestPassword()));
    expect(seen.size).toBe(20);
  });
});
