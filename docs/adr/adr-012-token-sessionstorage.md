# ADR-012: Login-Token im sessionStorage

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 13.10.2026
- **Story:** INT-13 (Login im Frontend), INT-56 (Nacharbeiten)
- **Entschieden von:** Maksym (INT-13) und unabhängig davon Julian (INT-56), beide am 13.10.2026

## Kontext

Das Backend gibt beim Login ein JWT aus, gültig 12 Stunden, ohne Refresh-Token (ADR-008, INT-12);
Abmelden heißt, das Token im Frontend zu löschen. Das Kriterium in Linear INT-13 lautet „Token
sicher gehalten (Memory + Refresh bei Reload über `/me`)“; ohne Refresh-Token oder Cookie hat `/me`
nach einem Reload aber kein Token mehr. Beide Entwickler haben „Story-Detail“ notiert und nichts in
CLAUDE.md eingetragen; zwei von fünf Personen sind kein Teamentscheid.

## Entscheidung

Das Token liegt im Speicher und zusätzlich im `sessionStorage` unter `mrb.token`. Ein Reload bleibt
angemeldet, das Schließen des Tabs bzw. der App beendet die Sitzung. Beim Start prüft die App das
Token über `GET /api/v1/me` und meldet nur bei 401 ab; „Abmelden“ löscht Token und Query-Cache.

## Alternativen

| Alternative     | Warum nicht                                                                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nur im Speicher | Wörtlich das Kriterium von INT-13, aber jeder Reload meldet ab.                                                                                            |
| `localStorage`  | Einschätzung: auch neue Tabs wären angemeldet, aber an geteilten Rechnern bliebe ein 12-Stunden-Token liegen.                                              |
| httpOnly-Cookie | Nicht in den Quellen. Einschätzung: für Skripte unlesbar (besser gegen XSS), braucht aber Cookie-Login und CSRF-Schutz (`SecurityConfig` schaltet ihn ab). |

## Konsequenzen

- **Positiv:** Reload ohne neue Anmeldung; Tab zu heißt abgemeldet, passend für geteilte Rechner.
  Kein Umbau im Backend.
- **Negativ:** JavaScript kann das Token lesen; eine XSS-Lücke würde es für bis zu 12 Stunden
  preisgeben. Neue Tabs sind meist abgemeldet, in Chrome 155 geprüft (16.10., Testseite): Strg+Klick,
  `target="_blank"` und eine eingetippte Adresse starten leer, nur `window.open` und `rel="opener"`
  übernehmen das Token. Wer einen Raum per Strg+Klick öffnet, muss sich also anmelden und kommt
  danach auf den Raum (`RequireAuth`). Playwright speichert `sessionStorage` nicht im
  `storageState`; die E2E-Tests legen das Token per Init-Skript ab.
- **Umgesetzt (auf main über PR #20):** `frontend/src/auth/tokenStore.ts`, `auth/AuthContext.tsx`,
  `api/client.ts` (Bearer-Header, 401 meldet ab); E2E-Anmeldung in `frontend/e2e/support/auth.ts`.
- **Offen:** Im Team bestätigen, dann „Angenommen“ und das Kriterium von INT-13 anpassen. Weil das
  Token am Tab hängt, wäre eine längere Gültigkeit (INT-72, Variante a) weniger riskant.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [SESSIONS.md](../../SESSIONS.md) 2026-10-13 · Maksym · INT-13 („In CLAUDE.md eingetragen: nein
  (Story-Detail)“), 2026-10-13 · Julian · INT-56, 2026-10-15 · Julian · INT-45;
  [TASKS.md](../../TASKS.md) INT-13, INT-45, INT-56; Linear
  [INT-13](https://linear.app/integratives-gesamtprojekt/issue/INT-13),
  [INT-72](https://linear.app/integratives-gesamtprojekt/issue/INT-72)
