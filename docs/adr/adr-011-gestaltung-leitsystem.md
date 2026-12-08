# ADR-011: Gestaltung „Leitsystem“ mit MCI-Bezug, hell als Standard

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 13.10.2026
- **Story:** INT-57; übernommen von INT-17, INT-18, INT-21 bis INT-23, INT-43
- **Entschieden von:** Vorschlag von Julian

## Kontext

Am 08.10.2026 hat Maksym für die UI-Grundlage (INT-55) entschieden: eigenständige Gestaltung statt
Anlehnung an das MCI, Dark Mode folgt dem System. Julian will eine App, die „weiß, modern, mit Bezug
zum MCI“ aussieht (Linear INT-57), entworfen auf einer Design-Leinwand mit 15 Zeichenflächen. Das
ändert zwei Entscheidungen vom 08.10.; laut Linear und TASKS.md braucht der PR einen Teamentscheid.

## Entscheidung

- Leitidee Beschilderung am Campus: weißer Grund, **MCI-Blau `#004983`** für alles, was handelt,
  **MCI-Orange `#F49B00`** nur als Markenlinie; Haarlinien statt Karten; Status als Zeichen, Wort
  und Zeit.
- Schrift **Noto Sans** (selbst gehostet); schmal und fett (`schild`) für Uhrzeit, Raumcode, Titel.
- **Hell ist Standard für alle.** Die dunkle Palette bleibt unter `data-theme="dark"`, nichts setzt
  das Attribut. Eigene Marke statt MCI-Logo; keine Testzugänge auf der Anmeldeseite (Julian, 13.10.).

## Alternativen

| Alternative                      | Warum nicht                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Bei INT-55 bleiben               | Bleibt die Rückfalloption, falls das Team ablehnt. Julian wollte den Bezug zum MCI.                     |
| Dark Mode weiter nach dem System | Einschätzung: doppelte Gestaltung und Prüfung; die dunkle Palette ist nur gerechnet (TASKS.md, INT-57). |
| MCI-Logo und -CI 1:1 übernehmen  | Bewusst nicht (Julian, 13.10.); ein Grund ist nicht festgehalten.                                       |

## Konsequenzen

- **Positiv:** Wiedererkennbar für das MCI; feste Regeln in `docs/design/README.md`; Kontraste prüft
  `npm run check:contrast`.
- **Negativ:** Wer das System dunkel eingestellt hat, bekommt trotzdem eine helle App. Sechs
  Farbpaare erreichen den Mindestkontrast nicht und stehen mit Regel im Skript (zwei „nicht
  verwenden“, Gelb nur mit Schraffur, vergangene Buchungen, Haarlinien, Orange auf Weiß mit 2,20:1;
  Orange darf also nie Information tragen). Alle Seiten seit dem 13.10. bauen darauf auf.
  `docs/design/README.md` sagt schon „ersetzt die Gestaltung vom 08.10.“, als wäre entschieden.
- **Umgesetzt (nur auf Branches):** `frontend/src/index.css`, `components/ui/*`,
  `components/Brand.tsx`, `pages/LoginPage.tsx`, `scripts/contrast.mjs`, `docs/design/`;
  `@fontsource-variable/noto-sans` statt `@fontsource-variable/instrument-sans`.
- **Offen:** Teamentscheid zu PR #24, danach Status und CLAUDE.md; bei Ablehnung neues ADR.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [TASKS.md](../../TASKS.md) INT-55, INT-57; [SESSIONS.md](../../SESSIONS.md) 2026-10-08 · Maksym ·
  INT-55, 2026-10-13 · Julian · INT-56 und INT-57; Linear
  [INT-57](https://linear.app/integratives-gesamtprojekt/issue/INT-57)
- [docs/design/README.md](../design/README.md); `npm run check:contrast` (Ausgabe vom 16.10.)
