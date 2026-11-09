# Design-Tokens: Kontrastprüfung

Erzeugt mit `npm run check:contrast` (Datei `frontend/scripts/contrast.mjs`, liest die Werte aus
`frontend/src/index.css`). Mindestwerte nach WCAG 2.2 AA: 4,5:1 für Text, 3:1 für Bedienelement-Grenzen
und grafische Objekte (1.4.3, 1.4.11). Bei jeder Änderung an den Farbwerten neu laufen lassen und die
beiden Tabellen ersetzen.

„Hell“ ist die Palette auf `:root` und gilt für alle. „Dunkel“ ist die Palette unter
`:root[data-theme='dark']`; sie ist geprüft, aber noch nicht eingeschaltet.

Stand: 05.11.2026 (Punkte „noch nicht buchbar“ im Zeitplan ergänzt, INT-29; davor 01.11.2026, Paare der Statistik ergänzt: Balken, Linie, Stufen der Heatmap „Stoßzeiten“, INT-40; davor 15.10.2026, Paare der Türanzeige, INT-43)

## Geprüfte Paare

| Verwendung | Token-Paar | Mindestwert | Hell | Dunkel |
|---|---|---|---|---|
| Text auf Seitenhintergrund | `ink` auf `canvas` | 4.5:1 | 16.54:1 | 16.03:1 |
| Text auf Fläche | `ink` auf `surface` | 4.5:1 | 16.54:1 | 14.59:1 |
| Sekundärtext auf Fläche | `ink-2` auf `surface` | 4.5:1 | 7.27:1 | 9.01:1 |
| Sekundärtext auf Seitenhintergrund | `ink-2` auf `canvas` | 4.5:1 | 7.27:1 | 9.90:1 |
| Gedämpfter Text auf Fläche | `ink-3` auf `surface` | 4.5:1 | 5.28:1 | 6.41:1 |
| Gedämpfter Text auf Seitenhintergrund | `ink-3` auf `canvas` | 4.5:1 | 5.28:1 | 7.04:1 |
| Gedämpfter Text auf ruhiger Fläche | `ink-3` auf `surface-2` | 4.5:1 | 4.92:1 | 5.68:1 |
| Text auf ruhiger oder gedrückter Fläche | `ink` auf `surface-2` | 4.5:1 | 15.42:1 | 12.93:1 |
| Sekundärtext auf ruhiger oder gedrückter Fläche | `ink-2` auf `surface-2` | 4.5:1 | 6.78:1 | 7.98:1 |
| Links und Akzenttext auf Fläche | `accent` auf `surface` | 4.5:1 | 9.21:1 | 7.88:1 |
| Akzenttext auf Seitenhintergrund | `accent` auf `canvas` | 4.5:1 | 9.21:1 | 8.66:1 |
| Text auf Primär-Schaltfläche | `on-accent` auf `accent` | 4.5:1 | 9.21:1 | 8.66:1 |
| Text auf Primär-Schaltfläche (Hover, gedrückt) | `on-accent` auf `accent-hover` | 4.5:1 | 11.61:1 | 11.02:1 |
| Akzenttext auf Akzentfläche (Auswahl) | `accent` auf `accent-soft` | 4.5:1 | 7.96:1 | 6.30:1 |
| Text auf Akzentfläche (Auswahl) | `ink` auf `accent-soft` | 4.5:1 | 14.30:1 | 11.67:1 |
| Text auf gewähltem Umschalter | `surface` auf `ink` | 4.5:1 | 16.54:1 | 14.59:1 |
| Fehlertext und Gefahr-Schaltfläche auf Fläche | `danger` auf `surface` | 4.5:1 | 5.58:1 | 7.53:1 |
| Gefahr-Schaltfläche (Hover, gedrückt) | `danger` auf `danger-soft` | 4.5:1 | 4.58:1 | 7.12:1 |
| Text im Fehlerhinweis | `ink` auf `danger-soft` | 4.5:1 | 13.56:1 | 13.79:1 |
| Heller Text auf Rot | `on-danger` auf `danger` | 4.5:1 | 5.58:1 | 8.27:1 |
| Heller Text auf dunklerem Rot | `on-danger` auf `danger-hover` | 4.5:1 | 7.34:1 | 9.99:1 |
| Status frei: Wort auf Fläche | `free` auf `surface` | 4.5:1 | 5.02:1 | 9.02:1 |
| Status reserviert: Wort auf Fläche | `reserved` auf `surface` | 4.5:1 | 5.43:1 | 9.65:1 |
| Status belegt: Wort auf Fläche | `occupied` auf `surface` | 4.5:1 | 5.58:1 | 7.53:1 |
| Status frei: Wort auf Seitenhintergrund | `free` auf `canvas` | 4.5:1 | 5.02:1 | 9.91:1 |
| Status reserviert: Wort auf Seitenhintergrund | `reserved` auf `canvas` | 4.5:1 | 5.43:1 | 10.60:1 |
| Status belegt: Wort auf Seitenhintergrund | `occupied` auf `canvas` | 4.5:1 | 5.58:1 | 8.27:1 |
| Status frei: Wort auf ruhiger Fläche | `free` auf `surface-2` | 4.5:1 | 4.68:1 | 7.99:1 |
| Status reserviert: Wort auf ruhiger Fläche | `reserved` auf `surface-2` | 4.5:1 | 5.06:1 | 8.55:1 |
| Status belegt: Wort auf ruhiger Fläche | `occupied` auf `surface-2` | 4.5:1 | 5.20:1 | 6.67:1 |
| Status reserviert: Wort auf getönter Statusfläche | `reserved` auf `reserved-soft` | 4.5:1 | 4.81:1 | 8.60:1 |
| Status belegt: Wort auf getönter Statusfläche | `occupied` auf `occupied-soft` | 4.5:1 | 4.58:1 | 7.12:1 |
| Text auf getönter Statusfläche frei | `ink` auf `free-soft` | 4.5:1 | 14.39:1 | 12.71:1 |
| Text auf getönter Statusfläche reserviert | `ink` auf `reserved-soft` | 4.5:1 | 14.67:1 | 13.01:1 |
| Text auf getönter Statusfläche belegt | `ink` auf `occupied-soft` | 4.5:1 | 13.56:1 | 13.79:1 |
| Heller Text auf Grün | `on-accent` auf `free` | 4.5:1 | 5.02:1 | 9.91:1 |
| Heller Text auf Block frei | `on-accent` auf `free-solid` | 4.5:1 | 5.02:1 | 7.24:1 |
| Heller Text auf Rot (Status belegt) | `on-accent` auf `occupied` | 4.5:1 | 5.58:1 | 8.27:1 |
| Heller Text auf Block belegt | `on-accent` auf `occupied-solid` | 4.5:1 | 5.58:1 | 4.90:1 |
| Text auf Block reserviert | `ink` auf `reserved-solid` | 4.5:1 | 9.10:1 | 4.82:1 |
| Text auf vergangenem Block | `ink` auf `past` | 4.5:1 | 9.18:1 | 5.22:1 |
| Rahmen von Feldern und Schaltflächen (UI-Komponente) | `line-strong` auf `surface` | 3:1 | 3.13:1 | 4.61:1 |
| Rahmen von Feldern und Schaltflächen auf Seitenhintergrund | `line-strong` auf `canvas` | 3:1 | 3.13:1 | 5.06:1 |
| Rahmen um eine ruhige Fläche (gedrückt, nur lesbar) | `ink-3` auf `surface-2` | 3:1 | 4.92:1 | 5.68:1 |
| Statuszeichen frei (grafisches Objekt) | `free-solid` auf `surface` | 3:1 | 5.02:1 | 6.59:1 |
| Statuszeichen belegt (grafisches Objekt) | `occupied-solid` auf `surface` | 3:1 | 5.58:1 | 4.46:1 |
| Tagesleiste: Block belegt | `occupied-solid` auf `surface-2` | 3:1 | 5.20:1 | 3.95:1 |
| Tagesleiste: eigene Buchung und Jetzt-Linie | `accent` auf `surface-2` | 3:1 | 8.58:1 | 6.98:1 |
| Tagesleiste: Block reserviert, Streifen der Schraffur | 30 % `ink` über `reserved-solid` auf `surface-2` | 3:1 | 3.04:1 | 4.53:1 |
| Legende: reserviert, Streifen der Schraffur | 30 % `ink` über `reserved-solid` auf `surface` | 3:1 | 3.26:1 | 5.11:1 |
| Zeitplan: Punkte „noch nicht buchbar“ (`lead-dots`, Vorlauf) | `ink-3` auf `surface-2` | 3:1 | 4.92:1 | 5.68:1 |
| Türanzeige frei: Text und Zeichen auf grüner Fläche | `on-accent` auf `free-solid` | 4.5:1 | 5.02:1 | 7.24:1 |
| Türanzeige reserviert: Text und Zeichen auf gelber Fläche | `ink` auf `reserved-solid` | 4.5:1 | 9.10:1 | 4.82:1 |
| Türanzeige belegt: Text und Zeichen auf roter Fläche | `on-accent` auf `occupied-solid` | 4.5:1 | 5.58:1 | 4.90:1 |
| Türanzeige geschlossen: Text und Zeichen auf dunkler Fläche | `surface` auf `ink` | 4.5:1 | 16.54:1 | 14.59:1 |
| Statistik: Balken der Auslastung | `ink-2` auf `surface` | 3:1 | 7.27:1 | 9.01:1 |
| Statistik: Linie und Punkte der Buchungen | `ink` auf `surface` | 3:1 | 16.54:1 | 14.59:1 |
| Stoßzeiten: Zahl auf Stufe 1 | `ink` auf 8 % `ink` über `surface` (`heat-1`) | 4.5:1 | 14.11:1 | 11.73:1 |
| Stoßzeiten: Zahl auf Stufe 2 | `ink` auf 30 % `ink` über `surface` (`heat-2`) | 4.5:1 | 8.65:1 | 5.77:1 |
| Stoßzeiten: Zahl auf Stufe 3 | `surface` auf 65 % `ink` über `surface` (`heat-3`) | 4.5:1 | 5.19:1 | 6.92:1 |
| Stoßzeiten: Zahl auf Stufe 4 | `surface` auf 85 % `ink` über `surface` (`heat-4`) | 4.5:1 | 10.44:1 | 10.87:1 |
| Fokusring auf Seitenhintergrund | `focus` auf `canvas` | 3:1 | 9.21:1 | 8.66:1 |
| Fokusring auf Fläche | `focus` auf `surface` | 3:1 | 9.21:1 | 7.88:1 |
| Fokusring auf ruhiger Fläche | `focus` auf `surface-2` | 3:1 | 8.58:1 | 6.98:1 |

