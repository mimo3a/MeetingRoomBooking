# ADR-008: Eigene Benutzertabelle statt SSO, external_id vorbereitet

- **Status:** Angenommen (Beleg nur CLAUDE.md, siehe Index „Belege“)
- **Datum:** 04.10.2026 (Eintrag in CLAUDE.md, PR #1; das Analyse-PDF vom 03.10. schlug Keycloak vor)
- **Story:** INT-10 (Tabelle), INT-12 (Login), INT-13 (Frontend), INT-14 (Nutzerverwaltung)
- **Entschieden von:** Team laut CLAUDE.md, eingetragen von Maksym

## Kontext

Laut Projektidee meldet sich der Nutzer „mit seinen Hochschulzugangsdaten“ an (S. 2). Das
Analyse-PDF schlug Keycloak im Compose-Stack vor, später gegen das MCI-Login (Entra ID) tauschbar,
und verwarf eine eigene Tabelle mit Passwort als „unrealistisch, Sicherheitsrisiko“ (S. 7, 10);
„Keycloak-Setup kostet Zeit“ steht dort als Risiko (S. 14). Warum CLAUDE.md in der Nacht darauf
(04.10., 00:42) die eigene Tabelle festlegt, steht in keiner Quelle; im Team nachtragen.

## Entscheidung

Spring Security mit eigener Tabelle `app_user`: Passwort-Hash mit BCrypt, Rollen ADMIN, USER und
STUDENT, Spalte `external_id` (nullable, eindeutig) für eine spätere MCI-SSO-Anbindung. Anmeldung
über `POST /api/v1/auth/login`, Antwort ist ein JWT (HS256, 12 Stunden, kein Refresh-Token, INT-12);
das Backend bleibt zustandslos.

## Alternativen

| Alternative                     | Warum nicht                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Keycloak im Compose-Stack (PDF) | Realistisches Hochschul-Login (PDF S. 10), aber ein weiterer Dienst samt Einrichtung (Risiko, PDF S. 14). |
| MCI-SSO (Entra ID) direkt       | Ausblick (CLAUDE.md); braucht die IT des MCI.                                                             |
| Testnutzer nur im Speicher      | Rückfall aus dem PDF (S. 14). Einschätzung: keine Nutzerverwaltung (INT-14), Rollen nicht in der DB.      |

## Konsequenzen

- **Positiv:** Kein weiterer Dienst; volle Kontrolle über Rollen und Testnutzer. `external_id` und
  `ck_app_user_login` (Passwort-Hash **oder** `external_id`) erlauben später SSO-Konten.
- **Negativ:** Wir speichern Passwort-Hashes und tragen die Verantwortung (BCrypt, gleiche Meldung
  für falsches Passwort und unbekannte E-Mail, Dummy-Hash gegen Zeitunterschiede). Konten gibt es
  nur aus dem Seed; Nutzerverwaltung und Passwort ändern fehlen (INT-14, Should). Die Sitzung endet
  nach 12 Stunden ohne Vorwarnung (Bug INT-72, WCAG 2.2.1, offen). Die Anmeldung weicht von den
  „Hochschulzugangsdaten“ ab; das gehört in die Präsentation.
- **Umgesetzt:** `V2__schema.sql` (`app_user`, `ck_app_user_login`, E-Mail eindeutig ohne
  Groß-/Kleinschreibung); `identity/AuthService.java`, `config/JwtConfig.java`,
  `config/SecurityConfig.java`; `AuthIntegrationTest`; Token im Frontend: ADR-012.
- **Offen:** INT-14, INT-72; im Bericht den Weg zu MCI-SSO beschreiben.

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Tech-Stack“ (Auth), „Datenmodell“, „Funktionsumfang“ (Ausblick);
  `docs/Projekt_Idee_2026.pdf` S. 2; Analyse-PDF S. 7, 10, 12, 14
- [SESSIONS.md](../../SESSIONS.md) 2026-10-08 · Maksym · INT-12; Linear
  [INT-12](https://linear.app/integratives-gesamtprojekt/issue/INT-12),
  [INT-72](https://linear.app/integratives-gesamtprojekt/issue/INT-72)
