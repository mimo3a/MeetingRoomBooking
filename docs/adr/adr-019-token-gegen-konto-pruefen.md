# ADR-019: Jedes Login-Token gegen den Stand des Kontos prüfen

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 07.11.2026
- **Story:** INT-14 (Nutzerverwaltung durch Admin und Passwort ändern)
- **Entschieden von:** vorgeschlagen von Julian (mit Claude Code), Teamentscheid offen

## Kontext

Das Login-Token ist ein JWT (HS256), 12 Stunden gültig, ohne Refresh-Token; das Backend ist
zustandslos und liest die Rolle aus dem Claim `role` (ADR-008, INT-12). INT-14 verlangt, dass
deaktivierte Nutzer sich nicht anmelden können. Der Login lehnte sie schon ab; ein noch gültiges
Token galt aber weiter: Nur Buchen und Stornieren prüften `active` in der Datenbank, alles andere
(eigene Buchungen, Raumsuche, der ganze Admin-Bereich) ging bis zum Ablauf des Tokens durch.
Dasselbe gälte für eine entzogene Admin-Rolle und für ein geändertes Passwort (andere Geräte blieben
angemeldet). Die Raumsichtbarkeit für Studierende liest die Rolle direkt aus dem Token
(`FacilityController`, `TimelineController`, `DeviceController`).

## Entscheidung

Der `JwtDecoder` prüft nach Signatur und Ablauf zusätzlich das Konto (`AccountTokenValidator`): Es
muss das Konto geben, es muss aktiv sein, seine Rolle muss dem Claim `role` entsprechen, der
Fingerabdruck seines Passwort-Hashes dem neuen Claim `pwv` (`PasswordStamp`, 16 Zeichen aus SHA-256
über den BCrypt-Hash) und sein Sitzungsstand dem neuen Claim `sv` (Spalte
`app_user.session_version`, Migration V8). Den Sitzungsstand zählt jede Änderung hoch, die Sitzungen
beendet: Deaktivieren, Aktivieren, neue Rolle, neues Passwort durch den Admin oder die Person
selbst. Sonst antwortet die API mit 401, und die App meldet ab. Eine neue Rolle gilt damit sofort,
über eine neue Anmeldung; die Prüfungen, die die Rolle aus dem Token lesen, bleiben unverändert
richtig. `POST /me/password` gibt ein neues Token zurück, alle anderen enden. Den Stand eines
Kontos merkt sich jede Instanz 30 s (`AccountLookup.MAX_AGE`) und vergisst ihn nach einer eigenen
Änderung nach dem Commit; passt ein Token nicht zum gemerkten Stand, wird vor dem Ablehnen frisch
gelesen. Eine Abfrage, die während einer solchen Änderung lief, merkt sich ihr Ergebnis nicht.

Nachtrag (07.11., Prüfung): Die erste Fassung kam ohne Sitzungsstand aus. Dann wurde ein Token nach
dem Wiederaktivieren wieder gültig, ebenso nach einer Rolle hin und zurück (USER, STUDENT, USER),
weil Status und Rolle wieder passten. „Die Anmeldung endet sofort“ stimmte so nur bis zum
Wiederaktivieren; gerade nach einem verlorenen Gerät wäre das Token aber wieder gültig gewesen.
`pwv` bleibt, weil es auch ein Passwort erkennt, das außerhalb der App geändert wurde (SQL,
späteres Werkzeug).

## Alternativen

| Alternative                               | Warum nicht                                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Nichts tun, Token läuft nach 12 h ab      | Ein deaktiviertes Konto oder ein entzogener Admin hätte bis zu 12 h weiter Zugriff, ein gestohlenes Token trotz neuem Passwort. |
| `active` in jedem Fach-Service prüfen     | Wie bisher bei Buchen und Stornieren; jede neue Stelle müsste daran denken. Einschätzung: vergisst man früher oder später.      |
| Rolle immer aus der Datenbank statt Token | Drei Controller müssten umgebaut werden; die Rolle im Token wäre dann bedeutungslos. Einschätzung: mehr Umbau, gleicher Nutzen. |
| Sperrliste einzelner Tokens               | Braucht eine Tabelle mit Ablauf und Pflege; der Sitzungsstand beendet alle Tokens eines Kontos mit einer Zahl.                  |
| Nur Status, Rolle und `pwv` (ohne `sv`)   | Erste Fassung: Nach dem Wiederaktivieren oder einer Rolle hin und zurück galt ein altes Token wieder (Prüfung zu INT-14).       |
| Aktivieren nur mit neuem Passwort         | Ändert `pwv` ohne Spalte, zwingt aber bei jedem Aktivieren ein neues Passwort weiterzugeben; die Rolle hin und zurück bliebe.   |
| Kurze Tokens mit Refresh-Token            | Größerer Umbau von Login und Frontend (ADR-012); Lebensdauer der Sitzung ist ohnehin offen (Bug INT-72).                        |

## Konsequenzen

- **Positiv:** Deaktivieren, neue Rolle und neues Passwort wirken sofort und endgültig, ohne dass
  Fach-Services daran denken müssen.
- **Negativ:** Eine Abfrage pro Konto und Instanz alle 30 s (Primärschlüssel). Mit mehreren
  Instanzen wirkt eine Änderung auf den anderen erst nach bis zu 30 s. Tokens von vor dieser
  Änderung haben weder `pwv` noch `sv` und gelten nach dem Einspielen nicht mehr (alle melden sich
  einmal neu an). Wer seine Rolle verliert, wird ohne eigene Meldung abgemeldet („Sitzung
  abgelaufen“). Eine Spalte mehr (V8); V7 ist für INT-41 reserviert, deshalb INT-41 vor INT-14
  mergen, sonst lehnt Flyway V7 auf Datenbanken ab, die V8 schon haben (lokal dann
  `docker compose down -v`).
- **Umgesetzt:** `identity/AccountTokenValidator.java`, `AccountLookup.java`, `PasswordStamp.java`,
  `User.endSessions`, `AuthService.issue`, `config/JwtConfig.jwtDecoder`,
  `db/migration/V8__app_user_session_version.sql`; Tests `AccountTokenValidatorTest`,
  `AccountLookupTest` (auch das Vergessen erst nach dem Commit), `UserWebLayerTest` (auch ein
  abgelaufenes Token), `UserAdminIntegrationTest` (ohne Docker nicht gelaufen). Ersatz-Backend:
  `frontend/e2e/fake-api/server.cjs` (`userFromToken`), `users.cjs` (`sessionVersion`).
- **Offen:** Teamentscheid; Lebensdauer der Sitzung (INT-72).

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [CLAUDE.md](../../CLAUDE.md), Abschnitte „Tech-Stack“ (Auth), „Rollenmodell“, „Offene Fragen“
- [ADR-008](adr-008-eigene-benutzertabelle.md), [ADR-012](adr-012-token-sessionstorage.md)
- [TASKS.md](../../TASKS.md), INT-12, INT-14
- Linear [INT-14](https://linear.app/integratives-gesamtprojekt/issue/INT-14)
- Code: `backend/src/main/java/at/mci/meetingroombooking/identity/`