Alle Paare erfüllen den Mindestwert.

Die Schraffur für „reserviert“ ist kein Token, sondern eine Mischfarbe: Streifen in `ink` mit 30 %
Deckkraft über `reserved-solid` (Klasse `hatch` in `index.css`). Das Skript liest den Anteil aus der
Klasse und rechnet die Mischfarbe selbst aus.

Die Stufen der Heatmap „Stoßzeiten“ (Statistik) sind ebenfalls Mischfarben: `ink` mit 8, 30, 65 und
85 % über `surface` (Klassen `heat-1` bis `heat-4` in `index.css`). Die Zahl in der Zelle steht auf
Stufe 1 und 2 in `ink`, auf 3 und 4 in `surface`; das Skript liest die Anteile aus den Klassen.

## Unter dem Mindestwert, bewusst

Diese Kombinationen erreichen mit den Werten des Entwurfs den Mindestwert nicht. Sie zählen nicht als
Verstoß, weil die Gestaltung sie nicht verwendet oder weil sie keine Information tragen. Wer eine
davon einsetzen will, ändert zuerst die Regel hier und in der [README](README.md), nicht den Einzelfall.

| Token-Paar | Wäre nötig | Hell | Dunkel | Regel |
|---|---|---|---|---|
| `free` auf `free-soft` | 4.5:1 | 4.37:1 | 7.86:1 | Nicht verwenden. Das Statuswort steht auf Weiß oder der ruhigen Fläche; auf getönten Statusflächen steht Text in `ink`. |
| `line-strong` auf `surface-2` | 3:1 | 2.92:1 | 4.08:1 | Nicht verwenden. Felder und umrandete Schaltflächen stehen auf Weiß. Ist ihre eigene Fläche ruhig (gedrückt, nur lesbar), wird der Rahmen `ink-3`. |
| `reserved-solid` auf `surface-2` | 3:1 | 1.69:1 | 2.68:1 | Nie ohne Schraffur. Reserviert trägt immer die Streifen (oben geprüft) und seinen Namen. |
| `past` auf `surface-2` | 3:1 | 1.68:1 | 2.48:1 | Bewusst leise: Eine vergangene Buchung braucht niemand zum Handeln; ihre Zeit steht im Namen des Blocks. |
| `brand` auf `surface` | 3:1 | 2.20:1 | 7.45:1 | Schmuck: Markenlinie und Punkt der Marke tragen keine Information. |
| `line` auf `surface` | 3:1 | 1.28:1 | 1.42:1 | Schmuck: Haarlinien trennen nur. Bedienelemente bekommen `line-strong`. |
| 8 % `ink` über `surface` (`heat-1`) auf `surface` | 3:1 | 1.17:1 | 1.24:1 | Bewusst leise: Die Stufe hilft nur beim Überblick, den Wert trägt die Zahl in der Zelle (Stoßzeiten). |
