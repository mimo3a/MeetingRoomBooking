# Gestaltung der MCI Raumbuchung

Dieses Dokument beschreibt, wie die Oberfläche aussieht, warum sie so aussieht und welche Regeln für
neue Komponenten gelten. Die Werte stehen als CSS-Variablen in `frontend/src/index.css`, die
Komponenten in `frontend/src/components/ui/`, alle Zustände zum Anschauen unter `/ui` im
Entwicklungsbuild (`npm run dev`, dann http://localhost:5173/ui). Die Kontrastwerte stehen in
[tokens.md](tokens.md).

Entscheidung vom 08.10.2026 (Maksym, Story INT-55): eigenständige, moderne Gestaltung statt
Anlehnung an das MCI-Corporate-Design; Dark Mode folgt der Systemeinstellung.

## Leitidee: Zeit ist das Material

Die App beantwortet im Gang, am Handy, in Eile eine Frage: Wo kann ich jetzt hin, und bin ich drin?
Alles in der App ist ein Zeitfenster an einem Tag. Deshalb ist die Gestaltung um Zeit herum gebaut:

- Uhrzeiten sind die wichtigsten Zahlen. Sie stehen groß, in tabellarischen Ziffern, damit ein
  Countdown nicht zittert und Spalten bündig bleiben.
- Der Raumstatus (frei, reserviert, belegt) ist die einzige Stelle, an der Farbe eine Bedeutung
  trägt. Alles andere ist fast monochrom, damit die Ampel sofort ins Auge fällt.
- Bewegung erklärt Zustandswechsel (öffnen, bestätigen, freigeben) und ist sonst abwesend.
- Die Marke ist ein Tag als Zeitleiste mit einer belegten Zeile. Kein Logo, ein Motiv.

## Farben

Zwei Paletten, eine je Modus. Namen statt Farbbegriffe, damit `text-ink-2` in beiden Modi stimmt.

| Token | Rolle | Hell | Dunkel |
|---|---|---|---|
| `canvas` | Seitenhintergrund, kühles Papier | `#f3f4f7` | `#0b111c` |
| `surface` | Flächen, die man anfassen kann (Karten, Felder, Sheets) | `#ffffff` | `#131b29` |
| `surface-2` | vertiefte Flächen, Gruppierungen, Platzhalter | `#e9ebf0` | `#1b2536` |
| `line` | Trennlinien (dekorativ) | `#d6dae2` | `#2a3548` |
| `line-strong` | Rahmen von Bedienelementen (≥ 3:1) | `#7c8699` | `#66728a` |
| `ink`, `ink-2`, `ink-3` | Text in drei Stufen, alle ≥ 4,5:1 | `#0f1626`, `#4a5366`, `#5e6880` | `#eef1f6`, `#b3bccb`, `#8a96a9` |
| `accent` | „Enzian“: alles, was eine Handlung ist (Primär-Schaltfläche, Links, Balken am aktiven Tab) | `#2b49d6` | `#8fa1ff` |
| `accent-soft` | getönte Akzentfläche (Auswahl, markierter Text) | `#e4e9ff` | `#1f2a4d` |
| `danger` | zerstörende Handlung, Fehlertext | `#b91c3c` | `#ff8fa3` |
| `accent-hover`, `danger-hover` | Primär- und Gefahr-Schaltfläche unter dem Mauszeiger und gedrückt | `#2340bf`, `#a11835` | `#a3b2ff`, `#ffa3b3` |
| `free` / `free-soft` / `free-solid` | Status frei: Text, Fläche, Balken | `#0f6b3f` / `#d8f3e3` / `#1c9a5f` | `#6fd79f` / `#10301f` / `#2fb474` |
| `reserved` / `-soft` / `-solid` | Status reserviert | `#7a4d00` / `#fbecc4` / `#b97e05` | `#f2c14e` / `#332608` / `#e0a41e` |
| `occupied` / `-soft` / `-solid` | Status belegt | `#a1183a` / `#fbdde3` / `#e0405e` | `#ff8fa3` / `#3a1420` / `#f0506c` |

Regeln:

- Farbe ist nie das einzige Merkmal. Status immer mit Icon und Text (`StatusBadge`), Fehler immer
  mit Text, Links unterstrichen oder als Schaltfläche, der aktive Tab mit Balken und kräftigerer
  Schrift.
- Im Dunkeln ist der Akzent hell und der Text darauf dunkel (`on-accent`). Keine weißen Texte auf
  Pastell.
- Der Dark Mode ist kein invertierter Light Mode: Flächen werden heller, je höher sie liegen
  (`canvas` < `surface` < `surface-2`), Schatten werden stärker.
- Keine Verläufe, keine Schatten auf Karten. Tiefe entsteht über Flächenstufen und eine 1-px-Linie.
  Schatten (`shadow-float`) bekommen nur schwebende Ebenen: Sheet, Dialog, Toast.

## Typografie

Eine Schrift: **Instrument Sans Variable** (400–700), selbst gehostet über `@fontsource-variable`
(kein Google-Fonts-CDN wegen DSGVO und Offline-PWA). Leicht schmal, klare Formen, tabellarische
Ziffern (`tnum`) vorhanden und geprüft. Fallback: Systemschrift.

| Stufe | Größe / Zeilenhöhe | Laufweite | Verwendung |
|---|---|---|---|
| `text-display` | 3,25 rem / 1 | −0,03 em | Uhrzeit, Countdown |
| `text-3xl` | 2,25 rem / 2,5 rem | −0,02 em | Seitentitel |
| `text-2xl` | 1,75 rem / 2,125 rem | −0,015 em | Abschnittstitel |
| `text-xl` | 1,375 rem / 1,75 rem | −0,01 em | Titel von Karten, Sheets, Dialogen |
| `text-lg` | 1,125 rem / 1,5 rem | 0 | hervorgehobener Fließtext, große Schaltflächen |
| `text-base` | 1 rem / 1,5 rem | 0 | Fließtext, Eingabefelder (nie kleiner: iOS zoomt sonst) |
| `text-sm` | 0,875 rem / 1,25 rem | 0 | Beschriftungen, Hinweise, Metadaten |
| `text-xs` | 0,75 rem / 1 rem | 0 | Tab-Leiste, kleine Badges |

Regeln: Hierarchie aus Größe, Gewicht und Zeilenhöhe zusammen, nicht aus Größe allein. Große Texte
enger, kleine nie enger. Zeilenlänge unter 80 Zeichen (`max-w-prose`). Alle Größen in rem; wer
die Schrift im Browser vergrößert, bekommt ein größeres Layout, kein kaputtes. Uhrzeiten mit der
Klasse `tnum`. Keine Großbuchstaben-Labels, keine Zierpunkte zwischen Metadaten.

## Layout

- Mobile first ab 360 px. 360 px ist die Zielbreite; bis 320 px darf nichts horizontal scrollen
  (WCAG 1.4.10), deshalb hat die Seite keine feste Mindestbreite. Am Handy eine Tab-Leiste unten
  mit Icon und Text (Räume, Buchungen, später Verwaltung und Statistik), mit Safe-Area für die
  Home-Geste. Am Desktop (ab 768 px) stattdessen Navigation im Header.
- Der aktive Tab hat einen 3 px hohen Akzentbalken an der Oberkante und halbfette Schrift in `ink`;
  inaktive Tabs stehen in `ink-2` mit mittlerem Gewicht. Keine getönte Pille: ein Farbton allein
  unterscheidet zu wenig. Im Header am Desktop gilt dasselbe: der aktive Eintrag steht in `ink` und
  trägt einen 2 px hohen Akzentbalken an der Unterkante des Headers.
- Header und Tab-Leiste sind durchscheinend (`material`): Inhalt läuft darunter durch. Bei
  `prefers-reduced-transparency` werden sie deckend.
- Fokussierte Elemente landen nie unter Header oder Tab-Leiste: `scroll-padding` am `html` hält
  deren Höhe frei (`--header-height`, `--tabbar-height`). Wer die Höhen ändert, ändert die Variablen.
- Inhalt linksbündig, maximal 72 rem breit. Zentrierter Text nur in leeren Zuständen am Desktop.
- Radien nach Hierarchie: Bedienelemente 0,5 rem (`rounded-control`), Karten 0,875 rem
  (`rounded-card`), Sheets und Dialoge 1,25 rem (`rounded-sheet`). Je größer die Fläche, desto runder.
- Listen sind Listen, keine Kartenraster. Eine Karte bekommt nur, was man einzeln anfassen kann
  (ein Raum, eine Buchung).
- Trefferfläche mindestens 44 × 44 px; sichtbar sind Schaltflächen 36/44/52 px hoch. Was kleiner
  als 44 px ist, bekommt mit der Klasse `hit-44` auf Touch-Geräten eine unsichtbare, größere
  Trefferfläche. Zwischen kleinen Schaltflächen mindestens 8 px Abstand.

## Komponenten

Alle Basiskomponenten liegen in `frontend/src/components/ui/`. Neue Komponenten nutzen diese, statt
Tailwind-Klassen zu wiederholen. Komponenten schalten den globalen Fokusrahmen nie ab: Der Fokus
sieht an jedem Bedienelement gleich aus (3 px in `focus`, 2 px Abstand; in der Tab-Leiste nach
innen versetzt, weil ihn sonst der Bildschirmrand abschneidet). Ohne Rahmen bleiben nur Behälter,
die den Fokus per Skript bekommen (Dialog, Sheet, `main`).

| Komponente | Wofür | Regeln |
|---|---|---|
| `Button` | jede Handlung | Varianten `primary` (eine pro Ansicht), `secondary`, `ghost`, `danger`. Reagiert beim Drücken (Skalierung 0,97 und gedrückte Farbe auf `:active`), nicht erst beim Loslassen; die Übergänge dafür gehören allein der Klasse `pressable`. Ladezustand hält Breite und Aussehen der Variante: die Beschriftung wird unsichtbar und behält ihren Platz, der Spinner steht allein; grau ist nur eine deaktivierte Schaltfläche. Beschriftung sagt, was passiert („Buchen“, nicht „OK“). `asChild` für Links. `iconOnly` für die wenigen Schaltflächen nur mit Icon, immer mit `aria-label`. |
| `TextField` | Texteingaben | Beschriftung sichtbar über dem Feld, Hinweis darunter, Fehler darunter mit `role="alert"`, beides per `aria-describedby`. Schrift 16 px. Fehler sagen, was zu tun ist; der rote Rahmen bleibt auch bei Fokus. Pflichtfelder bekommen kein Sternchen, gekennzeichnet werden nur optionale Felder (`optional`). Nur lesbare Felder liegen vertieft, deaktivierte zusätzlich mit gedämpftem Text. |
| `SelectField` | Auswahl aus wenigen festen Werten (Gebäude) | Natives `<select>` mit sichtbarer Beschriftung, gleiche Maße wie `TextField`. Am Handy öffnet es die Auswahl des Systems. |
| `Checkbox` | Ja/Nein-Schalter und Mehrfachauswahl | Natives Ankreuzfeld. `row`: Kästchen mit Text. `chip`: kompakte Mehrfachauswahl (Tags); ausgewählt zeigt zusätzlich zur Farbe einen Haken. Fokusring um die ganze Beschriftung, mindestens 44 px hoch. |
| `Surface` | Karten und Gruppen | `card` mit Rand, `inset` vertieft. Kein Schatten. |
| `Notice` | Hinweis in einer Seite oder einem Formular, der an keinem einzelnen Feld hängt | `info` für ruhige Hinweise („Deine Sitzung ist abgelaufen“), `danger` wenn etwas nicht geklappt hat. Immer mit Icon und Text. Die Rolle setzt die aufrufende Stelle: `role="alert"` für Fehler, `role="status"` für Hinweise. |
| `StatusBadge` | Raumstatus | Icon und Text, drei Größen. Nie eigene Statusfarben außerhalb der Tokens. |
| `Sheet` | Aufgaben mit Formular (Buchen, Filter) | Am Handy von unten, am Griff ziehbar, kurzer Wisch schließt; am Desktop mittig. Öffnet und schließt auf demselben Weg. Primäre Aktion am Handy oben, am Desktop rechts. |
| `Dialog` | kurze, unumkehrbare Entscheidung | Nur für Dinge, die wirklich nicht rückgängig gehen (Stornieren). Fokus landet auf der harmlosen Aktion. Sparsam einsetzen. Ist er höher als der Bildschirm, scrollt er in sich. |
| `Toaster` / `toast()` | Rückmeldung nach Handlungen | Oben zentriert. Erfolg kurz und konkret („Buchung bestätigt“ plus Raum und Zeit). Fehler mit Grund. Keine Toasts für Dinge, die der Nutzer gerade vor sich sieht. |
| `Skeleton` | Laden von Listen | Form des späteren Inhalts andeuten, nicht Spinner. Statisch bei reduzierter Bewegung. |
| `EmptyState` | Leere Listen | Titel sagt, was fehlt; Text sagt, was man tun kann; eine Handlung. Keine Entschuldigungen. |
| `Spinner` | Laden in Schaltflächen | Dreht schnell (0,7 s), wirkt dadurch kürzer. |

## Bewegung

Grundsatz: Bewegung antwortet auf eine Handlung und zeigt, was sich geändert hat. Nichts bewegt sich
von allein, keine Einblend-Kaskaden beim Laden, keine Hover-Animation auf jeder Karte.

| Fall | Dauer | Kurve |
|---|---|---|
| Druckfeedback (Skalierung) | 120 ms | `ease-out-strong` |
| Farb- und Rahmenwechsel | 160 ms; die gedrückte Farbe springt beim Drücken sofort an und läuft beim Loslassen in 160 ms aus | `ease-out-strong` |
| Flächenwechsel (Umschalter) | 220 ms | `ease-out-strong` |
| Dialog ein / aus | 200 ms / 140 ms | `ease-out-strong` |
| Sheet ein / aus | Spring, Dauer 0,42 s / 0,28 s, kein Überschwingen | Spring (`motion`) |
| Toast | Sonner-Standard | Sonner-Standard |

Regeln:

- Layout-Eigenschaften (Breite, Höhe, Abstände, Position) nie animieren; `transform`, `opacity`,
  Farbe und Rahmen sind erlaubt. Kein `transition: all`.
- Ausblenden ist schneller als Einblenden. Nichts erscheint aus `scale(0)`; Start bei 0,96.
- Springs für alles, was man anfassen und unterbrechen kann (Sheet). Überschwingen nur, wenn eine
  Geste Schwung mitbringt. Beim Loslassen zählt die Geschwindigkeit, nicht nur die Strecke.
- Tastaturaktionen und Dinge, die man hundertmal am Tag tut, animieren nicht.
- `prefers-reduced-motion`: Positionswechsel und die Skalierung beim Drücken entfallen, der
  Farbwechsel beim Drücken sowie Ein- und Ausblenden bleiben, der Spinner dreht langsamer (1,4 s),
  das Skeleton steht still. Statt der Skalierung wird ein gedrücktes Element leicht durchscheinend
  (Deckkraft 0,85, ohne Übergang): Unter dem Mauszeiger ist die gedrückte Farbe schon die
  Hover-Farbe und allein nicht zu sehen. In React über `useReducedMotion()` aus `motion/react`. In
  CSS stehen diese Regeln am Ende von `index.css` außerhalb von `@layer`, sonst gewinnen die
  Utilities.
- Hover nur bei echtem Mauszeiger (Tailwind `hover:` ist bereits so gebaut).

## Schreiben in der Oberfläche

- Satzschreibung, aktive Verben, Du-Form. „Jetzt buchen“, „Einchecken“, „Stornieren“.
- Eine Handlung heißt im ganzen Ablauf gleich: Schaltfläche „Buchen“, Toast „Buchung bestätigt“.
- Fehler sagen, was passiert ist und was zu tun ist. Keine Entschuldigung, kein Jargon,
  kein „Ups“.
- Zeiten in deutscher Schreibweise: „14:00 bis 15:00“, „Heute, Mittwoch 8. Oktober“.
- Benennen, was es ist: „Räume“, „Meine Buchungen“, „Verwaltung“. Kein „Home“, kein „Dashboard“.
- In Formularen wird nur gekennzeichnet, was optional ist: „Titel (optional)“. Pflichtfelder
  bekommen kein Sternchen.

## Was wir bewusst nicht tun

Creme-Hintergrund mit Serifen, Schwarz mit Neonakzent, Zeitungsraster, Kartenraster mit gleichem
Schatten überall, Großbuchstaben-Eyebrows, Pfeile hinter Linktexten, Emojis als Icons, Icons ohne
Text (Ausnahme: „Schließen“ und „Passwort anzeigen“, immer mit `aria-label`), Farbe als einziges
Merkmal, Animationen zur Zierde.

## Prüfen

1. `npm run check:contrast` nach jeder Farbänderung; Tabelle in `tokens.md` ersetzen.
2. `/ui` im Entwicklungsbuild in beiden Modi bei 360 px ansehen, dazu bei 320 px (oder 400 % Zoom
   in einem 1280 px breiten Fenster): nichts scrollt horizontal.
3. Tastatur: alles erreichbar, Fokus sichtbar, Escape schließt Sheet und Dialog.
4. Reduzierte Bewegung und reduzierte Transparenz im System einschalten und gegenprüfen.
5. Am echten Handy testen (Safari und Chrome), nicht nur im Emulator.
