# ADR-012: Login-Token im sessionStorage

- **Status:** Vorgeschlagen (umgesetzt und auf main, aber nicht als Teamentscheid festgehalten)
- **Datum:** 13.10.2026
- **Story:** INT-13 (Login im Frontend), INT-56 (Nacharbeiten)
- **Entschieden von:** Maksym (INT-13) und unabhängig davon Julian (INT-56), beide am 13.10.2026

## Kontext

Das Backend gibt beim Login ein JWT aus, gültig 12 Stunden, ohne Refresh-Token (ADR-008, INT-12);
Abmelden heißt, das Token im Frontend zu löschen. Das Kriterium in Linear INT-13 lautet „Token
sicher gehalten (Memory + Refresh bei Reload über `/me`)“. Nur im Speicher wäre man nach jedem
Reload abgemeldet. Beide Entwickler haben „Story-Detail“ notiert und nichts in CLAUDE.md
eingetragen; zwei von fünf Personen sind kein Teamentscheid.

## Entscheidung (vorgeschlagen)

Das Token liegt im Speicher und zusätzlich im `sessionStorage` unter `mrb.token`. Ein Reload bleibt
angemeldet, das Schließen des Tabs bzw. der App beendet die Sitzung. Beim Start prüft die App das
Token über `GET /api/v1/me` und meldet nur bei 401 ab; „Abmelden“ löscht Token und Query-Cache.

## Alternativen

| Alternative     | Warum nicht                                                                                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nur im Speicher | Jeder Reload meldet ab (so stand es im Kriterium von INT-13).                                                                                                                                  |
| `localStorage`  | Einschätzung: überlebt das Schließen des Browsers; an geteilten Rechnern bliebe ein 12-Stunden-Token liegen.                                                                                   |
| httpOnly-Cookie | In den Quellen nicht diskutiert. Einschätzung: für Skripte unlesbar (besser gegen XSS), braucht aber Cookie-Login im Backend und dann CSRF-Schutz (`SecurityConfig` schaltet CSRF derzeit ab). |

## Konsequenzen

- **Positiv:** Reload ohne neue Anmeldung; Tab zu heißt abgemeldet, passend für Rechner, die sich
  mehrere Personen teilen. Kein Umbau im Backend.
- **Negativ:** JavaScript kann das Token lesen; eine XSS-Lücke würde es für bis zu 12 Stunden
  preisgeben. Jeder Tab hat seinen eigenen `sessionStorage`; ein neuer Tab muss sich in der Regel
  neu anmelden (Verhalten des Browsers, im Projekt nicht geprüft). Playwright speichert
  `sessionStorage` nicht im `storageState`; die E2E-Tests melden sich deshalb über die API an und
  legen das Token per Init-Skript ab.
- **Umgesetzt (auf main über PR #20):** `frontend/src/auth/tokenStore.ts`,
  `frontend/src/auth/AuthContext.tsx`, `frontend/src/api/client.ts` (Bearer-Header, 401 meldet
  ab); E2E-Anmeldung in `frontend/e2e/support/auth.ts`.
- **Offen:** Im Team bestätigen, dann Status „Angenommen“ und das Kriterium von INT-13 in Linear an
  den Stand anpassen. Zusammenhang mit INT-72 (Lebensdauer der Sitzung): Weil das Token an den Tab
  gebunden ist, wäre eine längere Gültigkeit (Variante a dort) weniger riskant.

## Quellen

- [SESSIONS.md](../../SESSIONS.md), 2026-10-13 · Maksym · INT-13 („Token in sessionStorage …
  Maksym. In CLAUDE.md eingetragen: nein (Story-Detail)“), 2026-10-13 · Julian · INT-56
  („Token-Ablage sessionStorage (Julian, deckt sich mit Maksyms Entscheidung vom 13.10.)“),
  2026-10-15 · Julian · INT-45 (Anmeldung in den E2E-Tests)
- [TASKS.md](../../TASKS.md), INT-12, INT-13, INT-45, INT-56
- Linear [INT-13](https://linear.app/integratives-gesamtprojekt/issue/INT-13) (Kriterium „Memory +
  Refresh bei Reload“), [INT-72](https://linear.app/integratives-gesamtprojekt/issue/INT-72)
- Code: siehe „Umgesetzt“
