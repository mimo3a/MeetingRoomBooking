# ADR-018: Jedes Login-Token gegen den Stand des Kontos prüfen

- **Status:** Vorgeschlagen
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
muss das Konto geben, es muss aktiv sein, seine Rolle muss dem Claim `role` entsprechen und der
Fingerabdruck seines Passwort-Hashes dem neuen Claim `pwv` (`PasswordStamp`, 16 Zeichen aus SHA-256
über den BCrypt-Hash). Sonst antwortet die API mit 401, und die App meldet ab. Eine neue Rolle gilt
damit sofort, über eine neue Anmeldung; die Prüfungen, die die Rolle aus dem Token lesen, bleiben
unverändert richtig. `POST /me/password` gibt ein neues Token zurück, alle anderen enden. Den Stand
eines Kontos merkt sich jede Instanz 30 s (`AccountLookup.MAX_AGE`) und vergisst ihn nach einer
eigenen Änderung sofort; passt ein Token nicht zum gemerkten Stand, wird vor dem Ablehnen frisch
gelesen. Keine neue Spalte, keine Migration.

## Alternativen

| Alternative                               | Warum nicht                                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Nichts tun, Token läuft nach 12 h ab      | Ein deaktiviertes Konto oder ein entzogener Admin hätte bis zu 12 h weiter Zugriff, ein gestohlenes Token trotz neuem Passwort. |
| `active` in jedem Fach-Service prüfen     | Wie bisher bei Buchen und Stornieren; jede neue Stelle müsste daran denken. Einschätzung: vergisst man früher oder später.      |
| Rolle immer aus der Datenbank statt Token | Drei Controller müssten umgebaut werden; die Rolle im Token wäre dann bedeutungslos. Einschätzung: mehr Umbau, gleicher Nutzen. |
| Sperrliste oder `token_version`-Spalte    | Braucht eine Migration (V8) und Pflege; der Fingerabdruck leistet beim Passwort dasselbe ohne Spalte.                           |
| Kurze Tokens mit Refresh-Token            | Größerer Umbau von Login und Frontend (ADR-012); Lebensdauer der Sitzung ist ohnehin offen (Bug INT-72).                        |

## Konsequenzen

- **Positiv:** Deaktivieren, neue Rolle und neues Passwort wirken sofort, ohne dass Fach-Services
  daran denken müssen. Keine Schemaänderung.
- **Negativ:** Eine Abfrage pro Konto und Instanz alle 30 s (Primärschlüssel). Mit mehreren
  Instanzen wirkt eine Änderung auf den anderen erst nach bis zu 30 s. Tokens von vor dieser
  Änderung haben kein `pwv` und gelten nach dem Einspielen nicht mehr (alle melden sich einmal neu
  an). Wer seine Rolle verliert, wird ohne eigene Meldung abgemeldet („Sitzung abgelaufen“).
- **Umgesetzt:** `identity/AccountTokenValidator.java`, `AccountLookup.java`, `PasswordStamp.java`,
  `AuthService.issue`, `config/JwtConfig.jwtDecoder`; Tests `AccountTokenValidatorTest`,
  `AccountLookupTest`, `UserWebLayerTest`, `UserAdminIntegrationTest` (ohne Docker nicht gelaufen).
  Ersatz-Backend: `frontend/e2e/fake-api/server.cjs` (`userFromToken`).
- **Offen:** Teamentscheid; Lebensdauer der Sitzung (INT-72).

## Quellen

- [CLAUDE.md](../../CLAUDE.md), Abschnitte „Tech-Stack“ (Auth), „Rollenmodell“, „Offene Fragen“
- [ADR-008](adr-008-eigene-benutzertabelle.md), [ADR-012](adr-012-token-sessionstorage.md)
- [TASKS.md](../../TASKS.md), INT-12, INT-14
- Linear [INT-14](https://linear.app/integratives-gesamtprojekt/issue/INT-14)
- Code: `backend/src/main/java/at/mci/meetingroombooking/identity/`
