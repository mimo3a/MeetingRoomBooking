# Design-Tokens: Kontrastprüfung

Erzeugt mit `npm run check:contrast` (Datei `frontend/scripts/contrast.mjs`, liest die Werte aus
`frontend/src/index.css`). Mindestwerte nach WCAG 2.2 AA: 4,5:1 für Text, 3:1 für Bedienelement-Grenzen
und grafische Objekte (1.4.3, 1.4.11). Bei jeder Änderung an den Farbwerten neu laufen lassen und diese
Tabelle ersetzen.

Stand: 13.10.2026

| Verwendung | Token-Paar | Mindestwert | Hell | Dunkel |
|---|---|---|---|---|
| Text auf Seitenhintergrund | `ink` auf `canvas` | 4.5:1 | 16.42:1 | 16.69:1 |
| Text auf Fläche | `ink` auf `surface` | 4.5:1 | 18.06:1 | 15.25:1 |
| Sekundärtext auf Fläche | `ink-2` auf `surface` | 4.5:1 | 7.72:1 | 9.02:1 |
| Sekundärtext auf Seitenhintergrund | `ink-2` auf `canvas` | 4.5:1 | 7.02:1 | 9.87:1 |
| Gedämpfter Text auf Fläche | `ink-3` auf `surface` | 4.5:1 | 5.57:1 | 5.77:1 |
| Gedämpfter Text auf Seitenhintergrund | `ink-3` auf `canvas` | 4.5:1 | 5.07:1 | 6.31:1 |
| Gedämpfter Text auf vertiefter Fläche | `ink-3` auf `surface-2` | 4.5:1 | 4.67:1 | 5.14:1 |
| Text auf gedrückter oder vertiefter Fläche | `ink` auf `surface-2` | 4.5:1 | 15.14:1 | 13.59:1 |
| Sekundärtext auf gedrückter oder vertiefter Fläche | `ink-2` auf `surface-2` | 4.5:1 | 6.47:1 | 8.04:1 |
| Links und Akzenttext auf Fläche | `accent` auf `surface` | 4.5:1 | 6.94:1 | 7.16:1 |
| Akzenttext auf Seitenhintergrund | `accent` auf `canvas` | 4.5:1 | 6.31:1 | 7.84:1 |
| Text auf Primär-Schaltfläche | `on-accent` auf `accent` | 4.5:1 | 6.94:1 | 7.84:1 |
| Text auf Primär-Schaltfläche (Hover, gedrückt) | `on-accent` auf `accent-hover` | 4.5:1 | 8.21:1 | 9.33:1 |
| Akzenttext auf Akzentfläche (Auswahl) | `accent` auf `accent-soft` | 4.5:1 | 5.75:1 | 5.82:1 |
| Fehlertext auf Fläche | `danger` auf `surface` | 4.5:1 | 6.37:1 | 7.98:1 |
| Fehlertext auf Fehlerfläche | `danger` auf `danger-soft` | 4.5:1 | 5.30:1 | 7.46:1 |
| Text auf Gefahr-Schaltfläche | `on-danger` auf `danger` | 4.5:1 | 6.37:1 | 8.74:1 |
| Text auf Gefahr-Schaltfläche (Hover, gedrückt) | `on-danger` auf `danger-hover` | 4.5:1 | 7.79:1 | 10.03:1 |
| Status frei: Text auf Statusfläche | `free` auf `free-soft` | 4.5:1 | 5.59:1 | 8.12:1 |
| Status reserviert: Text auf Statusfläche | `reserved` auf `reserved-soft` | 4.5:1 | 6.19:1 | 8.80:1 |
| Status belegt: Text auf Statusfläche | `occupied` auf `occupied-soft` | 4.5:1 | 6.11:1 | 7.46:1 |
| Status frei: Text auf Fläche | `free` auf `surface` | 4.5:1 | 6.57:1 | 9.78:1 |
| Status reserviert: Text auf Fläche | `reserved` auf `surface` | 4.5:1 | 7.27:1 | 10.29:1 |
| Status belegt: Text auf Fläche | `occupied` auf `surface` | 4.5:1 | 7.76:1 | 7.98:1 |
| Rahmen von Eingabefeldern (UI-Komponente) | `line-strong` auf `surface` | 3:1 | 3.67:1 | 3.57:1 |
| Rahmen auf gedrückter oder vertiefter Fläche (UI-Komponente) | `line-strong` auf `surface-2` | 3:1 | 3.07:1 | 3.18:1 |
| Statusbalken frei (grafisches Objekt) | `free-solid` auf `surface` | 3:1 | 3.60:1 | 6.50:1 |
| Statusbalken reserviert (grafisches Objekt) | `reserved-solid` auf `surface` | 3:1 | 3.47:1 | 7.81:1 |
| Statusbalken belegt (grafisches Objekt) | `occupied-solid` auf `surface` | 3:1 | 4.15:1 | 4.99:1 |
| Fokusring auf Seitenhintergrund | `focus` auf `canvas` | 3:1 | 6.31:1 | 7.84:1 |
| Fokusring auf Fläche | `focus` auf `surface` | 3:1 | 6.94:1 | 7.16:1 |

Alle Paare erfüllen den Mindestwert.
