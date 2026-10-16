# ADR-009: PWA mit Web Push statt nativer App

- **Status:** Angenommen
- **Datum:** 03.10.2026 (Teamabsprache „echte Web-Push-Nachrichten“ laut SESSIONS.md; PWA im Analyse-PDF und in CLAUDE.md)
- **Story:** INT-8 (PWA-Gerüst), INT-33 (Web Push im Backend), INT-34 (Push im Frontend)
- **Entschieden von:** Team

## Kontext

Das System soll am Handy und am Desktop laufen (Projektidee S. 1 und 4). Erinnerungen vor Beginn
und vor Ablauf der Check-in-Frist sind nötig, damit das 5-Minuten-Fenster nicht zur Falle wird
(ADR-005, PDF S. 5). Fünf Personen und acht Wochen lassen keine zweite Codebasis zu (PDF S. 10).
Browser-APIs mit eingeschränkter Verfügbarkeit (Web-NFC, Kamera-Pflicht) sind ausgeschlossen
(CLAUDE.md).

## Entscheidung

Eine React-Web-App, die als **PWA** installierbar ist (Manifest, Service Worker über
`vite-plugin-pwa`). Benachrichtigungen kommen als **Web Push** (VAPID-Schlüsselpaar, eine
Subscription pro Nutzer und Gerät), dazu In-App-Hinweise; E-Mail läuft in der Entwicklung über
Mailhog.

## Alternativen

| Alternative                     | Warum nicht                                                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Native App (React Native o. Ä.) | Zweite Codebasis, App-Store, keine Zeit (PDF S. 10).                                                                                    |
| Nur E-Mail-Erinnerungen         | Einschätzung: kommt zu spät für ein 5-Minuten-Fenster; die ULiège schaffte Erinnerungsmails auf Wunsch der Nutzer wieder ab (PDF S. 4). |
| Nur In-App-Hinweise             | Einschätzung: erreichen nur, wer die App gerade offen hat.                                                                              |

## Konsequenzen

- **Positiv:** Eine Codebasis für Handy und Desktop, installierbar ohne App-Store, Updates sofort
  (`registerType: 'autoUpdate'`).
- **Negativ:** iOS liefert Push nur an eine installierte PWA (CLAUDE.md); es braucht einen
  Installationshinweis (INT-34). Die Berechtigung muss erst erfragt werden. VAPID-Schlüssel sind
  ein weiteres Geheimnis im Betrieb. Ein Service Worker kann Veraltetes ausliefern; deshalb kommt
  `/api/` nie aus dem Cache und nginx cacht `sw.js` nicht (INT-6). Die installierte App startet
  immer bei `/`, nicht bei der Türanzeige (TASKS.md, INT-43). Safari/iOS ist nicht getestet (INT-8).
- **Umgesetzt:** `frontend/vite.config.ts` (`VitePWA`: Manifest „MCI Raumbuchung“, Icons, Workbox
  mit `navigateFallbackDenylist` für `/api/`), Icons per `npm run icons`, `frontend/nginx.conf`;
  Tabelle `push_subscription` in `V2__schema.sql` mit `identity/PushSubscription.java`;
  Platzhalter `app.vapid.*` in `backend/src/main/resources/application.yml` und `.env.example`.
  **Noch nicht umgesetzt:** Versand (INT-33), Empfang, Berechtigung, Glocke und iOS-Hinweis (INT-34).
- **Offen:** INT-33, INT-34; Test auf einem echten iPhone mit installierter PWA.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Tech-Stack“ (Frontend, Benachrichtigungen), „Nicht-funktionale
  Anforderungen“ (Mobilität)
- `docs/Projekt_Idee_2026.pdf`, S. 1 (Ziel), S. 4 (Plattformunabhängigkeit, Mobilität)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 4 (ULiège), S. 7 (Zielbild), S. 10 (Mobile)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-03 · Maksym („echte Web-Push-Nachrichten“),
  2026-10-08 · Maksym · INT-8
- [TASKS.md](../../TASKS.md), INT-6, INT-8, INT-43; Linear
  [INT-33](https://linear.app/integratives-gesamtprojekt/issue/INT-33),
  [INT-34](https://linear.app/integratives-gesamtprojekt/issue/INT-34)
