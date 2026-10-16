# ADR-008: Eigene Benutzertabelle statt SSO, external_id vorbereitet

- **Status:** Angenommen
- **Datum:** 04.10.2026 (in CLAUDE.md eingetragen, PR #1; das Analyse-PDF vom 03.10.2026 schlug noch Keycloak vor)
- **Story:** INT-10 (Tabelle), INT-12 (Login), INT-13 (Frontend), INT-14 (Nutzerverwaltung)
- **Entschieden von:** Team

## Kontext

Laut Projektidee meldet sich der Nutzer „mit seinen Hochschulzugangsdaten“ an (Projektidee S. 2).
Das Analyse-PDF schlug Keycloak im Docker-Compose-Stack als Identity-Provider vor, später gegen
das MCI-Login (Entra ID) tauschbar, und verwarf eine eigene Tabelle mit Passwort als „unrealistisch,
Sicherheitsrisiko“ (S. 7 F1, S. 10). Zugleich nennt es „Keycloak-Setup kostet Zeit“ als Risiko mit
dem Rückfall „Spring-Security-Testnutzer“ (S. 14). Eine Anbindung an das MCI-Login steht in
CLAUDE.md nur als Ausblick. Warum das Team einen Tag später gegen Keycloak entschied, steht in
keiner Quelle; im Team nachtragen.

## Entscheidung

Spring Security mit eigener Tabelle `app_user`: Passwort-Hash mit BCrypt, Rollen ADMIN, USER und
STUDENT, Spalte `external_id` (nullable, eindeutig) für eine spätere MCI-SSO-Anbindung. Anmeldung
über `POST /api/v1/auth/login`, Antwort ist ein JWT (HS256, 12 Stunden, kein Refresh-Token,
INT-12); das Backend bleibt zustandslos.

## Alternativen

| Alternative                     | Warum nicht                                                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Keycloak im Compose-Stack (PDF) | Zusätzlicher Dienst und Einrichtungsaufwand (Risiko laut PDF S. 14); Grund der Abkehr nicht festgehalten.            |
| MCI-SSO (Entra ID) direkt       | Ausblick (CLAUDE.md); braucht die IT des MCI.                                                                        |
| Testnutzer nur im Speicher      | Rückfall aus dem PDF (S. 14). Einschätzung: keine Nutzerverwaltung durch den Admin (INT-14), Rollen nicht in der DB. |

## Konsequenzen

- **Positiv:** Kein weiterer Dienst; volle Kontrolle über Rollen und Testnutzer für die Demo.
  `external_id` und der Check `ck_app_user_login` (Passwort-Hash **oder** `external_id`) erlauben
  später SSO-Konten ohne Passwort, ohne Umbau der Tabelle.
- **Negativ:** Wir speichern Passwort-Hashes und tragen die Verantwortung dafür (BCrypt, gleiche
  Fehlermeldung für falsches Passwort und unbekannte E-Mail, Dummy-Hash gegen Zeitunterschiede).
  Konten gibt es derzeit nur aus dem Seed; Nutzerverwaltung durch den Admin und Passwort ändern
  fehlen noch (INT-14, Should).
  Die Sitzung endet nach 12 Stunden ohne Vorwarnung (Bug INT-72, WCAG 2.2.1, Teamentscheid offen).
  Die Anmeldung weicht von „Hochschulzugangsdaten“ der Projektidee ab; das gehört in die
  Präsentation.
- **Umgesetzt:** `V2__schema.sql` (`app_user` mit `external_id UNIQUE`, `password_hash`, Rolle mit
  CHECK, E-Mail eindeutig ohne Groß-/Kleinschreibung, `ck_app_user_login`);
  `identity/AuthController.java`, `identity/AuthService.java`, `config/JwtConfig.java`,
  `config/SecurityConfig.java` (`BCryptPasswordEncoder`, zustandslos); `AuthIntegrationTest`;
  Testnutzer in `config/DemoDataSeeder.java`. Ablage des Tokens im Frontend: ADR-012.
- **Offen:** INT-14 (Nutzerverwaltung, Passwort ändern), INT-72 (Lebensdauer der Sitzung); im
  Bericht den Weg zu MCI-SSO beschreiben.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Tech-Stack“ (Auth), „Datenmodell“ (User), „Hauptszenario“ Schritt
  1, „Funktionsumfang“ (Ausblick: MCI-SSO)
- `docs/Projekt_Idee_2026.pdf`, S. 2 (Hauptszenario Schritt 1)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 7 (F1), S. 10 (Auth), S. 12 (User aus
  IdP-Claims), S. 14 (Risiko Keycloak)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-08 · Maksym · INT-12 (JWT über Resource Server, 12 h,
  kein Refresh-Token)
- [TASKS.md](../../TASKS.md), INT-12; Linear
  [INT-12](https://linear.app/integratives-gesamtprojekt/issue/INT-12),
  [INT-72](https://linear.app/integratives-gesamtprojekt/issue/INT-72)
