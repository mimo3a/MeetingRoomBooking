# ADR-009: PWA mit Web Push statt nativer App

- **Status:** Angenommen
- **Datum:** 03.10.2026 (Teamabsprache „echte Web-Push-Nachrichten“ laut SESSIONS.md; PWA im
  Analyse-PDF und in CLAUDE.md)
- **Story:** INT-8 (PWA-Gerüst), INT-33 (Web Push im Backend), INT-34 (Push im Frontend)
- **Entschieden von:** Team

## Kontext

Das System soll am Handy und am Desktop laufen (Projektidee S. 1 und 4). Erinnerungen vor Beginn und
vor Ablauf der Check-in-Frist sollen verhindern, dass das 5-Minuten-Fenster zur Falle wird (ADR-005,
PDF S. 5). Für eine zweite Codebasis fehlt die Zeit (PDF S. 10). Browser-APIs mit eingeschränkter
Verfügbarkeit (Web-NFC, Kamera-Pflicht) sind ausgeschlossen (CLAUDE.md).

## Entscheidung

Eine React-Web-App, die als **PWA** installierbar ist (Manifest, Service Worker über
`vite-plugin-pwa`). Benachrichtigungen kommen als **Web Push** (VAPID-Schlüsselpaar, eine
Subscription pro Nutzer und Gerät), dazu In-App-Hinweise; E-Mail läuft in der Entwicklung über
Mailhog.

## Alternativen

| Alternative                     | Warum nicht                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Native App (React Native o. Ä.) | Einschätzung: Push ohne Installationshinweis. Dagegen zweite Codebasis und App-Store, keine Zeit (PDF S. 10). |
| Nur E-Mail-Erinnerungen         | Einschätzung: kommt für ein 5-Minuten-Fenster zu spät.                                                        |
| Nur In-App-Hinweise             | Einschätzung: erreichen nur, wer die App gerade offen hat.                                                    |

## Konsequenzen

- **Positiv:** Eine Codebasis für Handy und Desktop, installierbar ohne App-Store, Updates sofort
  (`registerType: 'autoUpdate'`).
- **Negativ:** iOS liefert Push nur an eine installierte PWA (CLAUDE.md); es braucht einen
  Installationshinweis (INT-34), und die Berechtigung muss erst erfragt werden. Erinnerungen können
  stören: Die ULiège schaffte Erinnerungsmails auf Wunsch der Nutzer wieder ab (PDF S. 4). Der
  VAPID-Schlüssel ist ein weiteres Geheimnis. Ein Service Worker kann Veraltetes ausliefern; deshalb kommt
  `/api/` nie aus dem Cache und nginx liefert `sw.js` mit `Cache-Control: no-cache`. Die installierte
  App startet immer bei `/`, nicht bei der Türanzeige (TASKS.md, INT-43). Safari/iOS ist nicht
  getestet (INT-8).
- **Umgesetzt:** `frontend/vite.config.ts` (`VitePWA`: Manifest „MCI Raumbuchung“, Icons,
  `navigateFallbackDenylist` für `/api/`), `npm run icons`, `frontend/nginx.conf`; Tabelle
  `push_subscription` mit `identity/PushSubscription.java`; Platzhalter `app.vapid.*` in
  `application.yml` und `.env.example`. **Noch nicht:** Versand (INT-33), Empfang, Berechtigung,
  Glocke und iOS-Hinweis (INT-34).
- **Nachtrag (01.11.2026, Julian, INT-34):** Versand im Backend seit INT-33 (Josef). Empfang im
  Frontend mit eigenem Service Worker `frontend/src/sw.ts` (vite-plugin-pwa mit `injectManifest`
  statt `generateSW`, Workbox-Module wie vorher, Cachen und Updates unverändert, dazu die Ersatzseite
  `public/offline.html`); Berechtigung nur auf Klick mit Erklärung (Glocke, Bestätigung nach dem
  Buchen), Subscription pro Gerät gehört der Person, die sie bestellt hat, und wird beim Abmelden
  gelöscht; Glocke und iOS-Hinweis in `frontend/src/notifications/`. Geprüft mit `npm run e2e:pwa`
  (Installierbarkeit, Offline, Push über das DevTools-Protokoll). Einzelheiten in TASKS.md, INT-34.
- **Offen:** Test auf einem echten iPhone mit installierter PWA und echter Push über FCM, Mozilla und
  Apple (INT-34, nicht getestet).

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Tech-Stack“ (Frontend, Benachrichtigungen), „Nicht-funktionale
  Anforderungen“; `docs/Projekt_Idee_2026.pdf` S. 1, 4; Analyse-PDF S. 4, 7, 10
- [SESSIONS.md](../../SESSIONS.md) 2026-10-03 · Maksym, 2026-10-08 · Maksym · INT-8;
  [TASKS.md](../../TASKS.md) INT-6, INT-8, INT-43; Linear INT-33, INT-34
