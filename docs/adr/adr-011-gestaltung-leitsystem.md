# ADR-011: Gestaltung „Leitsystem“ mit MCI-Bezug, hell als Standard

- **Status:** Vorgeschlagen (PR #24 wartet auf den Teamentscheid)
- **Datum:** 13.10.2026
- **Story:** INT-57 (Grundlage, Rahmen, Anmeldung); übernommen von INT-21, INT-22, INT-23, INT-17, INT-18, INT-43
- **Entschieden von:** Vorschlag von Julian

## Kontext

Am 08.10.2026 hat Maksym für die UI-Grundlage (INT-55) entschieden: eigenständige, moderne
Gestaltung statt Anlehnung an das MCI-Erscheinungsbild, Dark Mode folgt dem System, Schrift
Instrument Sans. Julian will, dass die App wie ein hochwertiges Buchungssystem aussieht, „weiß,
modern, mit Bezug zum MCI“ (Linear INT-57), und hat dafür eine Design-Leinwand mit 15
Zeichenflächen entworfen. Der Vorschlag ändert zwei Entscheidungen vom 08.10.; Linear und TASKS.md
sagen deshalb: Teamentscheid nötig, der PR ist ein Vorschlag.

## Entscheidung (vorgeschlagen)

- Leitidee Beschilderung am Campus: weißer Grund, **MCI-Blau `#004983`** für alles, was handelt,
  **MCI-Orange `#F49B00`** nur als Markenlinie und Punkt in der Marke; Zeilen mit Haarlinien statt
  Karten; Status immer als Zeichen, Wort und Zeit.
- Schrift **Noto Sans** (selbst gehostet, mit Breitenachse) in zwei Stimmen; schmal und fett für
  Uhrzeiten, Raumcodes und Seitentitel (`schild`).
- **Hell ist Standard für alle.** Die dunkle Palette bleibt als Token-Satz unter
  `data-theme="dark"`, nichts setzt das Attribut.
- Eigene Marke (ein M als Linie mit orangem Punkt); das MCI-Logo wird nicht verwendet. Keine
  Testzugänge auf der Anmeldeseite (Julian, 13.10.).

## Alternativen

| Alternative                                                   | Warum nicht                                                                                                                              |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Bei INT-55 bleiben (eigenständig, Dark Mode folgt dem System) | Bleibt die Rückfalloption, falls das Team den Vorschlag ablehnt. Julian wollte den Bezug zum MCI.                                        |
| Dark Mode weiter nach dem System                              | Einschätzung: doppelte Gestaltung und Kontrastprüfung für jede Seite; die dunkle Palette ist nur rechnerisch geprüft (TASKS.md, INT-57). |
| MCI-Logo und -CI 1:1 übernehmen                               | Bewusst nicht (Julian, 13.10.); ein Grund ist nicht festgehalten.                                                                        |

## Konsequenzen

- **Positiv:** Wiedererkennbar für das MCI; feste Regeln für jede neue Seite in
  `docs/design/README.md`; alle genutzten Farbpaare prüft `npm run check:contrast`.
- **Negativ:** Wer das System dunkel eingestellt hat, bekommt trotzdem eine helle App (kein
  Umschalter). Drei Farbpaare liegen unter dem Mindestkontrast und stehen als „nicht verwenden“ im
  Skript. Alle Seiten seit dem 13.10. bauen darauf auf; lehnt das Team ab, sind Raumliste,
  Raumseite, Belegung, Verwaltung und Türanzeige nachzuarbeiten. `docs/design/README.md` sagt auf
  diesem Branch schon „ersetzt die Gestaltung vom 08.10.“, als wäre entschieden; bei Ablehnung
  zurücknehmen.
- **Umgesetzt (nur auf Branches, nicht auf main):** `frontend/src/index.css` (Tokens),
  `frontend/src/components/ui/*`, `components/Brand.tsx`, `components/PageTitle.tsx`,
  `pages/LoginPage.tsx`, `frontend/scripts/contrast.mjs`, `docs/design/README.md`,
  `docs/design/tokens.md`; Abhängigkeit `@fontsource-variable/noto-sans` statt
  `@fontsource-variable/instrument-sans`.
- **Offen:** Teamentscheid zu PR #24. Danach: Status hier auf „Angenommen“, Eintrag in CLAUDE.md
  unter „Getroffene Entscheidungen“; bei Ablehnung Status „Ersetzt“ durch ein neues ADR.

## Quellen

- [TASKS.md](../../TASKS.md), INT-55 (Entscheidungen 08.10., Maksym), INT-57 („Achtung,
  Teamentscheid nötig“)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-08 · Maksym · INT-55, 2026-10-13 · Julian · INT-56
  („Neue Gestaltungsrichtung … braucht einen Teamentscheid“), 2026-10-13 · Julian · INT-57
- Linear [INT-55](https://linear.app/integratives-gesamtprojekt/issue/INT-55),
  [INT-57](https://linear.app/integratives-gesamtprojekt/issue/INT-57)
- [docs/design/README.md](../design/README.md), [docs/design/tokens.md](../design/tokens.md)
- Code: siehe „Umgesetzt“
