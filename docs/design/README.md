# Gestaltung der MCI Raumbuchung

Dieses Dokument beschreibt, wie die Oberfläche aussieht, warum sie so aussieht und welche Regeln für
neue Komponenten gelten. Die Werte stehen als CSS-Variablen in `frontend/src/index.css`, die
Komponenten in `frontend/src/components/ui/`, alle Zustände zum Anschauen unter `/ui` im
Entwicklungsbuild (`npm run dev`, dann http://localhost:5173/ui). Die Kontrastwerte stehen in
[tokens.md](tokens.md).

Stand 13.10.2026 (Story INT-57): Gestaltung „Leitsystem“ mit Bezug zum MCI (MCI-Blau, MCI-Orange,
Noto Sans). Hell ist der Standard für alle. Sie ersetzt die eigenständige Gestaltung vom 08.10.2026
(Story INT-55), in der die App dem Dark Mode des Betriebssystems folgte.

Die Bildschirme sind auf einer Design-Leinwand mit 15 Zeichenflächen entworfen: Räume, Raum, Meine
Buchungen, Verwaltung und Anmeldung für den Desktop, dazu Fassungen für Tablet und Handy, die
Grundlagen und die Breakpoints. Den Link zur Leinwand hat Julian. Umgesetzt sind die Grundlage
(Tokens, Schrift, Komponenten), der Rahmen der App, die Anmeldung, Räume (Liste und Belegung), die
Raumseite, die Verwaltung (Gebäude, Stockwerke, Räume, Tags) und die Türanzeige. „Meine Buchungen“
und „Statistik“ sind Platzhalter, bis es die APIs dafür gibt (INT-26/28, INT-39/40); „Meine
Buchungen“ gibt es seit INT-28 (siehe unten).

Stand 16.10.2026 (Story INT-76, Feinschliff nach der Gesamtprüfung): Die Raumliste folgt jetzt der
Zeichenfläche (Zeilen mit Tagesleiste, alles offen, Kennzahl „9 von 15 Räumen sind jetzt frei“),
die Raumseite stellt den Plan neben „Buchen“. Offen gegenüber den Zeichenflächen: der senkrechte
Tagesplan der Raumseite mit Buchungsformular (kommt mit dem Buchungsdialog, INT-27) und die Seite
„Meine Buchungen“.

Stand 21.10.2026 (Story INT-27, Buchungsdialog): Gebucht wird in einem Dialog, nicht in einem
Formular auf der Raumseite. Der Dialog öffnet von überall, wo man bucht (Timeline, „Jetzt buchen“,
„Buchen“ in der Raumliste), und hat die Felder der Zeichenfläche „Raum“ (Datum, Beginn, Dauer als
Schnellwahl, dazu das Ende und der Standort). Der senkrechte Tagesplan neben einem festen Formular
bleibt damit offen; die Raumseite behält die Woche neben „Buchen“.

Stand 21.10.2026 (Story INT-28): „Meine Buchungen“ folgt den Zeichenflächen „Meine Buchungen“ und
„Phone-Buchungen“, mit drei Reitern statt der drei Abschnitte: „Aktuell“ (läuft gerade oder
Check-in-Fenster offen) als umrandete Fläche wie „Als Nächstes“ (Zeit groß, Raum, Zutritt mit Code
als Schild, Check-in, Aktionen), „Kommend“ und „Vergangen“ als Zeilen. Die Verwaltung hat als dritte
Unterseite „Alle Buchungen“ (keine eigene Zeichenfläche; Zeilen wie „Meine Buchungen“ mit der Person
statt des Gebäudes, Filter darüber). Abweichungen von der Zeichenfläche: Die Kennzahl „2 von 2
gleichzeitigen Buchungen genutzt“ fehlt (das Limit gilt seit INT-24 pro Zeitpunkt, eine Zahl für
„jetzt“ sagt nichts über eine neue Buchung), „Einchecken“ steht bis INT-31 gesperrt mit Begründung da,
und ein Tür-PIN erscheint erst mit INT-35 (bis dahin „noch kein PIN vergeben“).

Stand 01.11.2026 (Story INT-40): Die Statistik ist umgesetzt (keine eigene Zeichenfläche; gebaut
nach den Regeln hier). Oben eine Reihe Auswahl für die ganze Seite (Zeitraum, Zeiteinheit,
Gebäude), darunter Kennzahlen als Felder über Haarlinien, Balken, Linie, Heatmap und Top/Flop
untereinander; jedes Diagramm hat den Umschalter „Diagramm | Tabelle“. Regeln für Diagramme unter
„Farben“, die Seite unter „Komponenten“ (`StatisticsPage`).

Stand 05.11.2026 (Story INT-29, Netzwerk-Regel als Simulation): Der Standort hat einen eigenen
Dialog „Standort“ mit dem Schild „Simulation“, der nach dem Anmelden fragt „Wo bist du gerade?“ und
über den Header jederzeit offen ist (Abschnitt „Netzwerk-Regel“ unten). Der Buchungsdialog hat statt
der Auswahl „MCI-Netz (Simulation)“ eine Zeile „Standort (Simulation)“ mit „Ändern“. Die Zeitpläne
bieten heute erst ab dem frühesten Beginn an und kennzeichnen die freie Zeit davor mit Punkten, Uhr
und „erst ab 11:00“. Neu in `ui/`: `Radio` und `SimulationBadge`; `Sheet` kann ein Schild neben dem
Titel tragen und über einem anderen Sheet liegen (`nested`).

Stand 07.11.2026 (Story INT-25, Alternativvorschläge): „Andere Möglichkeiten“ im Buchungsdialog
zeigt die Vorschläge des Servers. Andere und größere Räume sind jetzt Zeilen-Schaltflächen wie die
anderen Zeiten (Code in der Schildstimme, Name, Plätze und Gehzeit, „Übernehmen“); ein Tipp wechselt
den Dialog in diesen Raum. Die Links in die Raumsuche bleiben für leere Gruppen und für den Fall,
dass der Server keine Vorschläge liefert. Nach der Prüfung (07.11.): Einem größeren Raum fehlende
Ausstattung steht in der Zeile („· ohne Whiteboard“); hat die Person zur Wunschzeit schon das Limit,
sagen die Raumgruppen das statt „kein Raum frei“; solange der Server sucht, stehen die anderen Zeiten
schon da; nach dem Wechsel steht unter dem Raum „Statt …, dort ist die Zeit belegt.“ mit „Zurück
zu …“ (`Button` `secondary` `sm`), und nur das Formular sagt den Wechsel an.

Stand 07.11.2026 (Story INT-14, Nutzerverwaltung und Passwort): Die Verwaltung hat als vierte
Unterseite „Nutzer“ (keine eigene Zeichenfläche; Zeilen wie „Alle Buchungen“ mit Spaltenköpfen ab
1024 px, Suche und Filter darüber, Anlegen und Bearbeiten im Sheet, Deaktivieren mit Rückfrage).
Neu ist die Seite „Konto“ (`/konto`) für alle mit den eigenen Angaben und „Passwort ändern“. Sie
steht in keiner Navigation: Name und Rolle rechts im Header sind ab 1024 px der Link dorthin, mit dem
Zeichen der Person davor, darunter nur das Zeichen (44 × 44 px, Name „Konto“). Auf `/konto` trägt der
Link den Akzentbalken der Navigation. Am Handy wird es damit im Header enger: Von 320 bis 359 px fehlt
dort die Uhrzeit, sonst bräche der Seitentitel mitten im Wort um („Buchung|en“), denn viele Browser
trennen Deutsch nicht. „Alle Buchungen“ steht am Handy auf zwei Zeilen.

Stand 07.11.2026 abends (INT-14 zusammen mit INT-29 und INT-34, gemeinsamer Header; Vorschlag, das
Team bestätigt im Review): Rechts im Header stehen Standort, Glocke und Konto, in dieser
Reihenfolge. „Abmelden“ ist auf die Seite „Konto“ umgezogen (Randspalte des Titels). Mit allen
vier Teilen passte der Header nicht: Am Handy brach jeder Titel im Wort um („Buch|unge|n“), bei
768 px lief „Abmelden“ aus dem Bild, bei 1024 px war „Admin Demo“ auf 0 px gekürzt. Am Handy stehen
neben dem Titel nur Uhr (ab 360 px), Glocke und Konto; der Standort hat dort keine Schaltfläche,
fragt aber nach dem Anmelden weiter und lässt sich auf der Seite „Konto“ (Abschnitt „Standort“) und
im Buchungsdialog ändern. Bei vergrößerter Schrift steht der Titel am Handy in einer eigenen Zeile
unter Marke, Glocke und Konto (bei 320 px ab 104 % Schrift, bei 360 px ab 117 %, bei 375 px ab
122 %, bei 390 px ab 127 %, bei 412 px ab 134 %); Sprungziele und Toasts richten sich dann nach der
gemessenen Höhe des Headers (`--header-block`).

Stand 08.11.2026 (INT-14, Abschluss): Bei 320 px mit 150 und 200 % Schrift scrollt „Nutzer“ nicht
mehr seitlich, und feste Wörter brechen dort, in „Konto anlegen“/„Konto bearbeiten“, in der
Rückfrage und auf „Konto“ nur zwischen den Wörtern um: `Button` hat `wrap` (gleich wie in INT-41),
Sheet und Dialog lassen ihre Ränder am Handy nicht mit der Schrift wachsen, der Titel eines sehr
schmalen Sheets steht in eigener Zeile, der eines sehr schmalen Dialogs eine Stufe kleiner, und die
Unternavigation bricht einen zu breiten Eintrag zwischen den Wörtern um (Einzelheiten unten bei den
Komponenten).

Stand 08.11.2026 morgens (INT-14, Nacharbeit aus der Prüfung): Auswahlfelder schneiden ihren Text
bei großer Schrift am Handy nicht mehr ab (`SelectField`: Innenabstand und Pfeil wachsen nicht mit,
unter 9 rem Breite eine Stufe kleiner), die Filter auf „Nutzer“ stehen nebeneinander erst, wenn
ihre Spalte breit genug ist (Container Query), „Abmelden“ bleibt in seiner Spalte, und der Titel im
Header bricht ein zu langes Wort an einer Silbe mit Strich um (weiche Trennstriche wie die
Tab-Leiste in INT-46). Gemessen bei 320 bis 414 px und 100 bis 200 % Schrift.

Stand 08.11.2026 vormittags (INT-14, Rest aus der Prüfung): Der Titel eines Dialogs steht schon
unter 10 statt 9 rem Breite eine Stufe kleiner; knapp über der alten Schwelle brach
„deaktivieren?“ in zwei Zeilen („deaktivieren|?“, bei 200 % Schrift bei 372 und 373 px, im
Kontrastmodus bei 375 und 376 px). Gemessen bei 320 bis 430 px in Schritten von 1 px und 100 bis
200 % Schrift, mit und ohne Kontrastmodus (emuliert).

Stand 08.11.2026 (Story INT-94, Serienbuchungen): Im Buchungsdialog wählen Mitarbeitende und Admins
unter „Wiederholen“ (`ToggleButton compact` wie „Dauer“: „Einmal“, „Jede Woche“, „Alle 2 Wochen“)
eine Serie und unter „Bis“ den letzten Tag; Studierende sehen den Teil nicht. Dann ersetzt die
Terminliste (`SeriesPreview`) die Vorschau des einen Termins und „Andere Möglichkeiten“, die
Hauptaktion heißt „3 Termine buchen“, und das Ergebnis ist „Serie gebucht“ (`SeriesDone`). Unter
„Meine Buchungen“ tragen Termine das Schild „Serie“ (`SeriesBadge`, gebaut wie `SimulationBadge`),
der Reiter „Kommend“ nennt die Regel zum Auto-Storno, und die Rückfrage zum Stornieren fragt bei
einem Serientermin „Was stornierst du?“. Einzelheiten im Abschnitt „Serienbuchungen“ unten; Vertrag
und Texte in `docs/serienbuchungen.md`. Die Admin-Liste „Alle Buchungen“ bleibt unverändert.

## Leitidee: ein Leitsystem

Die App beantwortet im Gang, am Handy, in Eile eine Frage: Wo kann ich jetzt hin, und bin ich drin?
Das ist die Aufgabe eines Wegweisers im Gebäude, nicht die eines Dashboards. Deshalb sieht die App
aus wie die Beschilderung am Campus:

- Weißer Grund, MCI-Blau für alles, was handelt. Keine Karten, keine Schatten: Listen sind Zeilen
  mit Haarlinien, wie die Zeilen einer Abfahrtstafel.
- Uhrzeiten, Raumcodes und Seitentitel stehen schmal und fett wie auf einem Schild, in
  tabellarischen Ziffern, damit ein Countdown nicht zittert und Spalten bündig bleiben.
- Der Raumstatus (frei, reserviert, belegt) ist die einzige kräftige Farbe auf der Seite und kommt
  nie allein: immer Zeichen, Wort und Zeit.
- Ein Tag ist eine waagrechte Leiste von 07 bis 22 Uhr. Was belegt ist, liegt als Block darauf, eine
  blaue Linie zeigt „jetzt“.
- Bewegung erklärt Zustandswechsel (öffnen, bestätigen, freigeben) und ist sonst abwesend.

## Farben

Hell ist der Standard und gilt für alle; die App schaltet nicht mehr von selbst um, wenn das
Betriebssystem dunkel eingestellt ist. Für dieselben Namen liegt eine dunkle Palette bereit. Sie gilt
nur, wenn am `<html>` das Attribut `data-theme="dark"` steht, und noch setzt nichts dieses Attribut.
Namen statt Farbbegriffe, damit `text-ink-2` in beiden Paletten stimmt.

| Token | Rolle | Hell | Dunkel |
|---|---|---|---|
| `canvas` | Seitengrund | `#ffffff` | `#0e1722` |
| `surface` | Flächen: Felder, Header, Tab-Leiste, Sheets, die umrandete Fläche | `#ffffff` | `#142030` |
| `surface-2` | ruhige Fläche: Hinweise, Tagesleiste, gedrückte Schaltflächen | `#f6f7f8` | `#1c2a3b` |
| `line` | Haarlinie zwischen Zeilen und um Flächen (Schmuck), Platzhalter beim Laden | `#dfe4ea` | `#2b3a4c` |
| `line-strong` | Rahmen von Bedienelementen (≥ 3:1 auf Weiß) | `#8693a3` | `#7b899b` |
| `ink`, `ink-2`, `ink-3` | Text in drei Stufen, alle ≥ 4,5:1 | `#10202f`, `#4a5868`, `#5f6d7e` | `#eef2f6`, `#b7c1cd`, `#97a3b2` |
| `accent` | MCI-Blau: alles, was handelt (Primär-Schaltfläche, Links, eigene Buchung, Jetzt-Linie, aktive Navigation) | `#004983` | `#7cb9f2` |
| `accent-hover` | Primär-Schaltfläche unter dem Mauszeiger und gedrückt | `#003a69` | `#a3cff7` |
| `accent-soft` | Auswahl, markierter Text | `#e4f0fb` | `#17324d` |
| `brand` | MCI-Orange: nur Markenlinie und Marke (siehe Regeln) | `#f49b00` | `#f49b00` |
| `danger` | zerstörende Handlung und Fehlertext, als Text und Rahmen | `#c22f3a` | `#ff8f98` |
| `danger-soft` | Fehlerhinweis, gedrückte Gefahr-Schaltfläche | `#fbe3e5` | `#3b1a1f` |
| `danger-hover`, `on-danger` | dunkleres Rot und Text auf Rot; derzeit ungenutzt, weil die Gefahr-Schaltfläche umrandet ist | `#a3252f`, `#ffffff` | `#ffaab1`, `#0e1722` |
| `free` / `free-soft` / `free-solid` | Status frei: Wort und Zeichen, getönte Fläche, Block | `#1b7f4b` / `#e3f3ea` / `#1b7f4b` | `#6dd49a` / `#12301f` / `#3fb97a` |
| `reserved` / `-soft` / `-solid` | Status reserviert | `#9a5b00` / `#fcf1cf` / `#f2b705` | `#f0c04a` / `#33270a` / `#9a5b00` |
| `occupied` / `-soft` / `-solid` | Status belegt | `#c22f3a` / `#fbe3e5` / `#c22f3a` | `#ff8f98` / `#3b1a1f` / `#e5525f` |
| `past` | vergangene Buchung in der Tagesleiste | `#b9c2cc` | `#56667a` |

Regeln:

- Orange ist nur die Marke: die 3 px hohe Linie ganz oben auf jeder Seite und der Punkt im
  Zeichen der Marke. Kein orangefarbener Text, keine orangefarbene Schaltfläche, kein Status in
  Orange. Reserviert ist gelb mit Schraffur, nicht orange.
- Blau handelt. Was blau ist, kann man anklicken oder gehört einem selbst (eigene Buchung, „jetzt“).
  Ein Link ohne eigene Klasse ist von selbst blau und unterstrichen, native Checkboxen und Radios
  sind über `accent-color` blau (beides in `index.css`); `Checkbox` und `Radio` aus `ui/` zeichnen
  Kästchen und Kreis selbst in `accent`.
- Farbe ist nie das einzige Merkmal. Status immer mit Zeichen und Wort (`StatusBadge`), reservierte
  Blöcke mit Schraffur, Fehler immer mit Text, Links unterstrichen oder als Schaltfläche, der aktive
  Navigationspunkt mit Balken und kräftigerer Schrift.
- Weißer Text steht nur auf `accent`, `ink`, `free` und `occupied`. Auf Gelb (`reserved-solid`) und
  auf den getönten Flächen steht Text in `ink`.
- Eine zerstörende Handlung ist umrandet: Text und Rahmen in `danger` auf Weiß. Nie eine rot
  gefüllte Schaltfläche, Rot als Fläche gehört dem Status „belegt“.
- Ausnahme Türanzeige (`/display`): Dort ist die Ampel selbst die Fläche über die ganze Breite
  (`free-solid`, `reserved-solid`, `occupied-solid`, für „geschlossen“ `ink`). Wort, Zeit und Zeichen
  stehen darauf in `on-accent`, auf Gelb in `ink`, auf `ink` in `surface` (Paare „Türanzeige“ in
  [tokens.md](tokens.md)). Unter der gelben Fläche liegt ein Band mit der Schraffur, ohne Text.
  Ist der Stand ohne Verbindung nicht mehr sicher, ist die Fläche keine Ampel: „Unbekannt“ in `ink`
  auf `surface-2`.
- Das Statuswort steht auf Weiß oder der ruhigen Fläche, nicht auf der getönten Statusfläche. Felder
  und umrandete Schaltflächen stehen auf Weiß, nicht auf der ruhigen Fläche. Beides erreichte sonst
  den Mindestkontrast nicht (zweite Tabelle in [tokens.md](tokens.md)). Wird die eigene Fläche
  eines Bedienelements ruhig (gedrückt, nur lesbar), wechselt sein Rahmen deshalb auf `ink-3`.
- Diagramme (Statistik): Daten in `ink-2` (Balken) und `ink` (Linie, Punkte), Gitter in `line`,
  Achsen in `ink-2`. Kein Blau (Diagramme handeln nicht), keine Statusfarben (Auslastung ist kein
  Raumstatus), kein Orange. Jedes Diagramm hat genau eine Reihe, die Überschrift nennt sie; Werte
  stehen als Zahl am Balken bzw. am höchsten Punkt und vollständig in der Tabelle daneben. Die
  Heatmap „Stoßzeiten“ ist ein Farbton von hell nach dunkel (`heat-1` bis `heat-4`: `ink` über
  `surface`) mit der Zahl in jeder Zelle und einer Legende mit Werten (Paare in [tokens.md](tokens.md)).
  Im Kontrastmodus (forced-colors) färbt der Browser SVG nicht um: Schrift, Balken, Linie und Punkte
  stehen dort in `CanvasText`, das Raster in `GrayText` (`StatsCharts.tsx`); die Stufen 1 bis 4 der
  Heatmap behalten Fläche und Zahl (`forced-color-adjust: none`) wie die Leiste der Belegung.
- Keine Verläufe als Schmuck, keine Schatten auf Flächen. Schatten (`shadow-float`) bekommen nur
  schwebende Ebenen: Sheet, Dialog, Toast.
- In der dunklen Palette ist das Blau hell und der Text darauf dunkel (`on-accent`); Flächen werden
  heller, je höher sie liegen (`canvas` < `surface` < `surface-2`). Wer den Umschalter baut, zieht
  drei Stellen nach, die dem Attribut noch nicht folgen: `theme-color` in `index.html` und im
  Manifest, `theme` am `Toaster` und das Zeichen der Marke (der orange Punkt hebt sich vom hellen
  Blau kaum ab).

## Typografie

Eine Schrift in zwei Stimmen: **Noto Sans Variable**, die Schrift der MCI-Website, selbst gehostet
über `@fontsource-variable/noto-sans` (kein Google-Fonts-CDN wegen DSGVO und Offline-PWA). Eingetragen
sind die Zeichensätze latin, latin-ext, cyrillic und cyrillic-ext der Variante mit Breiten-Achse; die
`@font-face`-Regeln mit `unicode-range` stehen in `index.css`. Der Browser lädt eine Datei nur, wenn
Zeichen aus ihrem Bereich vorkommen (kyrillische Namen von Gebäuden und Räumen); im Cache der PWA liegt
nur latin. Fallback: Systemschrift.

- **Lesestimme** (normale Breite): Fließtext 16 px mit 1,5-facher Zeilenhöhe, Gewicht 400.
  Beschriftungen, Navigation und Schaltflächen 15 px mit Gewicht 500 bis 600. Angaben und Hinweise
  13 bis 14 px in `ink-2`.
- **Schildstimme** (Klasse `schild`): schmal (`font-stretch: 75%`), fett (700), Zeilenhöhe 1,
  Laufweite 0, tabellarische Ziffern. Für Seitentitel, Uhr und Countdown, Raumcodes wie `I-0.12`,
  Gebäudenamen, Zeitspannen in Buchungszeilen und das Wort „MCI“ in der Marke. Nie unter 18 px, nie
  für Sätze. Die Größe kommt von einer `text-`Klasse daneben: `schild text-display`.

| Stufe | Größe / Zeilenhöhe | Verwendung |
|---|---|---|
| `text-display` | 3,5 rem / 1 | Schildstimme: Seitentitel am Desktop, Uhr, Countdown, Raumcode als Seitentitel |
| `text-5xl` | 3 rem / 1 | Schildstimme: Seitentitel und Uhr am Tablet |
| `text-4xl` | 2,5 rem / 1 | Schildstimme: Titel der Anmeldung, Kennzahlen der Statistik |
| `text-3xl` | 2,25 rem / 2,5 rem | große Titel in der Lesestimme |
| `text-2xl` | 1,75 rem / 2,125 rem | Schildstimme: großer Status, Kennzahlen; Raumname neben dem Code |
| `text-xl` | 1,375 rem / 1,75 rem | Schildstimme: Zeitspannen, „MCI“; Titel von Sheets und Dialogen |
| `text-lg` | 1,125 rem / 1,5 rem | Titel leerer Zustände, hervorgehobener Fließtext |
| `text-base` | 1 rem / 1,5 rem | Fließtext, Eingabefelder (nie kleiner: iOS zoomt sonst) |
| `text-label` | 0,9375 rem / 1,25 rem | Schaltflächen, Navigation, Statuswort, Hinweise |
| `text-sm` | 0,875 rem / 1,25 rem | Beschriftungen von Feldern, kleine Schaltflächen, Fehlertext |
| `text-meta` | 0,8125 rem / 1,125 rem | Angaben in Zeilen, Hinweise unter Feldern, Zeit zum Status |
| `text-xs` | 0,75 rem / 1 rem | Tab-Leiste, Stunden an der Tagesleiste |

Regeln: Die Laufweite ist überall 0. Seitentitel sind 56 px am Desktop, 48 px am Tablet und stehen
am Handy mit 26 px im Header. Zeilenlänge unter 80 Zeichen (`max-w-prose`). Alle Größen in rem; wer
die Schrift im Browser vergrößert, bekommt ein größeres Layout, kein kaputtes. Uhrzeiten außerhalb
der Schildstimme mit der Klasse `tnum`. Satzschreibung überall, keine Großbuchstaben-Labels, keine
Zierpunkte als Schmuck. Einzelgrößen außerhalb der Skala gibt es nur an festen Stellen: 26 px für
den Titel im Header am Handy, 32 px für den Titel der Anmeldung am Handy, 17 px für „Raumbuchung“
in der Marke und für die Hauptaktion am Handy.

Überschriften (eine Regel für alle Seiten, INT-76): `h1` ist der Seitentitel in der Schildstimme
(`PageTitle`). Jede `h2` steht in der Schildstimme `text-2xl` („Filter“, „Buchen“, „Woche“, Gebäude
der Raumliste, „Über den Raum“, „Alle Tags“), Unterabschnitte (`h3`) in `schild text-xl` (Räume der
Liste, „Zugang“, „Öffnungszeiten“, „Weitere Angaben“). Titel von Sheets stehen wie eine `h2` in
`schild text-2xl`; Dialoge stellen Fragen („Tag „…“ löschen?“) und bleiben deshalb in der Lesestimme.

## Layout

Das Layout wechselt an zwei Stellen: bei 768 px (Tailwind `md`) und bei 1024 px (`lg`). Gezeichnet
ist bei 390, 768 und 1440 px.

| | Handy: bis 767 px (gezeichnet bei 390, funktioniert ab 320 ohne seitliches Scrollen) | Tablet: 768 bis 1023 px | Desktop: ab 1024 px |
|---|---|---|---|
| Seitenrand | 16 px | 24 px | 32 px, Inhalt höchstens 1240 px breit |
| Oben | orange Linie 3 px, Header 56 px: Zeichen der Marke, Seitentitel in der Schildstimme 26 px, rechts die Uhrzeit (ab 360 px), die Glocke und das Zeichen für „Konto“, also höchstens zwei Zeichen neben dem Titel; bei vergrößerter Schrift (bei 320 px ab 104 %, bei 375 px ab 122 %) steht der Titel in eigener Zeile darunter | orange Linie 3 px, Header 64 px: Marke, Navigation, Standort (Zeichen und kurzer Text; bei Admins nur das Zeichen), die Glocke, das Zeichen für „Konto“; ohne Name und Rolle | orange Linie 3 px, Header 64 px: Marke, Navigation, Standort (bei Admins der Text erst ab 1280 px), die Glocke, Name und Rolle mit dem Zeichen davor (Link zu „Konto“) |
| Navigation | Tab-Leiste unten, 64 px (2 Tabs für Mitarbeitende und Studierende, 4 für Admins) | im Header | im Header |
| Seitentitel | im Header (26 px); Raumcodes als großer Titel bis 56 px | Kontextzeile und `<h1>` in der Schildstimme 48 px | Kontextzeile und `<h1>` in der Schildstimme 56 px |
| Spalten | eine | eine; eine Seitenspalte rückt über den langen Inhalt, wenn sie die Hauptaktion trägt, sonst darunter. Die Raumliste hat hier keine Filterspalte: „Filter“ öffnet wie am Handy ein Sheet, Liste und Zeitplan bekommen die volle Breite | zwei (Raumliste: Filter links in 16 rem) |
| Raumzeilen (`rooms/RoomRow.tsx`) | Zeile 1: Code und Name links, Status rechts; Zeile 2: Angaben (ohne Ausstattung); Zeile 3: Tagesleiste 24 px, volle Breite | Zeile 1: Code und Name, darunter Angaben, rechts Status und Aktion; Zeile 2: Tagesleiste 32 px, volle Breite | ab 1280 px eine Zeile: Angaben 17 rem, Status 9,5 rem, Tagesleiste, Aktion 6 rem, darüber die Stunden; von 1024 bis 1279 px wie am Tablet (neben der Filterspalte reicht die Breite nicht) |
| Angaben der Raumseite (`RoomFactList`) | zwei Spalten, Zeilen mit Haarlinien | drei Spalten mit senkrechten Haarlinien | von 1024 bis 1279 px wie am Tablet (neben „Buchen“ brach in einer Zeile jede Angabe um); ab 1280 px eine Zeile, jede Spalte so breit wie ihr Inhalt (`grid-cols-[repeat(6,auto)] justify-start`); eine zu lange Angabe (viele Tags) bekommt den Rest und bricht um, die Seite scrollt nie seitlich |
| Tagesplan eines Raums | senkrecht, Stundenzeilen 40 px | senkrecht, Stundenzeilen 44 px | senkrecht, Stundenzeilen 44 px, neben der Buchungsfläche. Umgesetzt ist die waagrechte Woche ab heute neben „Buchen“ (ab 1024 px), darunter (am Handy und Tablet „Buchen“ zuerst); gebucht wird im Buchungsdialog (INT-27), nicht in einem festen Formular daneben |
| Hauptaktion | volle Breite, 52 bis 56 px hoch, am Ende des Inhalts | volle Breite ihrer Fläche, 52 px | in ihrer Fläche, 52 px |
| Felder | 48 px hoch, eines pro Zeile | 44 px hoch, zwei pro Zeile, wo sie kurz sind | 44 px hoch, zwei pro Zeile |
| Tabellen (Buchungslisten, Verwaltung) | jede Zeile wird ein gestapelter Block: zuerst die Zeitspanne in der Schildstimme, dann der Raum, dann Status und Aktion in einer Zeile | Zeilen ohne die weniger wichtigen Spalten (Gebäude) | volle Zeilen |
| Trefferflächen | mindestens 44 × 44 px, 8 px Abstand | ebenso | mindestens 44 px hoch für alles in einer Liste |

Dazu gilt auf jeder Breite:

- Bis 320 px darf nichts horizontal scrollen (WCAG 1.4.10), deshalb hat die Seite keine feste
  Mindestbreite. Breite Tabellen scrollen in ihrem eigenen Kasten.
- Header und Tab-Leiste sind deckend weiß mit einer Haarlinie zum Inhalt. Der aktive Eintrag steht
  in `ink` mit halbfetter Schrift und trägt einen 3 px hohen Balken in `accent`: im Header an der
  Unterkante, in der Tab-Leiste an der Oberkante. Inaktive Einträge stehen in `ink-2`.
- Der Standort im Header (`booking/LocationControl`, INT-29) ist eine Schaltfläche ohne Rahmen mit
  Stecknadel (durchgestrichen, solange man nicht im MCI-Netz ist) und ab 768 px dem kurzen Text
  („Nicht im MCI-Netz“ bzw. „MCI I“). Admins haben vier Einträge in der Navigation; bei ihnen steht
  der Text erst ab 1280 px, darunter scrollte der Header sonst seitlich; zwischen 1024 und 1279 px
  sind bei ihnen die Abstände im Header enger (24 px, rechts 12 px), damit „Admin Demo“ ganz
  bleibt, von 768 bis 1023 px 20 px und rechts 12 px, sonst stünde das Konto bei 768 px 10 px im
  Seitenrand (INT-14). Ein langer Gebäudename (bis 100 Zeichen) wird auf 9 rem gekürzt (`truncate`,
  ganz im `title`), „Nicht im MCI-Netz“ passt ganz. Der Name sagt immer alles:
  „Standort (Simulation): Nicht im MCI-Netz, ändern“. Unter 768 px hat der Standort keine
  Schaltfläche im Header (INT-14, sonst bräche der Titel im Wort um); geändert wird er dort auf der
  Seite „Konto“ (Abschnitt „Standort“) oder im Buchungsdialog. `LocationControl` bleibt trotzdem
  eingebunden: Die Frage nach dem Anmelden kommt auch am Handy, und die Live-Region sagt die Wahl.
  Schließt die Frage und ist die Schaltfläche nicht zu sehen (oder hat niemand sie benutzt), steht
  der Fokus auf dem Inhalt (`#main`), wie nach einem Seitenwechsel, nie auf `body`.
- Im Header am Handy stehen rechts die Uhrzeit (ab 360 px), die Glocke (INT-34) und das Zeichen der
  Person (`UserRound`, Name „Konto“, INT-14), beide 44 × 44 px; das Konto rückt wie vorher
  „Abmelden“ 8 px in den Seitenrand. So stehen höchstens zwei Zeichen neben dem Titel. Ab 768 px steht
  davor der Standort; ab 1024 px sind Name und Rolle selbst der Link zum Konto, mit demselben Zeichen
  davor (sonst sähen sie aus wie Text). Auf `/konto` trägt er `aria-current="page"` und, weil dort
  kein Eintrag der Navigation aktiv ist, den 3 px hohen Balken in `accent` an seiner Unterkante (als
  Rahmen eines `::before`, bleibt im Kontrastmodus). Er hat einen durchsichtigen 1-px-Rahmen, den
  erst der Kontrastmodus zeigt. Reihenfolge für Auge und Tastatur: Skip-Link, Marke, Navigation,
  Standort, Glocke, Konto. „Abmelden“ steht nicht im Header, sondern auf der Seite „Konto“ in der
  Randspalte des Titels (Vorschlag aus INT-14, CLAUDE.md „Offene Fragen“): Mit Standort, Glocke,
  Konto und „Abmelden“ brach am Handy jeder Titel im Wort um, bei 768 px lief „Abmelden“ aus dem
  Bild, bei 1024 px war „Admin Demo“ auf 0 px gekürzt. Die Uhrzeit steht ab 360 px (22,5 rem) da;
  darunter überlässt sie dem Titel den Platz. Der Seitentitel im Header wird nie abgeschnitten:
  Reicht der Platz nicht (lange Titel wie „Alle Buchungen“), bricht er zwischen den Wörtern um (jedes
  Wort steht in einem eigenen Kasten, `inline-block`); ein Wort, das allein nicht in die Zeile
  passt, bricht an einer Silbe mit Strich um („Ver-wal-tung“), nie mitten in der Silbe. Die Silben
  stehen als weiche Trennstriche in `components/headerTitle.ts` (wie die Tab-Leiste in INT-46,
  `tabLabel.ts`), nur im Titel fürs Auge; die Überschrift `h1` und der Dokumenttitel bleiben ohne.
  Ein neuer Seitentitel bekommt dort seine Silben (`headerTitle.test.ts` prüft jedes Wort mit mehr
  als fünf Buchstaben). Gemessen am 08.11. bei 320 bis 414 px (Schritt 4 px) und 100 bis 200 %
  Schrift (der Seite in Schritten von 1 %, des Browsers in ganzen Pixeln) auf allen Seiten, die
  Admins und Mitarbeitende erreichen: kein Umbruch im Wort, nichts abgeschnitten, auch ohne die
  Silben; am knappsten ist „Verwaltung“ bei 320 px und 200 % mit 254 von 256 px. Die Silben sind
  die Reserve für andere Schriftbilder und neue Titel. Die
  Namen in der Tab-Leiste werden ebenfalls nicht abgeschnitten, brechen aber bei Admins (vier Tabs)
  schon mit leicht vergrößerter Schrift mitten im Wort um, ohne Trennstrich, denn Chrome unter
  Windows trennt Deutsch nicht. Gemessen mit der Schrift der Seite in Schritten von 1 % (08.11.): bei
  320 px ab 106 bis 109 % (bei 110 % „Buchunge|n“, „Verwaltun|g“), bei 360 px ab 120 bis 122 %, bei
  375 px ab 124 bis 127 %, bei 390 px ab 129 bis 132 %, bei 414 px ab 139 bis 141 %; bei 320 px und
  200 % dazu „Räu|me“ und „Statis|tik“. Die zwei Tabs der Mitarbeitenden und Studierenden brechen nie
  im Wort. Behoben wird das im Zoom-Teil der WCAG-Prüfung (INT-46), nicht in INT-14 (TASKS.md INT-14,
  „Offen“). Ist der Header schmaler als 19,25 rem (bei
  Standardschrift nie, ab 320 px sind es 20 rem; bei 320 px ab 104 % Schrift, bei 375 px ab 122 %,
  bei 150 % Schrift bis 461 px), steht der Titel in einer eigenen Zeile unter Marke, Glocke und
  Konto, und der Header wird höher: Daneben blieben bei 320 px und 150 % Schrift 82 px, und er brach
  Buchstabe für Buchstabe um. Diese beiden Schwellen am Handy (eigene Zeile, Uhr) messen in rem die
  Breite des Headers (Container Query `@container/header`), damit vergrößerte Schrift mitzählt, ob
  sie aus dem Browser oder aus der Seite kommt; eine Media Query sähe nur die des Browsers. Der
  Wechsel bei 768 px (Navigation im Header statt Tab-Leiste) ist dagegen eine Media Query: Mit der
  Schriftgröße des Browsers wandert er mit (bei 150 % erst ab 1152 px), eine nur in der Seite
  vergrößerte Schrift (Stil der Seite, möglicherweise „Nur Text zoomen“ in Firefox, nicht geprüft)
  lässt den Header ab 768 px dagegen seitlich überlaufen. Geprüft in `e2e/header.spec.ts` (320 bis
  1280 px, die Breiten um 360 px, 150 und 200 % Schrift) und `e2e/users.spec.ts` bei 320 px.
- Am Handy zählt die Haarlinie zur gezeichneten Höhe von Header (56 px) und Tab-Leiste (64 px), ab
  768 px liegt sie unter den 64 px des Headers. Seitenrand und Breite kommen von der Klasse
  `page-frame`, die Zeile des Headers von `header-row` (beide in `index.css`); der Startrahmen in
  `RequireAuth` nutzt dieselben Klassen, damit die Marke beim Laden nicht springt.
- Die Anmeldung ist bis 1023 px einspaltig (blauer Block oben, Formular darunter, höchstens 400 px
  breit) und ab 1024 px zweispaltig. Eine eigene Zeichenfläche für das Tablet gibt es nicht; es
  folgt der Regel „eine Spalte“ aus der Tabelle oben.
- Ab 1024 px behält die Navigation im Header die Breite ihrer Einträge; ein langer Name rechts wird
  gekürzt (`truncate`, voller Name im `title`).
- Fokussierte Elemente landen nie unter Header oder Tab-Leiste: `scroll-padding` am `html` hält
  deren Höhe frei (`--header-block`, `--tabbar-height`). `--header-height` ist am Handy 56 px und ab
  768 px 64 px; `--header-block` ist die ganze Höhe des Headers (Safe-Area, Markenlinie, Zeile), in
  `index.css` daraus gerechnet und vom `Layout` mit der gemessenen Höhe überschrieben
  (`components/useHeightProperty`, `ResizeObserver`): Steht der Titel bei großer Schrift in eigener
  Zeile, ist der Header bei 320 px 139 px (150 %) bzw. 184 px (200 %) hoch statt 59 px; mit den
  Tokens lagen Fokus, das Ziel von „Zeit wählen“ und Toasts dann darunter (Prüfung INT-14). Wer die
  Höhen ändert, ändert die Variablen. Die Tab-Leiste wächst bei Admins und 200 % Schrift ebenfalls
  (145 statt 128 px bei 320 px); die 0,75 rem Luft von `scroll-padding-bottom` decken das ab,
  gemessen wurde dort nichts verdeckt.
- Listen sind Zeilen, keine Karten: getrennt durch eine Haarlinie (`border-t border-line`), mit 12
  bis 16 px Innenabstand oben und unten. Eine umrandete Fläche (`Surface`) bekommt nur das eine
  Objekt, um das es auf dem Bildschirm geht, etwa die nächste Buchung oder das Buchungsformular. Die
  Raumliste war bis INT-76 ein Kartenraster; seitdem ist sie wie gezeichnet eine Tafel aus Zeilen.
- Werte aus Daten, die nebeneinander stehen (Gebäude, Stockwerk, Adresse), sind einzeln isoliert
  (`<bdi>`, `JoinedValues`): Ein arabischer Name zöge sonst Komma und Ziffern des Nachbarn auf seine
  Seite (Bug INT-86).
- Inhalt linksbündig, auch in leeren Zuständen.
- Radien: Bedienelemente 4 px (`rounded-control`), Flächen 6 px (`rounded-card`), Sheets und
  Dialoge 8 px (`rounded-sheet`), Blöcke der Tagesleiste 2 px (`rounded-block`). Rund ist nur das
  Statuszeichen.
- Trefferfläche mindestens 44 × 44 px; sichtbar sind Schaltflächen 36, 44 oder 52 px hoch, die
  Hauptaktion am Handy 56 px. Was
  kleiner als 44 px ist, bekommt mit der Klasse `hit-44` auf Touch-Geräten eine unsichtbare, größere
  Trefferfläche. Zwischen kleinen Schaltflächen mindestens 8 px Abstand.
- Landmarken nur für die festen Bereiche einer Seite (Header, Navigation, `main`, Filter, die
  Abschnitte einer Seite mit eigener Überschrift). Was sich je Datensatz wiederholt (Gebäude und
  Stockwerke in Raumliste und Verwaltung), ist eine Gruppe (`role="group"` mit
  `aria-labelledby`), keine `section` mit Namen: sonst füllt jede Zeile die Liste der Landmarken.
  Auch Sheets und Dialoge legen keine an: Kopf und Fußzeile sind `div`, nicht `header`/`footer`
  (sonst stünde in jedem Sheet ein „banner“ und ein „contentinfo“, die zur Seite gehören).
- Namen aus Daten (Gebäude, Stockwerk, Raum, Tag) können lang und ohne Leerzeichen sein
  (Komposita, bis 100 Zeichen): wo sie stehen, bricht der Text mit `wrap-anywhere` um, statt die
  Seite seitlich scrollen zu lassen oder abgeschnitten zu werden. `wrap-anywhere` statt
  `wrap-break-word`, weil es auch in Flex- und Grid-Zellen wirkt. `Dialog`, `Sheet` (Titel und
  Beschreibung), `Notice`, `EmptyState`, Toasts und `PageTitle` erledigen das selbst; ein
  `ToggleButton` mit Namen bekommt `wrap`. Geprüft bei 320 px mit `e2e/long-names.spec.ts`.

### Große Schrift am Handy (INT-46)

Ziel: Von 320 bis 414 px Breite und bis 200 % Schrift (egal ob der Browser oder die Seite sie
vergrößert; viele Android-Handys stehen auf 115 bis 130 %) scrollt keine Seite seitlich, nichts wird
abgeschnitten, und Wörter der App brechen nur zwischen Wörtern oder an einer Silbe mit Trennstrich
um. Was davon gemessen ist und was noch fehlt, steht in [../wcag-pruefung.md](../wcag-pruefung.md)
(„Große Schrift am Handy“). Chrome unter Windows trennt Deutsch nicht (`hyphens-auto` wirkt dort
nicht), deshalb gilt:

- Was nebeneinander steht und zusammen nicht mehr passt, rutscht untereinander. Reihen von
  Umschaltern und Schaltflächen haben `flex-wrap` („Ansicht“, „Darstellung“, „Zeitraum“,
  „Umbenennen“ und „Löschen“ bei Tags); Einträge der `SubNav` brechen zusätzlich zwischen ihren
  Wörtern um (zeilengleich wie in INT-14). Zeilen mit Spalten stapeln über eine Container Query in rem, deren Schwelle mit der
  Schrift wächst: Raumzeile (Status unter dem Namen, wenn die Zeile schmaler als 16 rem ist),
  Gebäude der Raumliste (Zahl der Räume unter dem Namen, 15 rem), Zeilen in „Meine Buchungen“ und
  „Alle Buchungen“ (Status und „Stornieren“ untereinander, 15 rem), Aktionen der Fläche „Aktuell“
  (je eine Zeile, 15 rem), Angaben der Raumseite (eine Spalte, 17 rem). Am Handy ist der Status
  einer Raumzeile höchstens 8 rem breit (`fit-content`): Nach Schluss nahm „öffnet morgen um 07:00“
  sonst so viel Platz, dass schon bei Standardschrift „Besprechun|g“ umbrach.
- Text neben einem Icon (`Notice`, Zugang in der Fläche „Aktuell“ und auf der Raumseite) ist
  mindestens 8 em breit (`flex-wrap` an der Zeile, `flex-[1_1_8em]` am Text), sonst steht er unter
  dem Icon über die volle Breite. Auf der Raumseite brach ohne das „Schlüsselbo|x.“ bei 320 px und
  200 %.
- Schaltflächen mit langer Beschriftung bekommen `wrap` („Gebäude anlegen“, „Jetzt buchen“, „Zeit
  wählen“, „Zu meinen Buchungen“, „Vorherige Seite“/„Nächste Seite“, „Filter zurücksetzen“, „6 Räume
  anzeigen“, „Zu den Räumen“ auf der 404-Seite und auf „Kein Zugriff“, „Stockwerk anlegen“ und
  „Raum anlegen“ in der Verwaltung, „Gebäude deaktivieren“, „Raum deaktivieren“, „Stockwerk
  löschen“ und „Wieder aktivieren“ in ihren Sheets, die Aktionen jeder Rückfrage). Bei 320 px und
  200 % ragte ohne `wrap` schon „Zeit wählen“ 6 px hinaus, „Gebäude deaktivieren“ 105 px. Passt die
  Hauptaktion auch so nicht („Einchecken“ bei 200 %), bekommt sie unter 11 rem Breite weniger
  Innenabstand und die Schrift der mittleren Größe.
- Öffnungszeiten der Verwaltung: Tag und Haken stehen in einer Zeile mit `flex-wrap`; passt beides
  nicht nebeneinander, rutscht der Haken unter den Tag. Im Raster mit `minmax(0,1fr)` für den Tag
  lag der Tag sonst unter dem Haken („Donnerstag“ bei 320 px und 200 % 149 px, beim Raum mit „Wie
  das Gebäude“ schon ab 125 %).
- Formulare im Sheet: Ist das Sheet schmaler als 20 rem (`@max-[20rem]/sheet:`; bei 320 px, sobald
  die Schrift größer als 100 % ist), stehen Beginn und Ende untereinander und die vier Umschalter
  „Dauer“ in zwei Spalten statt vier. Ein Zeitfeld ist so breit, wie die Sprache des Browsers es
  formatiert (gemessen bei 200 %: „11:30“ rund 180 px, „11:30 AM“ rund 240 px); zwei passten nicht
  mehr nebeneinander und schnitten die Minuten ab, die Umschalter waren schmaler als „120 Min“. Ein
  `fieldset` um Felder bekommt `min-w-0` (wie im Buchungsdialog): Sonst ist es mindestens so breit
  wie sein breitestes Datumsfeld und ragte im Filter-Sheet über den Rand.
- `Skeleton` ist nie breiter als sein Platz (`max-w-full`): Breiten in rem wachsen mit der Schrift
  (`w-40` sind bei 200 % 320 px).
- `Surface` mit `padding="lg"` hat am Handy höchstens ein Sechzehntel der Fensterbreite als
  Innenabstand: bei Standardschrift 20 px wie gezeichnet, bei 320 px und 200 % ebenfalls 20 statt
  40 px.
- `Sheet`: Seitenränder von Kopf, Inhalt und Fußzeile höchstens 6,25 % der Fensterbreite (bei
  320 px 20 px wie gezeichnet; vorher wuchs der Inhalt mit der Schrift mit, bei 200 % 40 px, und
  begann 20 px weiter innen als Titel und Fußzeile); ist das Sheet schmaler als 13 rem
  (`@container/sheet`), bricht der Kopf um, und der Titel bekommt die volle Breite („Buchung
  bestätigt“ brach bei 200 % sonst als „Buch|ung bestä|tigt“ um). Die Zeilen sind zeilengleich aus
  INT-14 übernommen, ohne die Zeile des Titels (sie grenzt an `badge` aus INT-29): Bis INT-14
  gemergt ist, steht „Schließen“ dann unter dem Titel, danach darüber. Die Zeile des Inhalts trägt
  deshalb auch schon `low:flex-none low:overflow-visible` aus INT-29; die Variante `low` gibt es
  erst mit INT-29, bis dahin erzeugen die zwei Klassen nichts.
- `Dialog` (Rückfrage): Ränder höchstens 5 bzw. 6,25 % der Fensterbreite, Titel und Aktionen
  zeilengleich aus INT-14. Passt ein einzelnes Wort einer Aktion samt Innenabstand nicht in die
  Schaltfläche („Auschecken“ bei 320 px und 200 %: 175 px Text, 166 px Platz), bekommt sie
  `px-[min(1.25rem,6.25vw)]!` wie in `UserStatusDialog` (INT-14); bei 100 % sind das 20 px wie
  `px-5`.
- Fokus beim Umlauf: `Sheet` und `Dialog` holen ein Element, das per Tastatur den Fokus bekommt und
  nicht ganz zu sehen ist, ins Bild (`ui/useRevealFocus`). Die Fokusfalle von Radix setzt den Fokus
  beim Umlauf (Tab vom letzten, Umschalt+Tab vom ersten Bedienelement) ohne zu scrollen; bei großer
  Schrift scrollt das Sheet als Ganzes (`low:`) und die Rückfrage in sich, das Ziel lag dann bis
  5 768 px außerhalb des Bildes. Eigene Fenster nutzen `Sheet` oder `Dialog`. Klebt in einem
  Scrollbereich etwas (Kopf, Fußzeile), gehört seine Höhe als `scroll-padding` an den Bereich; der
  Hook zieht sie ab. Der Autofokus beim Öffnen scrollt nicht (offen, siehe Prüfprotokoll). Bei
  Datums- und Zeitfeldern holt Chrome auch bei einem gewöhnlichen Tab nur das Segment ins Bild; dort
  scrollt der Hook auch bei 100 % den Rest nach.
- Baum der Verwaltung: Einrückungen höchstens 8,75 bzw. 6,25 % der Fensterbreite (bei 320 px 28 und
  20 px wie gezeichnet; bei 200 % sonst 56 und 40 px, Raumnamen brachen dann mitten im Wort), Plätze
  und Zugangsart einer Raumzeile brechen um (`max-w-full`).
- Ein Wort der App, das bei 320 px und 200 % allein nicht in seine Zeile passt, bekommt weiche
  Trennstriche (U+00AD) an den Silben: die Namen der Tab-Leiste und „Öffnungs-zeiten“ auf der
  Raumseite. Die Silben der Tab-Leiste stehen in `components/tabLabel.ts`, je Silbe höchstens vier
  Buchstaben, denn ein Viertel von 320 px fasst bei 200 % gerade „chun-“; ein neuer Eintrag der
  Tab-Leiste braucht dort seine Silben (`tabLabel.test.ts` prüft das). Die Namen haben dafür nur
  2 px Innenabstand je Seite. Sichtbar steht die Form mit Trennstrichen (`aria-hidden`), vorgelesen
  wird der Name ohne (`sr-only`), wie bei `PageTitle` mit `heading`: Chrome nähme U+00AD sonst in
  den Namen auf. Ebenso „Stock-werk anlegen“ in der Verwaltung (Name „Stockwerk anlegen in …“ in
  `sr-only`): Ein `aria-label` neben dem sichtbaren Text mit Trennstrich geht nicht, axe meldet dann,
  dass der sichtbare Text nicht im Namen steht (`label-content-name-mismatch`).
- Wörter aus Daten (Namen von Räumen und Gebäuden, Adressen, E-Mail, Tags, Abholhinweis), die
  länger als ihre ganze Zeile sind, brechen weiter mit `wrap-anywhere` irgendwo um, etwa
  „Universitätsstraße“ in der Verwaltung ab 175 % oder „Besprechung“ in der Fläche „Aktuell“ und im
  Titel der Raumseite bei 200 %. Ein Raumcode darf am Bindestrich umbrechen („IV-|1.02“). Wo der
  Browser Deutsch trennen kann (laut Herstellern Safari, Firefox, Chrome unter Android und macOS;
  nicht geprüft), setzt `hyphens-auto` dort einen Trennstrich.

Geprüft in `e2e/large-text.spec.ts` (320 px, Schrift des Browsers auf 125 bis 200 %). Offen
(TASKS.md, INT-46): der Titel im Header am Handy (kommt mit INT-14; bis dahin verdeckt der Kopf
mit Schrift der Seite bei 200 % den Inhalt) und die Höhe von Sheets bei 175 und 200 % auf kleinen
Handys: Bei 320 × 640 px und 200 % sind Kopf (408 px) und Fußzeile (257 px) von „Raum buchen“
zusammen höher als das Sheet (576 px). Der scrollende Inhalt dazwischen ist bei 200 % auf allen
Breiten (640 und 568 px Höhe) nur 32 px hoch, Felder und Umschalter bleiben zum größten Teil
verdeckt (Datum, Beginn, Ende je 64 von 96 px); „Buchen“ ragt unten 21 px hinaus (360 × 640 px:
23 px), „Abbrechen“ auf allen Breiten. Bei 175 % und 640 px Höhe sind die Felder bis 390 px Breite
41 bis 56 px verdeckt, bei 568 px Höhe auf allen Breiten. INT-29 lässt bei wenig Höhe das ganze
Sheet scrollen (`low:`, nur mit Schrift des Browsers; im Probe-Merge mit INT-14 dann alles
erreichbar); danach neu messen. Auswahlfelder (`select`) brechen nicht um, ihr gewählter Text ist
bei 200 % abgeschnitten („Nicht im MCI-Netz“, „Alle Räume“); ein eigenes Auswahlfeld wäre die
Lösung.

## Komponenten

Die Basiskomponenten liegen in `frontend/src/components/ui/`. Neue Komponenten nutzen diese, statt
Tailwind-Klassen zu wiederholen. `Brand` und `PageTitle` gehören zum Rahmen der App und liegen
daneben in `frontend/src/components/`. Komponenten schalten den globalen Fokusrahmen nie ab: Der
Fokus sieht an jedem Bedienelement gleich aus (3 px in `focus`, 2 px Abstand; in Header und
Tab-Leiste nach innen versetzt, weil ihn sonst der Rand abschneidet). Ohne Rahmen bleiben nur
Behälter, die den Fokus per Skript bekommen (Dialog, Sheet, `main`).

| Komponente | Wofür | Regeln |
|---|---|---|
| `Brand` | Marke im Header und auf der Anmeldung | Zeichen (28 px, MCI-Blau, zwei weiße Balken und ein orangefarbener), „MCI“ in der Schildstimme 22 px, „Raumbuchung“ 17 px mit Gewicht 500. `inverted` für blauen Grund (weißes Zeichen, weiße Schrift), `compact` nur das Zeichen, `responsive` für den Header (unter 768 px nur das Zeichen, ab 768 px mit „MCI“, ab 1024 px der ganze Schriftzug). Das Zeichen ist Schmuck; den Namen liefert der Schriftzug oder der Link, der die Marke trägt. `BrandLine` aus derselben Datei ist die 3 px hohe orange Linie ganz oben auf jeder Seite. |
| `Clock` | aktuelle Uhrzeit in der Schildstimme | Im Header am Handy (22 px) und ab 768 px rechts im Titelblock der Räume (48 px, ab 1024 px 56 px). Minutengenau, stellt sich beim Zurückkommen aus dem Standby neu. Für Screenreader ausgeblendet. Uhr, Datum der Kontextzeile und Anmeldung teilen sich den Hook `useMinuteClock` und die Formate in `lib/time.ts`. Alle Uhrzeiten und Tage der App sind Wiener Zeit, auch auf Geräten in einer anderen Zeitzone: Formate nur über `zonedFormat` (`lib/time.ts`), Rechnen mit Tagen und Uhrzeiten nur über `lib/zone.ts` (ESLint sperrt Getter und Konstruktoren in Ortszeit). |
| `PageTitle` | Titelblock jeder Seite | Kontextzeile (15 px, `ink-2`: das Datum oder worum es geht) über einer `<h1>` in der Schildstimme, rechts eine Randspalte für Kennzahl oder Aktion (am Handy links). Ohne Kontextzeile bleibt ihr Platz ab 768 px frei, damit die Überschrift auf jeder Seite gleich hoch steht. Am Handy steht der Titel im Header, in Kurzform, wo es eine gibt („Buchungen“; `headerTitleFor` in `navigation.ts`); die `<h1>` bleibt für Screenreader im Dokument. Für Unterseiten: `back` setzt den Rückweg als Link mit Winkel über den Titelblock („Zurück zur Raumliste“); mit `viaHistory` (die Seite kam von genau diesem Ziel) geht der Klick im Verlauf zurück, statt einen Eintrag anzulegen, `heading` gibt der Überschrift eine eigene sichtbare Form (Raumcode in der Schildstimme, Name daneben in der Lesestimme; vorgelesen wird `title`), `showOnPhone` zeigt sie auch am Handy, wo der Header dann nur die Art der Seite nennt („Raum“, wie auf der Zeichenfläche). Einen eigenen Dokumenttitel (Raumname) meldet eine Seite mit `useOwnDocumentTitle` (`components/documentTitle.ts`); `RouteAnnouncer` setzt ihn, solange die Seite offen ist, auch wenn sich Rolle oder Serverstatus ändern. `Today` aus derselben Datei schreibt das heutige Datum für die Kontextzeile aus und läuft mit der Uhr mit, auch über Mitternacht. |
| `Button` | jede Handlung | Varianten `primary` (blau gefüllt, eine pro Ansicht), `secondary` (weiß mit Rahmen in `line-strong`), `ghost` (deaktiviert ohne Fläche, sonst läse sie sich wie ein gewähltes Segment), `danger` (umrandet in `danger`, nie rot gefüllt). Größen 36, 44, 52 px; `lg` ist die Hauptaktion einer Ansicht und am Handy 56 px hoch mit 17 px Schrift, ab 768 px 52 px mit 15 px. Reagiert beim Drücken (Skalierung 0,97 und gedrückte Farbe auf `:active`), nicht erst beim Loslassen; die Übergänge dafür gehören allein der Klasse `pressable`. Ladezustand hält Breite und Aussehen der Variante: die Beschriftung wird unsichtbar und behält ihren Platz, der Spinner steht allein; grau ist nur eine deaktivierte Schaltfläche. Beim Laden bleibt sie fokussierbar (`aria-disabled` und `aria-busy` statt `disabled`, Klicks und Absenden sind gesperrt), damit der Fokus nicht auf die Seite fällt. Beschriftung sagt, was passiert („Buchen“, nicht „OK“). `asChild` für Links. `iconOnly` für die wenigen Schaltflächen nur mit Icon, immer mit `aria-label`. `wrap` für lange Beschriftungen, die bei großer Schrift umbrechen dürfen („Zum Kalender hinzufügen“ bei 150 % Schrift und 320 px): nie breiter als die Zeile, mindestens so hoch wie die Größe, mit dem Text wachsend, linksbündig (wie `wrap` bei `ToggleButton`). |
| `ToggleButton` | Auswahl aus wenigen Werten (Gebäude, Dauer) | 44 px. Gewählt: Fläche in `ink` mit heller Schrift; nicht gewählt: wie `secondary`. Der Zustand steht als `aria-pressed` am Element. Mehrere stehen in einem Element mit `role="group"` und Namen. Eine Wahl, die gerade nicht geht, bekommt `aria-disabled` und ist durchgestrichen. `compact` für eine Reihe gleich breiter Umschalter (Dauer): fast ohne Innenabstand, die Reihe gibt jedem `flex-1`. Im Kontrastmodus (forced-colors) trägt die gewählte Fläche die Auswahlfarben des Systems. |
| `Switch` | Ein Zustand, der sofort gilt (Lüftung im Gerätepanel, INT-38) | Muster „Switch“ der WAI-ARIA Authoring Practices: Schaltfläche mit `role="switch"` und `aria-checked`, Klick, Leertaste und Enter schalten. Den Namen gibt die Stelle daneben (`aria-labelledby` auf die sichtbare Beschriftung); das Wort „An“/„Aus“ neben dem Schieber ist nur sichtbar, vorgelesen wird `aria-checked`. Eckig mit 4 px Radius wie alle Bedienelemente, keine Pille: an ist die Fläche in `ink` mit hellem Schieber (wie gewählte Umschalter), aus ein weißes Feld mit Rahmen in `line-strong` und Schieber in `ink-2`. Der Schieber gleitet in 160 ms (`transform`), bei reduzierter Bewegung springt er. Mindestens 44 px hoch. Gesperrt mit `aria-disabled` (erreichbar, Haarlinie auf Weiß, Wort in `ink-3`, den Grund sagt die Stelle daneben); `busy`, solange eine Änderung unterwegs ist (`aria-busy`, Klicks werden ignoriert, Aussehen bleibt). Im Kontrastmodus an in `Highlight`/`HighlightText`, aus in `Canvas`/`CanvasText`, gesperrt `GrayText`. Für eine Wahl aus mehreren Werten bleibt es beim `ToggleButton`. |
| `TextField` | Texteingaben | Beschriftung sichtbar über dem Feld (14 px, Gewicht 500), Feld 44 px hoch (am Handy 48 px) mit Rahmen in `line-strong`, Hinweis darunter (13 px), Fehler darunter, beides per `aria-describedby`. Fehler sind keine Warnungen (`role="alert"`): nach dem Absenden springt der Fokus aufs erste Feld mit Fehler, der Screenreader liest Feld und Fehler dort vor, und `ErrorSummary` sagt höflich, wie viele es sind. Fehler, die beim Tippen entstehen (Filter, Buchungsdialog), meldet eine höfliche Live-Region des Formulars einmal. Schrift 16 px. Fehler sagen, was zu tun ist; der rote Rahmen bleibt auch bei Fokus. Pflichtfelder bekommen kein Sternchen, gekennzeichnet werden nur optionale Felder (`optional`). Nur lesbare Felder liegen auf der ruhigen Fläche mit dunklerem Rahmen (`ink-3`), deaktivierte zusätzlich mit gedämpftem Text. |
| `TextAreaField` | längere Texteingaben (Abholhinweis zum Schlüssel) | Gebaut wie `TextField`: Beschriftung darüber, Hinweis und Fehler darunter per `aria-describedby`, Rahmen in `line-strong`, Schrift 16 px, `optional` für die Kennzeichnung. Drei Zeilen hoch (mindestens 96 px), lässt sich nur in der Höhe ziehen. |
| `SelectField` | Auswahl aus einer längeren festen Liste (Gebäude im Filter) | Natives `<select>` mit sichtbarer Beschriftung, gleiche Maße und Rahmen wie `TextField` (44 px, am Handy 48 px, `line-strong`). Fokus über den gemeinsamen Fokusrahmen. Am Handy öffnet es die Auswahl des Systems. Für zwei bis vier Werte lieber `ToggleButton`. Ein natives Auswahlfeld bricht nicht um, es schneidet den gewählten Text am Innenabstand ab. Bei großer Schrift am Handy wachsen deshalb Innenabstand links und Platz für den Pfeil nicht mit (höchstens 3,75 % bzw. 12,5 % der Fensterbreite, der Pfeil höchstens 6,25 %, bei 320 px 12, 40 und 20 px wie bei Standardschrift; wie die Ränder von Sheet und Dialog), und ist das Feld schmaler als 9 rem (Container Query `@container/select`; bei 320 px ab rund 182 % Schrift der Seite bzw. 30 px Schrift des Browsers), steht sein Text eine Stufe kleiner (0,875 rem, nie unter 16 px, sonst vergrößert iOS beim Antippen). Bei Standardschrift ist kein Auswahlfeld der App schmaler als 12 rem (gemessen 320 bis 1440 px), dort ändert sich nichts. Vorher stand auf „Nutzer“ bei 320 px und 200 % „Mitarbeiten“ statt „Mitarbeitende“ und „Nur deaktiv“ (INT-14). Feste Werte einer Auswahl so kurz halten, dass sie bei 320 px und 200 % passen: Dort bleiben dem Text 202 px, „Mitarbeitende“ braucht in der kleineren Stufe 187 px; „Nur deaktivierte“ (213 px) hieß deshalb „Deaktiviert“. Längere Werte aus Daten (Raum, Stockwerk) bleiben bei großer Schrift abgeschnitten und sind in der Auswahl des Systems ganz zu sehen. Ein Raster mit Feldern nebeneinander braucht `grid-cols-1` statt der automatischen Spalte, sonst zieht ein breiter Inhalt (eine Schaltfläche mit langem Wort) alle Felder in den Seitenrand. |
| `Checkbox` | Ja/Nein-Schalter und Mehrfachauswahl | Natives Ankreuzfeld. `row`: Kästchen mit Text. `chip`: kompakte Mehrfachauswahl (Tags) mit Radius 4 px wie alle Bedienelemente, keine Pille; ausgewählt wie jeder Umschalter eine Fläche in `ink` mit heller Schrift und dazu ein Haken (12 px) als zweites Merkmal (bis INT-76 `accent-soft`: zwei Auswahlsprachen für dieselbe Handlung); lange Namen brechen im Chip um (`wrap-anywhere`, `min-w-0`). Im Kontrastmodus gewählt in `Highlight`/`HighlightText` ohne Anpassung durch den Browser (`forced-color-adjust: none`, wie `ToggleButton`): sonst legt er eine Fläche in `Canvas` hinter den Text, und der Name war unsichtbar; der Fokusrahmen ist dort `Highlight`. Fokusrahmen um die ganze Beschriftung, mindestens 44 px hoch. Das native Kästchen liegt unsichtbar deckungsgleich über der Beschriftung (`absolute inset-0 opacity-0` in der `relative` Beschriftung), nie als `sr-only`-Punkt: sonst scrollt ein Sheet beim Fokus nicht mit, und das Kästchen bleibt unter der Fußzeile (Bug INT-67). |
| `Radio` | eine Wahl aus wenigen Werten, die eine Folge haben (Standort, INT-29) | Natives `<input type="radio">` in einem `fieldset` mit `legend` und gleichem `name`; Pfeiltasten wählen, wie der Browser es kennt. Daneben die Beschriftung (16 px, `ink`) und darunter ein Hinweis (13 px, `ink-2`), der als Beschreibung am Feld hängt (`aria-describedby`); der Name ist nur die Beschriftung (`aria-labelledby`), obwohl ein Tipp auf die ganze Zeile wählt. Beschriftung und Hinweis brechen lange Namen um (`wrap-anywhere`). Zeile mindestens 44 px hoch, der Fokusrahmen liegt wie beim `Checkbox` um die ganze Zeile. Wie beim `Checkbox` liegt das native Feld unsichtbar deckungsgleich über der ganzen Zeile; der Kreis (20 px, Rand 2 px in `line-strong`, gewählt Rand und Punkt in `accent`) ist nur gezeichnet. Sonst scrollte beim Fokus nur der kleine Kreis ins Bild, und am Handy blieb der Hinweis der letzten Wahl unter der Fußzeile (wie Bug INT-67). Im Kontrastmodus setzt der Browser den Rand in Systemfarben, der Punkt steht in `CanvasText` (`forced-color-adjust: none`). Für zwei bis vier Werte ohne Folge lieber `ToggleButton`. |
| `SimulationBadge` | Kennzeichnung „Simulation“ (Standort-Dialog) | Kleines Schild wie im Leitsystem: Reagenzglas und „Simulation“ (13 px, halbfett, `ink-2`) mit Rahmen in `line-strong`, Radius 4 px. Keine Farbe, keine Pille, keine Großbuchstaben; steht neben dem Titel (`Sheet` mit `badge`). Den Zusammenhang sagt ein Satz in der Beschreibung („Im Betrieb erkennt das MCI-Intranet den Standort selbst.“). |
| `StatusBadge` | Raumstatus | Zeichen, Wort und Zeit: frei ist ein Ring, reserviert zur Hälfte gefüllt, belegt ganz gefüllt; daneben das Wort in der Statusfarbe und, mit `detail`, die Zeit in `ink-2` („bis 11:00“). Keine getönte Pille. Größen: `md` für Listen (Zeit unter dem Wort), `sm` kompakt in einer Zeile, `lg` der große Status der Raumseite (Wort in der Schildstimme). Nie eigene Statusfarben außerhalb der Tokens. Das Zeichen allein (`StatusGlyph`, Größe über `className` in `em`) gibt es nur für die Türanzeige. |
| `DayTrack` | ein Tag eines Raums als Leiste | 32 px hoch (`sm`: 24 px am Handy), ruhige Fläche mit einem Strich je Stunde, 07 bis 22 Uhr. Blöcke liegen in Prozent des Tages darauf: belegt rot, reserviert gelb mit Schraffur (Klasse `hatch`), die eigene Buchung blau, Vergangenes grau. Jeder Block ist ein `role="img"` mit Namen („Belegt 09:00 bis 11:30“). Die Jetzt-Linie ist 2 px in `accent`. Die Leiste ist ein Bild zum Status, nie die einzige Auskunft: belegt, eigene Buchung und vorbei trennt allein die Farbe, und die Namen der Blöcke erreichen nur Screenreader und den Mauszeiger. Daneben steht deshalb immer der Status als Text (`StatusBadge` mit Zeit), und wo mehrere Arten von Blöcken vorkommen, eine sichtbare Legende. |
| `Timeline` (in `frontend/src/timeline/`) | „Wann ist der Raum frei?“: ein Tag eines Gebäudes (Zeilen sind Räume) oder ein Tag bzw. eine Woche eines Raums (Zeilen sind Tage) | Die große, bedienbare Schwester von `DayTrack`: eigenes CSS-Grid, Spalten sind Viertelstunden in der Öffnungszeit, jede Zeile ein Subgrid. Spur wie die Tagesleiste (ruhige Fläche nur, solange geöffnet ist; geschlossen bleibt weiß; Stundenstriche; Jetzt-Linie 2 px in `accent`), Blöcke belegt rot, reserviert gelb mit Schraffur, die eigene Buchung blau, vorbei grau. In jedem Block steht ein Zeichen (voll, halb, Person) und, wo Platz ist, Wort und Zeit; daneben eine sichtbare Legende, deren Muster dieselben Zeichen tragen (ein schmaler Block zeigt nur das Zeichen). Zeilenköpfe (Raumcode in der Schildstimme bzw. Wochentag, „Heute“ in `accent`, „Geschlossen“ oder „Vorbei“ in `ink-2`) bleiben beim waagrechten Scrollen stehen. `role="grid"` mit Spaltenköpfen („Raum“ bzw. „Tag“ und je Stunde einer über ihre Viertelstunden, `aria-colspan`, nur für Screenreader) und einem Tab-Stopp: Pfeiltasten wandern, Pos1/Ende springen an Anfang und Ende der Zeile (mit Strg des Rasters), Eingabe oder Leertaste wählt eine freie Viertelstunde (die Leertaste beim Loslassen). Jede Zelle heißt „10:15 bis 10:30, frei“ oder nennt die ganze Buchung („belegt von 09:00 bis 11:30“), dasselbe steht unter dem Mauszeiger. Frei unter dem Mauszeiger und mit Fokus gestrichelt blau wie „Deine Auswahl“. Mit Maus ab 768 px ist eine Viertelstunde mindestens 8 px breit, sonst 24 px; dann scrollt das Raster in sich und beginnt bei „jetzt“; Stundenzahlen und die Beschriftung eines Blocks kleben dabei am Rand neben den Zeilenköpfen (Blöcke mit `overflow-clip`, nicht `overflow-hidden`, sonst klebt nichts). Die Legende nennt nur, was im Raster vorkommt (am Handy sonst drei Zeilen); die Muster „Frei“ und „Geschlossen“ tragen einen Rahmen in `line-strong` (3:1), „Geschlossen“ gestrichelt. Die Raumansicht zeigt einen Tag oder eine Woche ab heute (sieben Tage, nicht Montag bis Sonntag) und blättert nicht vor heute; ihre erste Woche ist dieselbe Abfrage wie Status und „Jetzt buchen“ der Raumseite. Umschalter „Darstellung: Zeitplan \| Liste“, die Wahl bleibt beim Blättern und Filtern stehen: Die Liste zeigt je Raum oder Tag eine Überschrift und darunter Buchungen und freie Zeiten als Zeilen mit Haarlinien, jede freie Zeit mit „Buchen“ (44 px), und sagt in Worten, wenn nichts mehr frei oder der Tag vorbei ist; sie ist die gleichwertige Alternative für Screenreader und kleine Bildschirme. Wählen füllt eine Stunde ab der gewählten Viertelstunde vor, höchstens bis zur nächsten Buchung. Gerechnet wird ohne React in `timeline/slots.ts`. Im Kontrastmodus behält die Spur ihre Farben (`forced-color-adjust: none`); der gestrichelte Rahmen der Zellen ist dort ausgeblendet (`forced-colors:before:hidden`), sonst färbt der Browser ihn ein und jede Viertelstunde trägt eine Linie (Bug INT-71); den Fokus zeigt der Fokusrahmen der Zelle. Mindestvorlauf (INT-29): Bekommt die Timeline den frühesten Beginn je Zeile (`bookableFrom`, Raumseite und Belegung rechnen ihn mit dem Standort wie „Jetzt buchen“), ist freie Zeit von jetzt bis dahin kein Angebot: Punkte in `ink-3` auf der ruhigen Fläche (`lead-dots`, 3:1) mit einer Uhr und, wo Platz ist, „erst ab 11:00“, in der Legende „Noch nicht buchbar“; die Zelle heißt „10:15 bis 10:30, frei, erst ab 11:00 buchbar“ und ist `aria-disabled`. Wählt jemand sie trotzdem (Eingabe, Klick), sagt eine höfliche Zeile unter dem Raster „10:15 ist frei, aber erst ab 11:00 buchbar. Wähle eine Zeit ab 11:00.“ Über Raster und Liste steht ein Satz mit Beginn und Grund („Nicht im MCI-Netz: buchbar ab 11:00, 60 Minuten Vorlauf.“, „Im Netz von MCI I (Simulation): buchbar ab 10:00, Gehzeit 4 Min.“), solange heute im Plan steht und noch offen ist. Die Liste zeigt die Zeit als eigene Zeile „Erst ab 11:00 buchbar“ ohne „Buchen“. Kommt nach dem frühesten Beginn an diesem Tag nichts Buchbares mehr (Schluss, belegt), sagt keine Stelle „erst ab 22:30“ bei Schluss um 22:00: auf der Spur „nicht mehr“, in der Zelle und der Liste „an diesem Tag nicht mehr buchbar“, die Zeile unter dem Raster „21:30 ist frei, aber mit dem Vorlauf ist an diesem Tag nichts mehr buchbar.“ Vor der Öffnung, wenn der Vorlauf nichts sperrt (um 05:30 „ab 06:45“ bei Öffnung um 07:00), fehlt der Satz zum Vorlauf. Der früheste Beginn ist überall derselbe (`proposedStart`, eine Minute Luft): Zeitplan, Liste, „Jetzt buchen“, Hinweis und Fehler im Buchungsdialog. Im Kontrastmodus bleiben die Punkte wie die übrige Spur. |
| `BookingSheet` (in `frontend/src/booking/`) | Buchungsdialog „Raum buchen“ (INT-27): Raum → Zeit → Bestätigen in einem Dialog, geöffnet aus der Timeline (gewählte Zeit), von „Jetzt buchen“ auf der Raumseite (Beschreibung „Spontan, so früh wie möglich …“) und von „Buchen“ in der Raumliste | Ein `Sheet`, also ein Radix-Dialog mit Fokusfalle, Escape und Rückgabe des Fokus: am Handy von unten, ab 768 px mittig und `md:max-w-lg`. Entscheidung: kein eigener zentrierter `Dialog`, weil der für kurze, unumkehrbare Fragen da ist und Aufgaben mit Formular Sheets sind (Regel unten). Oben der Raum (steht fest), dann „Zeit“ (`fieldset`): „Datum“ (Datumsfeld bis 30 Tage voraus, der Tag ausgeschrieben als Hinweis), „Beginn“ und „Ende“ (Zeitfelder in Viertelstunden; der Hinweis am Beginn sagt wie auf der Zeichenfläche „Frei bis 13:00, danach reserviert.“), „Dauer“ als Schnellwahl 30/60/90/120 Min (`ToggleButton compact`; eine Dauer, die in die nächste Buchung oder über den Schluss reicht, ist durchgestrichen und `aria-disabled`; Beginn verschieben behält die Dauer) und „Standort (Simulation)“: der gewählte Standort mit „Ändern“, das den Standort-Dialog über dem Buchungsdialog öffnet, darunter Vorlauf und frühester Beginn (Netzwerk-Regel, siehe unten). Darunter die Vorschau: frei als „Deine Auswahl“ gestrichelt in MCI-Blau, die Zeit als Schild und „Frei“ mit Ring; belegte Zeit mit dem Statuswort der Timeline (Reserviert, Belegt, Deine Buchung) und den Zeiten der Buchungen; Regelverstöße als Fehler am Feld mit der konkreten frühesten Zeit („Buchungen sind frühestens ab 14:30 möglich (Gehzeit 5 Min).“). Ist die Zeit belegt (Vorschau oder 409 des Servers), folgt „Andere Möglichkeiten“ (`BookingAlternatives`) in drei Gruppen mit den Vorschlägen des Servers (INT-25; auch beim Limit; nach einer 409 aus deren Antwort, in der Vorschau über `GET /bookings/alternatives`, entprellt 300 ms; bis dahin stehen die anderen Zeiten schon da, selbst gerechnet, und die Raumgruppen sagen „Ähnliche Räume werden gesucht.“, mit `aria-busy` auf dem Abschnitt): „Andere Zeit, gleicher Raum“ als Zeilen-Schaltflächen (Zeit als Schild, „Übernehmen“ in `accent`; ein Tipp übernimmt Tag, Beginn und Ende, der Fokus geht auf „Buchen“), „Anderer Raum, gleiche Zeit“ und „Größerer Raum“ ebenso als Zeilen (Raumcode als Schild, Name, darunter „8 Plätze · 2 Min Gehzeit“, bei fehlender Ausstattung des Wunschraums „· ohne Whiteboard“ in `ink-2`, „Übernehmen“; vorgelesen „III-0.02 Besprechung, 8 Plätze, 2 Min Gehzeit, ohne Whiteboard, Übernehmen“), unter jeder Überschrift die Regel der Gruppe als Beschreibung („Mindestens dieselbe Ausstattung …“, „Mehr Plätze im MCI III, der kleinste zuerst. Fehlt Ausstattung, steht sie dabei.“). Die Sätze unter den Gruppen brechen mit `wrap-anywhere` um (lange Gebäudenamen im Link). Ein Tipp auf einen Raum wechselt den Dialog dorthin (gleiche Zeit, neues Formular mit Belegung, Vorlauf und Gehzeit des neuen Raums), der Fokus geht auf „Buchen“, die Live-Region des Formulars sagt einmal „Raum gewechselt: …“ samt der Vorschau des neuen Raums (die des Sheets schweigt); unter dem Raum steht „Statt III-0.05 Gruppenraum, dort ist die Zeit belegt.“ mit „Zurück zu III-0.05“ (zurück zur Zeit des Wechsels, Fokus auf „Andere Möglichkeiten“). Verschwindet ein Vorschlag mit dem Fokus (Abruf alle 15 s), geht der Fokus auf die Überschrift seiner Gruppe (`h4`, `tabIndex` -1), und die Live-Region sagt, was weg ist. Eine leere Gruppe sagt es in einem Satz und führt in die Raumsuche mit derselben Zeit; hat die Person zur Wunschzeit schon das Limit, sagen die Raumgruppen das, ohne Link, und darüber steht der Hinweis mit „Meine Buchungen ansehen“; liefert der Server nichts (Fehler, Zeitlimit 20 s, falsche Form), rechnet der Dialog „andere Zeit“ selbst (`otherTimes`) und führt für Räume in die Raumsuche. Vorschläge, die der Dialog selbst schon anders sieht (vor seinem frühesten Beginn, laut Belegung gebucht, Limit), lässt er weg (`alternatives.ts` `fromServer`). Unten „Bestätigen“: was nach dem Buchen gilt (Zugangsart, Check-in-Frist). Alle Meldungen gehen über eine höfliche Live-Region, ein Satz auf einmal; Fehler nach dem Absenden zusätzlich als `Notice` oder am Feld, der Fokus springt dorthin. Nach dem Buchen zeigt derselbe Dialog „Buchung bestätigt“: Tag, Zeit als Schild, Raum, „Zugang“ je Zugangsart (Code einzeln in `schild text-5xl` wie auf der Zeichenfläche „Meine Buchungen“, Abholhinweis, „offen zugänglich“, beim Tür-PIN ein ehrlicher Satz, solange es ihn nicht gibt) und „Check-in“ mit Frist; der Fokus steht auf „Fertig“, daneben „Zu meinen Buchungen“. Kein Toast, die Bestätigung steht vor einem. Solange gesendet wird, schließt der Dialog nicht, und ein zweiter Klick oder Enter schickt nichts. Geht die Antwort verloren (Zeitlimit, Verbindung, 5xx) oder meldet ein zweiter Versuch 409, sieht der Dialog unter `GET /bookings/me` nach und zeigt die Bestätigung, wenn genau diese Buchung steht (`bookRoom` in `api/bookings.ts`); bleibt auch das ohne Antwort, sagt er ruhig, dass offen ist, ob sie gilt, statt „nicht geklappt“. Die Beschreibung „Spontan, so früh wie möglich …“ fällt weg, sobald jemand Tag oder Zeit ändert. Ändert jemand nur den Standort, rückt ein Vorschlag aus „Jetzt buchen“ auf den neuen frühesten Beginn nach (`preview.ts` `followProposal`; eine selbst gewählte Dauer bleibt), und die Beschreibung bleibt wahr. Gerechnet wird ohne React in `booking/rules.ts` (Regeln, Spiegel von `application.yml`), `preview.ts`, `alternatives.ts`, `drafts.ts`. Mit „Wiederholen“ (nur Mitarbeitende und Admins) wird daraus eine Serie, siehe Abschnitt „Serienbuchungen“. |
| `DisplayPage` (in `frontend/src/pages/`, Rechnen in `frontend/src/display/`) | Türanzeige `/display/{roomId}` für ein Tablet an der Tür, ohne Anmeldung | Eigener Vollbild-Rahmen ohne Header, Navigation und Tab-Leiste. Oben die orange Linie, darunter die Ampel als Fläche über die ganze Breite (siehe Farben): Gebäude und Stockwerk, Raumcode in der Schildstimme mit dem Namen daneben, rechts die Uhr; in der Mitte das Statuszeichen mit dem Wort in der Schildstimme („Frei“, „Reserviert“, „Belegt“, außerhalb der Öffnungszeit „Geschlossen“ mit Schloss), die Zeit („bis 13:00“, „öffnet morgen um 07:00“) und bei einer laufenden Reservierung die Check-in-Frist als Satz. Darunter auf Weiß „Heute“ mit der nächsten Buchung und der Tag als `DayTrack` (40 bis 72 px hoch, nur fremde Blöcke, Stunden darunter, am Handy jede zweite), Legende und Marke in einer Zeile. Größen mit `clamp()` in `vmin` (das Statuswort zusätzlich höchstens 14 vw), damit dasselbe Layout am Tablet hoch und quer ohne Scrollen passt und aus drei Metern lesbar ist; am Handy darf es scrollen. Keine Bedienelemente. Scheitert eine Aktualisierung, steht im Statusblock „Stand 10:42, keine Verbindung“ mit Icon; ist die Zeit abgelaufen, bis zu der der Stand galt („Frei bis 13:00“ um 13:00), oder ist er älter als fünf Minuten, zeigt die Fläche „Unbekannt seit 10:42“ (durchgestrichene Wolke, `ink` auf `surface-2`) ohne nächste Buchung und ohne Tagesleiste. Ein Abruf bricht nach 10 s ab, damit eine hängende Verbindung die nächsten nicht aufhält. Gegen Einbrennen rückt der Inhalt beider Flächen jede Minute um 2 px auf einen von neun Plätzen (ein Sprung, keine Bewegung); die Flächen selbst stehen still. Laden, unbekannter Raum und kein Server sind weiße Vollbild-Meldungen. Im Kontrastmodus ersetzt das System die Fläche, eine Linie trennt sie vom Tag; Zeichen und Wort tragen den Status. Gerechnet wird in `display/displayNow.ts` mit den Blöcken der Timeline. |
| `StatisticsPage` (in `frontend/src/pages/`, Teile in `frontend/src/stats/`) | Statistik `/statistik`, nur Admin (INT-40) | Lädt beim Öffnen nach; Recharts lädt danach in eigenem Paket (`StatsCharts.tsx`, Paket „charts“ in `vite.config.ts`), bis dahin steht ein Platzhalter in der Höhe des Diagramms. Oben im Titelblock die Kontextzeile mit Zeitraum und Gebäude („Wintersemester 2026/27, 1. September bis 1. November 2026 · alle Gebäude“), rechts „CSV herunterladen“ (sekundär; lädt per `fetch` mit Token als Blob, Name vom Server, danach ein Toast). Darunter eine Reihe Auswahl für die ganze Seite (`role="search"`): „Zeitraum“ als `ToggleButton` (Diese Woche, Dieser Monat, Semester; jede bis heute) mit Hinweis, was „Semester“ gerade heißt, dann „Von“/„Bis“ (Datumsfelder, ändern macht einen eigenen Zeitraum), „Zeiteinheit“ (Tag, Woche, Monat) und „Gebäude“ (`SelectField`, auch deaktivierte); alles in der Adresse. Abschnitte mit `h2` untereinander: „Kennzahlen“ (Felder über einer Haarlinie: Begriff, Wert in `schild text-4xl`, darunter woraus er besteht; „–“ für nicht berechenbar, vorgelesen als „kein Wert“), „Auslastung pro Raum“ (waagrechte Balken 16 px, rund nur am Ende, Wert am Balken, zu lange Namen enden mit „…“), „Buchungen über die Zeit“ (Linie 2 px, Punkte mit weißem Ring, Zahl nur am höchsten Punkt, Hinweis unter dem Mauszeiger; ab 1280 px neben den Stoßzeiten), „Stoßzeiten“ (Tabelle Stunden × Wochentage mit Zahl und Stufe, Legende) und „Top und Flop“ (zwei Tabellen, ab 768 px nebeneinander). Jedes Diagramm ist ein `role="img"` mit einem Satz zu höchstem und niedrigstem Wert; der Umschalter „Darstellung: Diagramm \| Tabelle“ zeigt dieselben Werte als Tabelle mit Beschriftung (`<caption>`, sichtbar darüber). Breite Tabellen und die Zeitreihe (mindestens 14 px je Punkt) scrollen in ihrem Kasten, der dann ein benannter Bereich mit Tab-Stopp ist; die Seite scrollt nie seitlich. Beim Wechsel der Auswahl bleibt der alte Stand halb durchsichtig stehen, bis der neue da ist. Gerechnet wird ohne React in `stats/statsRange.ts` (Zeitraum, Semester, Prüfungen wie im Backend) und `stats/statsFormat.ts` (Zahlen, Einheiten, Raster der Stoßzeiten). |
| `Surface` | das eine Objekt im Fokus, Gruppen | `card`: weiß mit Haarlinie und Radius 6 px. `inset`: ruhige Fläche ohne Rand. Kein Schatten. Nicht für Listen: die sind Zeilen. |
| `ErrorSummary` | Formular mit mehreren möglichen Fehlern (Anmeldung, Gebäude, Stockwerk, Raum) | Nur für Screenreader, `role="status"`: ab zwei Fehlern „3 Fehler im Formular, der Fokus steht auf dem ersten.“, sonst leer. Steht immer im Dokument, nur der Text wechselt. |
| `Notice` | Hinweis in einer Seite oder einem Formular, der an keinem einzelnen Feld hängt | Ruhige Fläche mit Icon und Text, ohne Rahmen. `info` für ruhige Hinweise („Deine Sitzung ist abgelaufen“), `danger` auf getönter Fläche mit rotem Icon, wenn etwas nicht geklappt hat. Der Text steht immer in `ink`. Die Rolle setzt die aufrufende Stelle: `role="alert"` für Fehler, `role="status"` für Hinweise. |
| `Sheet` | Aufgaben mit Formular (Buchen, Filter, Gebäude/Stockwerk/Raum in der Verwaltung) | Am Handy von unten, am Griff ziehbar, kurzer Wisch schließt; am Desktop mittig. Öffnet und schließt auf demselben Weg. Primäre Aktion am Handy oben, am Desktop rechts. Ein langes Formular bekommt am Desktop mehr Breite über `className` (z. B. `md:max-w-2xl!`) und stellt dort kurze Felder zu zweit; am Handy bleibt es einspaltig. Öffnet über `open` (ohne Radix-Trigger) und gibt beim Schließen den Fokus an das Element zurück, das ihn beim Öffnen hatte; mit `onCloseAutoFocus` legt die aufrufende Stelle ein eigenes Ziel fest (z. B. die bearbeitete Zeile). Im Kontrastmodus (forced-colors) fällt der Schatten weg; dort trägt das Sheet einen 1-px-Rahmen in der Systemfarbe (`forced-colors:border`, Bug INT-71). `description` ist optional; ohne sie hat das Sheet keine Beschreibung (kein `aria-describedby`), statt den Titel ein zweites Mal vorzulesen (Bug INT-73). Gleiches gilt für `Dialog`. Kopf und Fußzeile sind `div` statt `header`/`footer`, damit das Sheet keine Landmarken „banner“ und „contentinfo“ anlegt (Nacharbeit zu Bug INT-62). Radix gibt den Fokus erst nach dem Hinausgleiten zurück (rund 0,3 s); drückt jemand in dieser Zeit Tab, gibt `ui/useFocusReturn` ihn sofort zurück, und der Tab geht von dort weiter (Bug INT-75). `badge` setzt ein kleines Schild neben den Titel (`SimulationBadge`), es zählt nicht zum Namen. Mit `nested` liegt ein Sheet über einem anderen (Standort-Dialog über dem Buchungsdialog): Abdunkelung und Fläche eine Ebene höher (z 60/70 statt 40/50), sonst bliebe das untere hell daneben stehen und wirkte bedienbar; Escape schließt nur das obere. Bei sehr wenig Höhe (höchstens 30 rem, Variante `low:` in `index.css`, etwa 400 % Zoom in einem 1280 × 1024 px großen Fenster oder ein Handy quer) scrollt das ganze Sheet samt Kopf und Fußzeile; sonst brauchten die beiden allein mehr als die Höhe, und die Schaltflächen lagen unter dem Rand (gefunden am Standort-Dialog, INT-29). Bei großer Schrift am Handy wachsen die Seitenränder von Kopf, Inhalt und Fußzeile nicht mit (höchstens 6,25 % der Fensterbreite, bei 320 px 20 px statt 40 px bei 200 %), und ist das Sheet schmaler als 13 rem (bei 320 px ab rund 155 % Schrift), steht der Titel in eigener Zeile unter „Schließen“ (Container Query `@container/sheet`), wie der Seitentitel im Header; sonst brach „Konto bearbeiten“ im Wort (INT-14). |
| `Dialog` | kurze, unumkehrbare Entscheidung | Nur für Dinge, die wirklich nicht rückgängig gehen (Stornieren und Auschecken, `booking/BookingActionDialog`; in der Verwaltung „Änderungen verwerfen?“, wenn ein Formular mit ungespeicherten Eingaben geschlossen wird, `admin/FormSheet`). Fokus landet auf der harmlosen Aktion („Behalten“, „Weiter bearbeiten“), sie steht im Dokument zuerst. Sparsam einsetzen. Eine Ausnahme ist das Aktivieren eines Kontos (`admin/UserStatusDialog`, INT-14): es lässt sich zurücknehmen, gibt aber jemandem den Zugang zurück, der ihn aus einem Grund verloren hat; dort heißt die harmlose Aktion „Deaktiviert lassen“ wie „Aktiv lassen“ beim Deaktivieren. Ist er höher als der Bildschirm, scrollt er in sich. Geöffnet wird er ohne Radix-Auslöser; wohin der Fokus beim Schließen geht, legt die aufrufende Stelle mit `onCloseAutoFocus` fest (zurück auf die Schaltfläche, die ihn geöffnet hat, oder, wenn die nicht mehr da ist, auf die Überschrift der Liste). Im Kontrastmodus mit 1-px-Rahmen wie das Sheet, sonst läge die Rückfrage randlos über dem Sheet (Bug INT-71). Ein Tab, während der Dialog ausblendet, geht wie beim Sheet vom Fokusziel aus weiter (`ui/useFocusReturn`, Bug INT-75). Bei großer Schrift am Handy wachsen die Ränder nicht mit (außen höchstens 5 %, innen höchstens 6,25 % der Fensterbreite, bei 320 px 16 und 20 px; vorher bei 200 % 32 und 40 px, dem Text blieben 176 px), ist der Dialog schmaler als 10 rem (bei 320 px ab 156 % Schrift, bei 375 px ab 182 %, bei 414 px bis 200 % nie), steht der Titel eine Stufe kleiner (`text-lg`, Container Query `@container/dialog`; „deaktivieren?“ brauchte bei 320 px und 200 % in `text-xl` 290 px; das längste feste Wort der Titel braucht dort 9,06 rem, mit 9 rem als Schwelle brach es knapp darüber, „deaktivieren|?“), Wörter trennt der Browser, wo er Deutsch kann (`hyphens-auto`), und Schaltflächen mit `wrap` brechen zwischen den Wörtern um (`wrap-normal` an den Aktionen, sonst erbten sie `wrap-anywhere`; INT-14). |
| `SubNav` | Unterseiten eines Bereichs (Verwaltung: „Gebäude & Räume“, „Tags“, „Alle Buchungen“, „Nutzer“) | Reihe von Links unter dem Titelblock, auf jeder Breite gleich, 44 px hoch, über einer Haarlinie; der erste Eintrag steht bündig mit dem Titel. Die aktuelle Seite trägt `aria-current="page"`, Gewicht 600 in `ink` und einen 3 px hohen Balken in `accent` auf der Haarlinie, wie die Navigation im Header; die übrigen stehen in `ink-2`. Keine Tab-Komponente (`role="tablist"`): jede Unterseite hat eine eigene Adresse und einen eigenen Titel (`pages` in `navigation.ts`). Wird es eng, brechen die Einträge in weitere Zeilen um; ist ein Eintrag allein zu breit (bei 320 px und 200 % Schrift „Gebäude & Räume“, vorher 4 px seitliches Scrollen), bricht er zwischen seinen Wörtern um (INT-14). Liegt in `frontend/src/components/`. |
| `Tabs`, `TabPanel` | Teile einer Liste auf einer Seite („Meine Buchungen“: Aktuell, Kommend, Vergangen) | Muster „Tabs“ der WAI-ARIA Authoring Practices: `tablist` mit Namen, ein Tab-Stopp, Pfeil links/rechts wechselt und wählt zugleich, Pos1/Ende springen an den Rand. Gestaltet wie `SubNav` (gewählt halbfett in `ink` mit 3 px Balken in `accent` als Rahmen eines ::before, im Kontrastmodus sichtbar; die anderen in `ink-2`), dahinter die Zahl der Einträge in `ink-2` („Kommend 3“). Der Bereich (`TabPanel`) ist nach seinem Reiter benannt und hat keinen eigenen Tab-Stopp; es gibt nur den Bereich des gewählten Reiters, deshalb trägt nur dieser Reiter `aria-controls`. Welcher Reiter offen ist, hält die Seite in der Adresse (`?ansicht=kommend`, ersetzt den Eintrag im Verlauf). Für Unterseiten mit eigener Adresse und eigenem Titel bleibt es bei `SubNav`. Liegt in `frontend/src/components/ui/` (IDs in `tabIds.ts`). |
| `BookingStatusBadge` (in `frontend/src/booking/`) | Status einer Buchung | Wie `StatusBadge` in der Listengröße: aktive Buchungen mit dem Zeichen des Raumstatus, den sie auslösen („Reserviert“ halb gefüllt in Gelb, „Eingecheckt“ ganz gefüllt in Rot, weil der Raum belegt ist), darunter die Zeit („Check-in bis 13:05“); beendete, stornierte und freigegebene („Abgeschlossen“, „Storniert“, „Freigegeben, kein Check-in“) nur als Wort in `ink-2`, wie auf der Zeichenfläche. Gezeigt wird der Status mit der Uhr der Seite gerechnet (`booking/bookingState.ts`): `/bookings/me` liefert den gespeicherten, eine Reservierung nach Ablauf der Frist ist trotzdem freigegeben. |
| `AddToCalendarButton` (in `frontend/src/booking/`, Rechnen in `booking/calendarExport.ts`) | „Zum Kalender hinzufügen“: eine Buchung als `.ics`-Datei (INT-41) | `secondary` in `sm` mit `CalendarPlus`, unter dem Zutritt jeder kommenden Buchung in „Meine Buchungen“ (nicht bei laufenden und vergangenen) und in der Bestätigung nach dem Buchen unter Zeit und Raum. In der Liste und in der Bestätigung mit Namen für Screenreader, der mit dem sichtbaren Text beginnt und die Buchung nennt („Zum Kalender hinzufügen: I-0.15 Projektraum morgen von 10:00 bis 11:00“, Sprachsteuerung; `addToCalendarLabel`). Lädt die Datei mit Token (`api/calendar.ts`, ein einfacher Link schickte keinen) und gibt sie als Blob an den Download des Browsers (`raumbuchung-2026-11-10-I-0.15-Projektraum.ics`, Tag in Wien; Umlaute und ß wie im Deutschen, `Grosser-Hoersaal`). `wrap`: bricht bei großer Schrift um. Während des Ladens Spinner, ein zweiter Klick schickt nichts. Darunter eine höfliche Live-Region in `text-meta`, leer ohne Höhe: beim Laden „Kalenderdatei wird geladen …“ (der Name der Schaltfläche bleibt gleich, der Spinner darin zählt für Screenreader nicht), danach „Kalenderdatei geladen. Öffne sie aus deinen Downloads, um den Termin in deinen Kalender zu übernehmen.“ in `ink-2`, sonst der Grund in `danger`. Der Text sagt nicht „gespeichert“: Ob der Browser speichert (Download blockiert, „Speichern unter“ abgebrochen), sieht die Seite nicht. Kein Toast: Der offene Buchungsdialog blendet Toasts für Screenreader aus, und die Meldung gehört zur Schaltfläche. |
| `CalendarSubscription` (in `frontend/src/booking/`) | Abschnitt „Kalender-Abo“ unter den Reitern von „Meine Buchungen“: alle eigenen Buchungen als Abo für Outlook, Google und Apple (INT-41) | `section` mit `h2` „Kalender-Abo“ in `schild text-2xl` und einem kurzen Absatz, was das Abo zeigt und was nicht (alle kommenden und die der letzten 30 Tage; stornierte verschwinden oder stehen als „Storniert“, je nach Kalender; mit Abo kein „Zum Kalender hinzufügen“ mehr, sonst doppelt; PIN und Codes stehen nicht im Kalender); kein eigener Rahmen, Abstand zur Liste. Ohne Abo „Link erstellen“ (`secondary`). Direkt nach dem Erstellen zuerst die Hauptsache: der Link in einem nur lesbaren `TextField` „Dein Kalender-Link“ (der Fokus springt hinein, der Text ist markiert; Hinweis „Nur jetzt sichtbar …“, weil das Backend nur einen Hash speichert), „Link kopieren“ (Zwischenablage; geht das nicht, bleibt der Link markiert und ein Satz sagt das) und „In Kalender-App öffnen“ (`webcal:`, als `secondary`), darunter die Meldung zum Kopieren (leer ohne Höhe und ohne eigenen Abstand), ein `Notice` mit `ShieldAlert` („Gib ihn nicht weiter“) und „So trägst du den Link ein“ (`h3` in `schild text-xl`) als Liste für Google, Outlook und Apple; App-Namen und Menüwörter halbfett (600), lange Menüwörter trennen bei großer Schrift (`hyphens-auto`). Erst darunter, über einer Haarlinie, der Stand: eine Zeile mit `CalendarCheck`, „Kalender-Abo aktiv.“ halbfett, dahinter in `ink-2`, seit wann und wann eine Kalender-App zuletzt abgerufen hat; darunter „Neuen Link erstellen“ (`secondary`, `sm`) und „Abo beenden“ (`danger`, `sm`), beide mit Rückfrage im `Dialog` (Fokus auf „Behalten“, ein konkretes Wort statt „Abbrechen“; „Alten Link behalten“ passte neben „Neuen Link erstellen“ nicht in den Dialog), weil sie Kalender trennen, in denen der Link steht. Nach dem Neuladen gibt es den Link nicht mehr, dann steht der Stand gleich unter dem Absatz. Alle Schaltflächen mit `wrap`. Nach „Abo beenden“ steht der Fokus auf „Link erstellen“, nach „Neuen Link erstellen“ im Feld; was passiert ist, sagt eine höfliche Live-Region über `useLiveMessage`, nach einem Dialog erst, wenn er weg ist. Fehler stehen als `Notice` `danger`, beim Dialog im Dialog, der dann offen bleibt. |
| `AccessLine`, `AccessPanel` (in `frontend/src/booking/AccessInfo.tsx`) | Zutritt zur eigenen Buchung | Je Zugangsart: PIN für die Tür (DIGITAL), Code der Schlüsselbox mit Abholhinweis (KEYBOX), „Raum ist offen“ (OPEN). In der Zeile eine Angabe mit Icon (Code halbfett), in der Fläche von „Aktuell“ der Code Ziffer für Ziffer in der Schildstimme (`text-4xl`, Abstand über `gap`, kopiert ohne Lücken) mit Beschriftung. Fehlt der Code, sagt der Text warum („noch kein PIN vergeben“, „noch kein Code hinterlegt, frag bei der Verwaltung nach“), statt einen leeren Platz zu zeigen. Vergangene Buchungen zeigen keinen Zutritt (der Code gilt nicht mehr). |
| `BookingDevices` (in `frontend/src/booking/DevicePanel.tsx`, Rechnen und Texte in `booking/deviceState.ts`) | Geräte zur eigenen eingecheckten Buchung (INT-38) | Auf der Karte von „Aktuell“, sobald die Buchung eingecheckt ist und läuft, zwischen Zutritt und Check-in-Zeile über einer Haarlinie; eine Gruppe „Geräte im Raum“ (keine Landmarke, es können zwei Buchungen laufen). Zugangsart „Digital“: Tür, Licht, Lüftung je mit Zeichen (lucide, `ink` an, `ink-2` aus) und Wort („Entriegelt“/„Verriegelt“, „An“/„Aus“), die Lüftung als `Switch`. Darunter, was gerade passiert („Wird ausgeschaltet …“ solange der Befehl unterwegs ist, „Meldet: aus“ bei abweichender Rückmeldung, „Nachlauf bis 10:25“, „Von dir geschaltet“), und ein Satz zum Schalter (eigene Wahl bis zum Ende der Buchung, danach 10 Minuten Nachlauf; gesperrt: warum). Am Handy eine Zeile je Gerät (Name links, Zustand rechts), ab 768 px drei Spalten mit senkrechten Haarlinien, Name als Beschriftung über dem Zustand. Die Wahl steht sofort da, bis der Server antwortet; scheitert es, steht wieder der Stand des Servers da und darunter ruhig in einer Live-Region, was bleibt und warum („Die Lüftung bleibt an. Keine Verbindung …“), kein Toast. Polling alle 10 s, alle 2 s solange ein Befehl unterwegs ist oder der Check-in weniger als 30 s her ist, ruht bei verborgener Seite und während des Umschaltens; eine Abfrage, die beim Umschalten noch unterwegs war, wird verworfen. Verbirgt der Admin den Raum während der Buchung (404: deaktiviert, Student-Flag entfernt), steht „Gerätezustand nicht verfügbar.“ mit dem Grund statt eines alten Stands, und das Polling ruht. Schlüsselbox und offener Raum: kein Panel, sondern „Keine Gerätesteuerung.“ mit der Zugangsart in einem Satz. Lädt als eigenes Paket nach, sobald eine Buchung eingecheckt ist (bis dahin Linie und Skeleton), „Meine Buchungen“ im Startpaket bleibt schlank. |
| `BookingActionDialog`, `useBookingActions` (in `frontend/src/booking/`) | Stornieren und Auschecken mit Rückfrage („Meine Buchungen“, „Alle Buchungen“) | `Dialog` mit der Buchung, wie sie im Satz steht („I-0.15 Projektraum am Do., 15. Okt. von 09:00 bis 10:30“, „… heute von …“), in der Admin-Liste mit der Person (bei der eigenen Buchung des Admins ohne) und, wenn sie gerade eingecheckt ist, mit diesem Hinweis; Stornieren sagt, dass es nicht rückgängig geht. Stornieren: „Behalten“ (Fokus) und „Stornieren“ (`danger`); Auschecken: „Weiter nutzen“ (Fokus) und „Auschecken“ (`primary`). Nach Erfolg ein Toast mit Raum und Zeit (die Buchung wechselt den Reiter), Neuladen aller Buchungsansichten (`refreshAfterBookingChange`), Fokus auf den offenen Reiter bzw. die Überschrift der Liste; nach Abbruch zurück auf die Schaltfläche. „Auschecken“ hat wie „Stornieren“ einen Namen mit dem Raum („Aus I-0.15 Projektraum auschecken“), weil bis zu zwei Buchungen gleichzeitig laufen. In „Alle Buchungen“ gehen auch die Personenwahl und „Alle Personen zeigen“ mit dem Fokus auf die Überschrift der Liste (beide Schaltflächen verschwinden dabei). Ein 409 (Status passt nicht mehr) schließt mit einem Toast, der den Grund in Worten sagt (nicht die Meldung des Servers mit Statuscode); fehlt die Verbindung, bleibt der Dialog mit einem Hinweis offen. |
| `DoorSimulatorPage` (in `frontend/src/admin/`, Rechnen und Texte in `admin/doorSimulator.ts`) | Verwaltung → „Türsystem-Simulator“ (INT-36): PIN-Eingabe an der Tür eines Raums mit Zugangsart „Digital“ nachspielen | Deutlich als Simulation gekennzeichnet: Kontextzeile „Simulation ohne echtes Türsystem“ über dem Titel und ein `Notice` mit Kolben-Icon („Simulation. Hier ist kein echtes Türsystem angebunden …“). Links die Fläche „An der Tür“ (`Surface`, das eine Objekt im Fokus): „Raum“ (natives Auswahlfeld, nur aktive DIGITAL-Räume nach Gebäude, ohne Wahl der erste, Wahl in der Adresse `?raum=`), „PIN“ (`inputMode="numeric"`, 6 Ziffern, Prüfung vor dem Senden mit Fokus ins Feld) und „An Tür eingeben“ (`lg`, volle Breite). Darunter das Ergebnis ruhig in einer benannten Live-Region („Ergebnis an der Tür“), kein Toast: Tür offen (`DoorOpen` in `free`, wer um wie viel Uhr eingecheckt ist) oder „Tür bleibt zu“ (`DoorClosed` in `danger`, Meldung des Servers wie „PIN ungültig: …“). Rechts bzw. darunter „Ereignislog“ als echte Tabelle (`DeviceEventTable`, dieselbe wie unter Verwaltung → „Ereignislog“: Zeit mit Sekunden, Gerät, Aktion, Auslöser; an anderen Tagen der Tag über der Uhrzeit), die letzten 20, neueste zuerst, alle 10 s neu, darunter der Link „Ganzes Ereignislog von …“ (bis INT-38: Spalten Zeit, Vorgang, Ergebnis). Zum Buchen gehört der Toast „PIN 482913 für Raum I-1.04 an Tür-System übergeben (Simulation)“ (`booking/pinHandover.ts`), sobald der PIN da ist; weil der offene Buchungsdialog alles dahinter für Screenreader ausblendet, sagt der Dialog denselben Satz zusätzlich in einer eigenen Live-Region. |
| `DeviceEventsPage`, `DeviceEventTable` (in `frontend/src/admin/`, Texte in `admin/deviceEvents.ts`) | Verwaltung → „Ereignislog“ (INT-38): was Türsystem und Geräte getan haben, je Raum | Filter „Raum“ (natives Auswahlfeld, „Alle Räume“ zuerst, dann die Räume mit Zugangsart „Digital“ nach Gebäude, deaktivierte mit Hinweis; Wahl in der Adresse `?raum=`, ein Raum aus einem Link, der nicht digital ist, steht mit Namen da). Über der Tabelle „57 Einträge in …, neueste zuerst“ und ein Satz zu den Auslösern (System nach der Buchungslage, Person von Hand, Gerät bei abweichender Rückmeldung). Echte Tabelle mit Spalten Zeit (Wiener Zeit mit Sekunden, an anderen Tagen der Tag darüber), Gerät, Aktion, Auslöser; bei „Alle Räume“ zusätzlich „Raum“. Diese breitere Tabelle hat eine Mindestbreite und scrollt am Handy in ihrem eigenen, mit der Tastatur erreichbaren Kasten (benannt nach der Tabelle); die Seite scrollt bis 320 px nie seitlich. „Mehr laden“ (`secondary`) holt die nächsten 20, danach steht der Fokus auf der Zeit des ersten neuen Eintrags; Doppelte durch neue Einträge zwischen zwei Seiten fallen weg. Alle 10 s neu. |
| `UsersPage`, `UserRow`, `UserSheet`, `UserStatusDialog` (in `frontend/src/admin/`) | Verwaltung → „Nutzer“ (INT-14): Konten suchen, anlegen, bearbeiten, deaktivieren | Oben ein Suchformular (`role="search"`, „Konten filtern“): „Suche“ (Teil von Name oder E-Mail, fragt nach 300 ms Pause beim Tippen), „Rolle“ und „Status“ als `SelectField` („Status“ mit „Alle Konten“, „Aktiv“, „Deaktiviert“, denselben Wörtern wie der Status der Zeile); alles in der Adresse (`suche`, `rolle`, `status`, `seite`). Die Felder stehen untereinander und nebeneinander erst, wenn ihre Spalte breit genug ist (Container Query `@container/filters`: zwei ab 40 rem, alle in einer Zeile ab 58 rem; bei Standardschrift wie vorher ab 768 bzw. 1024 px), damit sie auch mit nur in der Seite vergrößerter Schrift ihren Text zeigen. „Filter zurücksetzen“, die Schaltflächen der Zeile und die Aktionen der Rückfrage haben wie „Abmelden“ höchstens 6,25 % der Fensterbreite als Innenabstand: Ein einzelnes Wort bricht nicht um, „Deaktivieren“ lief bei 320 px und 200 % sonst in den rechten Innenabstand und stand schief. Darunter „Konten“ (`h2`) mit der Zahl als `role="status"` und die Zeilen: am Handy gestapelt (Name, E-Mail, Link „Buchungen“, Rolle und Status, dann „Bearbeiten“ und „Deaktivieren“ je halbe Breite), am Tablet Aktionen rechts, ab 1024 px vier Spalten mit Köpfen darüber („Name und E-Mail“, „Rolle“, „Status“), die nur fürs Auge da sind (`aria-hidden`): Rolle und Status tragen davor „Rolle:“ und „Status:“ für Screenreader. Kein `<table>`, weil die Zeile am Handy ein Block wird. Deaktiviert: Name in `ink-2`, Status mit durchgestrichenem Kreis (`Ban`) und Wort. Das eigene Konto trägt „Dein Konto“ und hat kein „Deaktivieren“. Die Schaltflächen nennen die Person („Lena Lehrende deaktivieren“). Bei großer Schrift am Handy (320 px, 150 und 200 %) stehen „Bearbeiten“ und „Deaktivieren“ untereinander in voller Breite (`flex-wrap`, `wrap-normal` gegen das `wrap-anywhere` der Zeile), und alle Schaltflächen der Seite, des Sheets und der Rückfrage brechen zwischen den Wörtern um (`Button` `wrap`): vorher scrollte die Seite 101 bzw. 241 px seitlich (`e2e/users.spec.ts`). „Buchungen“ ist ein Link nach „Alle Buchungen“ mit der Person als Filter. Anlegen und Bearbeiten im `Sheet` über `FormSheet`: Name, E-Mail, „Rolle“ als Radiogruppe mit Satz je Rolle (Name und Satz direkt im `label`, sonst findet ESLint die Beschriftung nicht), „Startpasswort“ bzw. „Neues Passwort (optional)“ mit Auge und „Passwort vorschlagen“ (zufällig, vier Gruppen zu vier Zeichen, danach sichtbar und einmal höflich angesagt); am eigenen Konto steht die Rolle als Text (Begriff und Wert, darunter wer sie ändern kann) statt gesperrter Optionen, und statt des Passworts ein Hinweis auf die Seite „Konto“ ohne Link (ein Link verwürfe die Eingaben ohne „Änderungen verwerfen?“). Der Hinweis zur neuen Rolle („… überall abgemeldet …“) hängt an jeder Option, nicht nur an der Gruppe. Das Speichern schickt keinen Status mit: Wer ein Konto bearbeitet, das inzwischen jemand deaktiviert hat, aktiviert es nicht wieder. „Deaktivieren“ und „Aktivieren“ fragen mit `Dialog` nach und sagen die Folgen: abgemeldet, wie viele laufende oder kommende Buchungen storniert werden (aus „Alle Buchungen“ der Person gezählt, höflich nachgereicht), dass vergangene bleiben und Aktivieren sie nicht zurückholt. Fokus zuerst auf „Aktiv lassen“ bzw. „Deaktiviert lassen“. Bestätigt ändert nur den Status (`POST …/deactivate`, `…/activate`), damit eine veraltete Zeile keine Rolle oder E-Mail zurücksetzt. Nach dem Speichern bzw. Bestätigen wartet die Seite auf die neue Liste und setzt den Fokus dann auf dieselbe Schaltfläche der Zeile oder, wenn die Zeile wegen eines Filters weg ist, auf „Konten“. Schutzregeln des Servers (letzter Admin, eigenes Konto) stehen mit seinem Satz als `Notice` im Sheet bzw. Dialog. |
| `AccountPage`, `LocationSection`, `PasswordForm` (in `frontend/src/pages/` und `frontend/src/account/`) | Eigenes Konto (`/konto`, INT-14) | `PageTitle` „Konto“ mit „Abmelden“ in der Randspalte (`secondary` mit `LogOut`; am Handy unter dem Titel): Seit Standort und Glocke im Header stehen, ist dort kein Platz mehr dafür (Vorschlag, CLAUDE.md „Offene Fragen“). „Abmelden“ hat `wrap` und höchstens 6,25 % der Fensterbreite als Innenabstand (bei 320 px 20 px wie bei Standardschrift): Bei 320 px und 200 % war es 287 px breit und ragte 31 px über die Spalte (256 px) bis an den Rand des Bildschirms; ein einzelnes Wort bricht nicht um, also muss der Innenabstand nachgeben. Darunter „Angaben“ als Liste aus Begriff und Wert (`dl`, Zeilen mit Haarlinien) und wer sie ändert, dann „Standort“ mit dem Schild „Simulation“ (Name der Überschrift „Standort (Simulation)“, das Schild nur fürs Auge; „(Simulation)“ in der Schildstimme lief bei 200 % Schrift über den Rand): die Wahl in Worten (`locationText`), ein Satz, warum sie zählt (Gehzeit im MCI-Netz, sonst 60 Minuten; Simulation, im Betrieb das MCI-Intranet), und „Standort ändern“ (`secondary`), das denselben Standort-Dialog öffnet wie der Header (`LocationDialog`: Fokus zurück auf die Schaltfläche, danach die Ansage „Standort übernommen: …“). „Standort ändern“ und „Passwort ändern“ brechen bei 200 % Schrift am Handy in der Schaltfläche um (`wrap`), statt die Seite seitlich scrollen zu lassen. Dann „Passwort ändern“: „Aktuelles Passwort“, „Neues Passwort“ (Regel als Hinweis), „Neues Passwort wiederholen“, ein Ankreuzfeld „Passwörter anzeigen“ für alle drei statt drei Augen, „Passwort ändern“ als Hauptaktion (am Handy volle Breite). Ein verborgenes Feld mit der E-Mail (`autocomplete="username"`) hilft Passwort-Managern. Fehler wie in allen Formularen am Feld, Fokus aufs erste; ein falsches aktuelles Passwort meldet der Server am Feld. Nach dem Ändern übernimmt die App das neue Token (`updateSession` im `AuthContext`), leert die Felder und setzt den Fokus auf einen Hinweis (`role="status"`), der sagt, dass alle anderen Geräte abgemeldet sind. Kein Toast: der Hinweis steht vor einem. |
| `Toaster` / `toast()` | Rückmeldung nach Handlungen | Oben zentriert unter dem Header (`--header-block` + 8 px, die gemessene Höhe, auch wenn der Header bei großer Schrift zwei Zeilen hat), damit Navigation, Uhr und Titel sichtbar bleiben. Erfolg kurz und konkret („Buchung bestätigt“ plus Raum und Zeit). Fehler mit Grund. Keine Toasts für Dinge, die der Nutzer gerade vor sich sieht. Toasts stehen nicht in der Tab-Reihenfolge (sonst lief Tab am Ende der Seite zwischen letzter Schaltfläche und Toast im Kreis, Bug INT-70); vorgelesen werden sie über `aria-live`, Alt+T fokussiert die Liste, dann tragen die Toasts den Fokusrahmen (Regel in `index.css` außerhalb von `@layer`). Darum keine Schaltflächen in Toasts: was man tun kann, steht auf der Seite. |
| `useLiveMessage` (Hook in `components/ui/`) | Text für eine höfliche Live-Region (`role="status"`), der sicher angesagt wird (INT-41) | `announce(text)` leert die Region erst und setzt den Satz 100 ms später: Derselbe Satz noch einmal („Link kopiert …“ beim zweiten Kopieren) änderte sonst das DOM nicht, und niemand hörte ihn. Liegt die Region unter `aria-hidden` (ein offener Radix-Dialog blendet den Rest der Seite aus, auch während er ausblendet), wartet der Satz, bis sie wieder sichtbar ist, höchstens 2 s. Meldungen zu einer Handlung im Dialog deshalb erst in `onCloseAutoFocus` ansagen, nach dem Fokus. Die Region selbst steht von Anfang an im Dokument. |
| `Skeleton` | Laden von Listen | Form des späteren Inhalts andeuten, nicht Spinner. Statisch bei reduzierter Bewegung. |
| `EmptyState` | Leere Listen | Linksbündig: ein schlichtes Strich-Icon ohne Kachel, Titel, Text, eine Handlung. Titel sagt, was fehlt; Text sagt, was man tun kann. Keine Entschuldigungen. Der Titel darf fehlen, wenn die Überschrift der Seite schon dasselbe sagt (404). Bei Ladefehlern kommt der Text aus `lib/loadError.ts` (`loadErrorText`: Fehler des Servers, Berechtigung, Zeitlimit, keine Verbindung), nie fest „Der Server antwortet nicht“. Der Titel ist eine Überschrift eine Ebene unter dem Abschnitt (`headingLevel`, Standard 2; unter einem h2 wie „Alle Tags“ oder dem Gebäude der Belegung 3). |
| `Spinner` | Laden in Schaltflächen | Dreht schnell (0,7 s), wirkt dadurch kürzer. |
| `SeriesFields`, `SeriesPreview`, `SeriesDone` (in `frontend/src/booking/`, Rechnen in `booking/series.ts`) | Serie im Buchungsdialog (INT-94): „Wiederholen“ mit „Bis“, die Terminliste, das Ergebnis | `SeriesFields`: Beschriftung „Wiederholen“ und `role="group"` mit drei `ToggleButton compact`, die bei großer Schrift in eine zweite Zeile umbrechen statt Wörter zu teilen (`grow` statt `flex-1`); „Bis“ ist ein `TextField type="date"` mit `min` (Tag des zweiten Termins) und `max` (spätestes Enddatum), vorbelegt mit dem letzten möglichen Termin, Hinweis „16 Termine, dienstags 10:00 bis 11:00. Höchstens 16 Wochen ab dem ersten Termin.“ und Fehler mit den Sätzen des Servers; darunter in `ink-2` der Satz zum Auto-Storno. `SeriesPreview`: `h3` „Termine“ (`schild text-xl`, `tabIndex` -1 für den Fokus nach einer 409), ein Satz mit den Zahlen, eine geordnete Liste ohne eigenen Scrollbereich und ohne Tab-Stopp; je Termin Tag (`text-label`), Zeit (`schild text-lg`) und Status mit Zeichen und Wort: „Frei“ (Ring, `free`), „Belegt“ (gefüllt, `occupied`), „Nicht möglich“ (`Ban` aus lucide, `ink-2`); darunter in `ink-2` der Grund des Servers und die Vorschläge als Text („Stattdessen frei: 10:00 bis 11:00 hier · …“, nicht wählbar). Am Handy Tag und Zeit in einer Zeile, der Status darunter, ab 640 px alles in einer Zeile. Lädt: „Termine werden geprüft“ mit Platzhaltern; Fehler: `Notice` ohne Rolle mit „Erneut prüfen“ (den Fehler sagt die Live-Region des Formulars; „Erneut prüfen“ setzt den Fokus vorher auf „Termine“, weil der Hinweis beim neuen Versuch verschwindet). `SeriesDone`: „3 Termine gebucht“ (`text-xl`, Lesestimme), Raum, Rhythmus und Zeitraum, „Nicht gebucht“ mit Tag und Grund, „Zugang“ (je Termin unter „Meine Buchungen“) und „Check-in“ mit dem Auto-Storno; kein PIN-Toast. |
| `SeriesBadge`, `SeriesLine`, `SeriesRuleNotice` (in `frontend/src/booking/SeriesBadge.tsx`) | Termin einer Serie unter „Meine Buchungen“ (INT-94) | Schild wie `SimulationBadge`: `Repeat` aus lucide und „Serie“, 13 px halbfett in `ink-2`, Rahmen `line-strong`, Radius 4 px; daneben „jede Woche, Termin 3 von 16“ (`SeriesLine`, eigene Zeile unter Stockwerk und Gehzeit, in der Fläche von „Aktuell“ unter dem Gebäude). Ist die Serie nach zwei verpassten Check-ins automatisch storniert, steht bei jedem ihrer Termine „Serie storniert: zweimal kein Check-in“ als eigener Absatz unter der Zeile (die API sagt nicht, welchen Termin das Auto-Storno storniert hat; ein eigener Absatz, damit nicht „Termin 4 von 4 Serie storniert“ in einem Zug vorgelesen wird). `SeriesRuleNotice` (`Notice`, ohne Rolle) steht im Reiter „Kommend“ über der Liste, sobald dort ein Termin einer Serie steht; „hinter-einander“ darin hat einen weichen Trennstrich (U+00AD) an der Fuge, denn bei 320 px und 200 % passt das Wort nicht in die Zeile des Hinweises und brach sonst mitten im Wort um. Stornieren eines Termins mit folgenden aktiven Terminen: `BookingActionDialog` heißt „Termin stornieren?“ und fragt mit `Radio` in einem `fieldset` „Was stornierst du?“: „Nur diesen Termin“ (vorgewählt, Fokus beim Öffnen, „Die anderen Termine der Serie bleiben.“) oder „Diesen und alle folgenden“ („3 Termine, der letzte am Di., 1. Dez.“, gezählt aus der geladenen Liste); die Beschreibung sagt „Der Termin gehört zu einer Serie.“; danach Toast „3 Termine storniert“ mit Raum und erstem Tag. Ohne folgenden Termin die normale Rückfrage. |
| `RoomGroups`, `RoomRow` (in `frontend/src/rooms/`) | Raumliste | Je Gebäude eine aufklappbare Gruppe (Überschrift `h2` mit Schaltfläche, `aria-expanded`, `role="group"`), zu Beginn alles offen; „Alle zuklappen“/„Alle aufklappen“ ist eine Schaltfläche, die nur ihren Text wechselt (ab 768 px). Darin je Raum eine Zeile (`RoomRow`, `article` mit `h3`): Code in der Schildstimme, Name, Angaben als Text, `ListStatusBadge`, `DayTrack` des Listentags (aus der Timeline des Gebäudes, `rooms/roomDay.ts`, gemeinsame Achse) und rechts „Buchen“/„Ansehen“. Die ganze Zeile ist ein Link zur Raumseite (Fokusrahmen um die Zeile). „Buchen“ rechts ist seit INT-27 eine eigene Schaltfläche über dem Link (ab 768 px, Name „Buchen, I-0.12 Besprechung“): sie öffnet den Buchungsdialog mit der ersten freien Stunde des Listentags, heute ab jetzt plus Vorlauf, mit Zeitfenster genau das Fenster; ein zweiter Tab-Stopp nur für buchbare Räume (jetzt frei, oder jeder bei einer Suche mit Zeitfenster oder an einem anderen Tag). Sonst steht dort „Ansehen“ als Teil des Links. Sekundär, weil eine Ansicht nur eine primäre Handlung hat (die Zeichenfläche zeigt es blau gefüllt). Am Handy bleibt die Zeile das Ziel, gebucht wird auf der Raumseite. Darüber die Legende (nur vorkommende Arten, „Jetzt“ nur, solange die Linie auf der Achse liegt) und ab 1280 px eine Kopfzeile mit den Stunden. |
| `ListStatusBadge` (in `frontend/src/rooms/`) | Status in der Raumliste | `StatusBadge` mit Zeit („bis 11:30“, wie Raumseite und Türanzeige) oder außerhalb der Öffnungszeit „Geschlossen“ mit Schloss und „öffnet morgen um 07:00“. Gerechnet in `rooms/roomStatus.ts` (`listStatus`): der Server rechnet den Status bis INT-24 nur aus Buchungen. |
| `JoinedValues` | Werte aus Daten mit Trennzeichen („MCI I, Erdgeschoss, Universitätsstraße 15“) | Jeder Wert in `<bdi>`, leere fallen ohne hängendes Komma weg. |
| `ErrorBoundary` | Fehlergrenze um jede Seite (im `Layout`) und um die Türanzeige | Scheitert das Nachladen nach einem Update, „Neue Version verfügbar“, sonst „Seite konnte nicht angezeigt werden“, jeweils mit „Neu laden“; Header und Navigation bleiben. Setzt sich beim Seitenwechsel zurück. Erkennung der Meldungen in `components/chunkError.ts`. |
| `NotificationBell`, `PushSettings`, `IosInstallHint` (in `frontend/src/notifications/`) | Benachrichtigungen und Erinnerungen (INT-34) | Glocke im Header auf jeder Breite, zwischen Standort und Konto (am Handy, wo der Standort keine Schaltfläche hat, links vom Konto; INT-14): `Button` `ghost` nur mit Icon (44 × 44 px), Name „Benachrichtigungen, 2 ungelesen“. Die Zahl steht als kleines Schild oben rechts am Icon (`accent` mit `on-accent`, Radius 4 px wie jedes Bedienelement, ab zehn „9+“), nur fürs Auge; im Kontrastmodus mit Rahmen. Ein Klick öffnet ein `Sheet` „Benachrichtigungen“: oben der Abschnitt „Erinnerungen“ (`h3` in `schild text-xl`) mit der Erklärung „Wir erinnern dich an den Check-in …“ und „Erinnerungen aktivieren“ (`secondary`; erst dieser Klick fragt den Browser, nie das Laden einer Seite), danach „Erinnerungen ausschalten“ an derselben Stelle (der Fokus bleibt), sonst ein Satz, warum es nicht geht (blockiert, iPhone ohne Installation, Browser ohne Push); ohne VAPID-Schlüssel auf dem Server fehlt der Abschnitt. Darunter die Einträge als Zeilen mit Haarlinien, jede Zeile ein Link zur Seite der Buchung: Titel (ungelesen halbfett), Text in `ink-2`, Zeit in `text-meta` („heute, 09:55“), davor „Neu“ in `accent`. Öffnen markiert alles als gelesen, „Neu“ bleibt bis zum Schließen. Ein Tipp schließt das Sheet und setzt den Fokus auf den Inhalt der neuen Seite. Neue Einträge beim Polling sagt eine höfliche Live-Region an. Dasselbe Angebot steht nach dem Buchen in der Bestätigung (`PushOffer`, Abschnitt „Erinnerung“). `IosInstallHint`: nur auf iPhone und iPad in Safari ohne installierte App, ruhige Fläche über dem Inhalt mit Teilen-Icon, „Zum Home-Bildschirm hinzufügen, um Erinnerungen zu erhalten“ und kurzer Anleitung, „Hinweis schließen“ (X) merkt sich das Gerät (localStorage). Keine eigene Zeichenfläche; gebaut aus den Bausteinen oben. |

Icons kommen aus `lucide-react`, als Striche mit 1,75 px Stärke, 18 bis 20 px groß, in leeren
Zuständen 24 px. Die Regel in `index.css` ersetzt nur die Strichstärke 2 der Bibliothek; wer einem
Icon ein eigenes `strokeWidth` gibt (etwa 3 für einen Haken), behält es.

## Wo liegt was (`frontend/src`)

| Ordner | Inhalt |
|---|---|
| `api/` | Aufrufe und Typen der REST-API (`client.ts`: Token, Fehler als `ApiError`, Zeitlimit 20 s; `bookings.ts`: Buchungen mit Abfrage-Schlüsseln und Neuladen nach Änderungen) |
| `auth/` | Anmeldung, `AuthContext` (mit `updateSession` für ein neues Token oder geänderte Angaben), `RequireAuth`, Passwortregel wie im Backend (`passwordPolicy.ts`) |
| `account/` | Seite „Konto“: Formular „Passwort ändern“ und seine Prüfung (`passwordChange.ts`), Abschnitt „Standort“ (`LocationSection`) |
| `components/ui/` | Bausteine aus dieser Tabelle (Button, Felder, Sheet, Dialog, StatusBadge, DayTrack …) |
| `components/` | Rahmen der App: `Layout`, `PageTitle`, `Brand`, `Clock`, `TabBar`, `SubNav`, `ErrorBoundary`, `JoinedValues` |
| `lib/` | Zeit (`zone.ts`, `time.ts`), Hooks (`useMinuteClock`, `useMediaQuery`, `useLatestSearchParams`), `loadError.ts` |
| `rooms/` | Raumliste und Raumseite: Filter, Zeilen, Status, Öffnungszeiten, Angaben |
| `timeline/` | Zeitplan (Raster und Liste), Rechnen in `slots.ts`, `roomNow.ts` |
| `booking/` | Buchungsdialog (`BookingSheet`, `BookingForm`, `BookingAlternatives`, `BookingDone`), Regeln und Vorschau ohne React (`rules.ts` mit dem Spiegel von `booking.*`, `preview.ts`, `alternatives.ts` mit den Vorschlägen des Servers und dem Rückfall, `drafts.ts`), Standort für die Netzwerk-Regel (`network.ts`, Dialog `LocationSheet`, Schaltfläche im Header mit der Frage beim Start `LocationControl`); dazu „Meine Buchungen“ (Fläche und Zeilen, Zutritt, Status, Rückfrage zum Stornieren und Auschecken) und Rechnen mit Status und Phasen (`bookingState.ts`); Serien (INT-94): `SeriesFields`, `SeriesPreview`, `SeriesDone`, `SeriesBadge`, Rechnen ohne React in `series.ts` (Plan wie das Backend, Enddatum, Wörter und Ansagen), Aufrufe in `api/series.ts` |
| `display/` | Rechnen der Türanzeige |
| `stats/` | Statistik: Auswahl, Abschnitte mit Diagramm und Tabelle, Recharts nur in `StatsCharts.tsx`, Rechnen in `statsRange.ts` und `statsFormat.ts` |
| `admin/` | Verwaltung (Baum, Formulare, Tags, „Alle Buchungen“ mit Filtern in der Adresse, „Nutzer“ mit Rechnen und Texten in `users.ts`) |
| `pages/` | Seiten der Routen |
| `test/` | Ersatz der API für Vitest (`fakeApi.ts` mit Buchungen, `fakeAdminApi.ts`, `fakeStatsApi.ts`, `fakeUsersApi.ts` für Nutzerverwaltung und Passwort), `text.ts`; das Ersatz-Backend für den Browser liegt in `frontend/e2e/fake-api/` (`users.cjs` für INT-14) |

### Netzwerk-Regel: Standort als Simulation (INT-29)

Wie kurzfristig man buchen kann, hängt am Standort: Im MCI-Netz des Gebäudes, in dem der Raum liegt,
reicht die Gehzeit als Vorlauf, sonst gelten 60 Minuten (`booking.min-lead-minutes-remote`, die Zahl
kommt immer aus `booking/rules.ts`). Entscheidung (Julian, 21.10.2026, CLAUDE.md): Den Standort
erkennt im Betrieb das MCI-Intranet; die App nimmt nie an, dass jemand vor Ort ist. Ohne Wahl gilt
„nicht im MCI-Netz“.

- **Dialog „Standort“** (`booking/LocationSheet`): ein `Sheet` mit dem Schild „Simulation“ neben dem
  Titel und dem Satz „Im Betrieb erkennt das MCI-Intranet den Standort selbst. …“ als Beschreibung;
  sie sagt auch, wo man ihn später ändert („auf der Seite „Konto“ und beim Buchen“), denn am Handy
  hat der Header dafür keine Schaltfläche.
  Darunter die Frage „Wo bist du gerade?“ als `legend` in der Lesestimme (Titel von Sheets sind Namen
  in der Schildstimme, Fragen nicht) und `Radio`-Zeilen: „Nicht im MCI-Netz“ zuerst, dann je aktives
  Gebäude „Im MCI-Netz von MCI I“, jede mit ihrer Folge („Buchungen frühestens 60 Minuten im
  Voraus.“, „Gehzeit als Vorlauf für Räume in MCI I, sonst 60 Minuten.“). Vorgewählt ist die
  gespeicherte Wahl, ohne Wahl „Nicht im MCI-Netz“. „Übernehmen“ speichert; „Abbrechen“, „Schließen“
  und Escape lassen eine gespeicherte Wahl stehen und speichern ohne Wahl „nicht im MCI-Netz“, damit
  der Tab nicht erneut fragt. Fokus wie bei jedem Sheet: beim Öffnen auf „Schließen“, danach zurück
  auf den Auslöser.
- **Wann er fragt** (`booking/LocationControl` im `Layout`): Ist in diesem Tab noch nichts gewählt,
  öffnet der Dialog von selbst, also gleich nach dem Anmelden und nach dem Abmelden wieder (der
  Standort gehört zur Person). Nur im angemeldeten Rahmen, nie auf der Anmeldung oder der Türanzeige.
  Die Wahl gilt für den Tab (`sessionStorage` `mrb.network`), auch nach dem Neuladen.
- **Header**: ab 768 px Schaltfläche mit Stecknadel (siehe Layout), sie öffnet den Dialog; am Handy
  keine Schaltfläche (INT-14). Nach „Übernehmen“ sagt eine höfliche Live-Region im Header „Standort
  übernommen: Im MCI-Netz von MCI I (Simulation).“, erst wenn der Dialog ganz zu ist (vorher blendet
  Radix den Rest für Screenreader aus); sie steht auch am Handy im Header. Nach der Frage beim Start
  steht der Fokus auf dem Inhalt (`#main`), nach einem Klick auf die Schaltfläche wieder auf ihr.
- **Seite „Konto“** (`account/LocationSection`, INT-14): Abschnitt „Standort“ mit dem Schild
  „Simulation“, der Wahl in Worten, warum sie zählt, und „Standort ändern“; derselbe Dialog mit
  derselben Ansage (`LocationDialog`), der Fokus kommt auf „Standort ändern“ zurück. Auf jeder
  Breite; am Handy neben dem Buchungsdialog der einzige Weg zum Dialog.
- **Buchungsdialog**: Zeile „Standort (Simulation)“ mit der Wahl in Worten und „Ändern“ (Name
  „Standort ändern“, Beschreibung: Wahl und Hinweis zum Vorlauf). Der Hinweis nennt den Vorlauf, den
  frühesten Beginn (nur am Tag, an dem er gilt; liegt er heute am Schluss oder danach, sagt er das)
  und „Im Betrieb erkennt das MCI-Intranet den Standort selbst.“. „Ändern“ öffnet den Standort-Dialog
  über dem Buchungsdialog (`nested`); danach steht der Fokus wieder auf „Ändern“, und die
  Live-Region des Formulars sagt den neuen Standort und was die Vorschau jetzt meint.
- **Raumseite, Raumliste, Zeitpläne** rechnen mit derselben Wahl, eine Minute Luft wie bei „Jetzt
  buchen“. Die Raumseite sagt bei „Jetzt buchen“, welcher Vorlauf gilt („Außerhalb des MCI-Netzes
  gilt ein Vorlauf von 60 Minuten. Im nächsten Schritt kannst du die Zeit und den Standort ändern.“,
  nach der Simulation „Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf.“), damit der
  kurze Vorlauf nie so aussieht, als wüsste die App, dass man vor Ort ist.
- **API**: Jede Anfrage trägt die Wahl als Header `X-Simulated-Location` (`building:<id>` oder
  `remote`, `api/client.ts`); ein gewähltes Gebäude, das es nicht mehr gibt, zählt überall (Header,
  Dialog, Seiten) wie „nicht im MCI-Netz“.

### Serienbuchungen (INT-94)

Mitarbeitende und Admins buchen einen Raum jede Woche oder alle 2 Wochen zur selben Zeit, höchstens
16 Wochen (`booking.series-max-weeks`, Spiegel in `booking/rules.ts`). Vertrag, Regeln und alle Texte
stehen in `docs/serienbuchungen.md`; die Bausteine in der Tabelle oben (`SeriesFields`,
`SeriesPreview`, `SeriesDone`, `SeriesBadge`).

- **Wer:** Die Rolle kommt aus der Anmeldung (`AuthContext`, wie „Türanzeige einrichten“ auf der
  Raumseite). „Wiederholen“ gibt es nur für `USER` und `ADMIN`; für Studierende und ohne bekannte
  Rolle fehlt der Teil ganz, nicht nur ausgegraut. Der Server lehnt Studierende ohnehin ab (403).
- **Dialog:** „Wiederholen“ steht im Teil „Zeit“ nach „Dauer“ und vor dem Standort. Mit einer Serie
  fallen die Vorschau des einen Termins, der Hinweis zum Limit und „Andere Möglichkeiten“ weg; am
  ersten Termin stehen nur Formfehler (Ende, Raster, Dauer, vergangen, 30 Tage) am Feld, Vorlauf,
  Öffnungszeit, Limit und „belegt“ sagt die Liste je Termin und sie halten nicht auf. Der Hinweis
  „Frei bis …“ am Beginn entfällt (er gilt nur für den ersten Tag), ebenso das Durchstreichen einer
  Dauer wegen der Belegung dieses Tages. „Bis“ rückt mit dem ersten Tag mit, bis die Person es
  selbst ändert.
- **Liste:** entprellt wie die Alternativen (300 ms), neu alle 15 s; eine Abfrage für eine Zeit, die
  nicht mehr gilt, bricht ab. Scheitert die Liste, ruht der Takt, bis jemand „Erneut prüfen“ drückt
  oder etwas ändert (sonst verschwände der Hinweis samt Fokus alle 15 s); eine 400 mit Feld steht
  am Feld statt in der Liste. Ein Fehler des Servers an „Bis“ (Vorschau oder Anlegen) steht dort
  allein, ohne den eigenen Hinweis „16 Termine, … Höchstens 16 Wochen …“: Im Betrieb kann die Grenze
  des Servers kleiner sein, zwei Sätze am Feld widersprächen sich. Raumcodes in „Stattdessen frei“
  sind ein eigenes Element mit `whitespace-nowrap` (Code und Name wie überall über
  `splitRoomName`), damit der Browser nie am Bindestrich trennt („IV-“ / „0.01 Altbau Salon“).
  Die eine höfliche Live-Region des Formulars sagt je neuem Ergebnis
  einmal „Vorschau der Serie: 16 Termine, 14 frei, 1 belegt, 1 nicht möglich.“; nach einem Wechsel
  des Standorts erst „Standort übernommen: …“ und die neuen Zahlen im selben Satz oder, wenn sie noch
  fehlen, „Die Termine werden neu geprüft.“, bis das neue Ergebnis die Ansage ablöst.
- **Buchen:** „3 Termine buchen“ (bei großer Schrift bricht die Beschriftung um, die Schaltfläche
  wächst); ohne Liste sagt ein Klick „Die Termine werden noch geprüft.“, bis das nächste Ergebnis
  die Ansage ablöst, nach einem Fehler der Liste „Die Termine lassen sich gerade nicht prüfen. Mit
  „Erneut prüfen“ versuchst du es noch einmal.“; ohne freien Termin heißt die Schaltfläche „Termine
  buchen“ (nicht „0 Termine buchen“), ein Klick sagt „Kein Termin ist frei. …“ mit dem Fokus auf
  „Termine“. Doppelklick schickt eine Anfrage. Keine zweite
  Rückfrage: Die Liste ist die Bestätigung. Fehler: 400 an „Bis“ (oder Datum, Beginn, Ende) mit
  Fokus; 403/404 als `Notice`; 409 „kein Termin mehr frei“ übernimmt die Termine des Servers in die
  Liste, zeigt „Buchen hat nicht geklappt. Kein Termin der Serie ist mehr frei.“ als `Notice` und
  setzt den Fokus auf „Termine“; ohne Antwort „Ob die Serie angelegt ist, ist offen. Sieh
  unter „Meine Buchungen“ nach …“ mit Link, ohne selbst nachzusehen.
- **Ergebnis:** „Serie gebucht“ im selben Sheet, Fokus auf „Fertig“, daneben „Zu meinen Buchungen“
  (Reiter „Kommend“); die Live-Region des Sheets sagt „Serie gebucht: 14 Termine in …, dienstags
  10:00 bis 11:00. Nicht gebucht: 2 Termine, Di., 17. Nov. und Di., 1. Dez.“.
- **Ersatz-Backends:** `e2e/fake-api/series.cjs` (dev:fake, E2E) und `src/test/fakeSeriesApi.ts`
  (Vitest) bilden den Vertrag nach; `booking/series.backend.test.mjs` prüft beide und den Plan des
  Dialogs gegen die gemeinsamen Fälle des Backends.

## Bewegung

Grundsatz: Bewegung antwortet auf eine Handlung und zeigt, was sich geändert hat. Nichts bewegt sich
von allein, keine Einblend-Kaskaden beim Laden, keine Hover-Animation auf jeder Zeile.

| Fall | Dauer | Kurve |
|---|---|---|
| Druckfeedback (Skalierung) | 120 ms | `ease-out-strong` |
| Farb- und Rahmenwechsel | 160 ms; die gedrückte Farbe springt beim Drücken sofort an und läuft beim Loslassen in 160 ms aus | `ease-out-strong` |
| Beschriftung weicht dem Spinner (Ladezustand einer Schaltfläche) | 220 ms | `ease-out-strong` |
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
- Zeiten in deutscher Schreibweise: „14:00 bis 15:00“, „Dienstag, 13. Oktober“.
- Benennen, was es ist: „Räume“, „Meine Buchungen“, „Verwaltung“. Kein „Home“, kein „Dashboard“.
- Die eigene Buchung heißt als Name wie der Bereich, in dem sie steht: „Meine Buchung“ in Legende,
  Blöcken und Status der Raumseite, passend zu „Meine Buchungen“ in der Navigation (bis INT-28 stand
  dort „Deine Buchung“). Sätze an die Person bleiben in der Du-Form („Gerade läuft deine Buchung bis
  11:00.“, „Deine nächste beginnt um 13:00.“).
- In Formularen wird nur gekennzeichnet, was optional ist: „Titel (optional)“. Pflichtfelder
  bekommen kein Sternchen.
- Keine Ticketnummern und keine Entwicklerwörter im sichtbaren Text.

## Diagramme für Folien und Bericht

Die Diagramme in `docs/diagrams/` (INT-91) sprechen dieselbe Sprache wie die App, damit Folie und
Demo zusammenpassen: weißer Grund, Noto Sans, Farben nur aus der hellen Palette (der Test
`frontend/scripts/diagrams.test.mjs` lehnt andere ab). Eine Person handelt in einem weißen Kästchen
mit runden Enden und Rand in `ink`, das System in `accent-soft` mit Rand in `accent`. Der Raumstatus
hat die Statusflächen (`reserved-soft`, `occupied-soft`, `free-soft` mit Rand in `reserved`,
`occupied`, `free`) und steht immer als Wort im Kästchen, nie nur als Farbe. Was noch in Arbeit ist,
hat einen gestrichelten Rand in `accent` und „(in Arbeit)“ im Text, Geplantes einen gestrichelten
Rand in `line-strong` und „(geplant)“ bzw. „(offene Frage)“. Hinweise stehen auf `surface-2`.
Linien sind 3 px in `ink-2`, gestrichelte Pfeile (`-.->`, im Sequenzdiagramm `-->>`) heißen
„in Arbeit“ wie in der Legende; keine Linie läuft durch eine Beschriftung oder unter ihren weißen
Kasten (das Render-Skript misst beides). Für Screenreader ist jedes SVG ein Bild (`role="img"`) mit
Titel und Beschreibung, ohne den Namen des Diagrammtyps von Mermaid. Jedes Bild ist eine
ganze Folie (1920 × 1080) mit dem Titel oben links (52 px, fett); die kleinste Schrift ist 36 px,
also 18 pt, wenn das Bild die Folie füllt. Diagramme einer Familie (Anwendungsfälle, Abläufe,
Sonderfälle) haben dieselbe Schriftgröße. Eine Legende für die erste Diagrammfolie ist
`legende.png`. Erzeugt werden die Bilder mit `frontend/scripts/render-diagrams.mjs`; Einzelheiten
in [docs/diagrams/README.md](../diagrams/README.md).

## Was wir bewusst nicht tun

Orange außerhalb der Marke, rot gefüllte Schaltflächen, getönte Status-Pillen, Kartenraster,
Schatten auf Flächen, Karten mit farbigem linken Rand, Verläufe als Schmuck, durchscheinende
Leisten, die Schildstimme für Sätze oder unter 18 px, Großbuchstaben-Labels, Pfeile hinter
Linktexten, Emojis als Icons, Icons ohne Text (Ausnahme: „Schließen“, „Passwort anzeigen“ sowie
der Standort im Header bei Admins von 768 bis 1279 px, „Konto“ im Header bis 1023 px und die Glocke im Header, immer mit Namen für Screenreader), Farbe als einziges Merkmal,
Animationen zur Zierde.

## Prüfen

1. `npm run check:contrast` nach jeder Farbänderung; die Tabellen in `tokens.md` ersetzen. Die Werte
   der hellen Palette, die beiden Schriftdateien und „hell für alle“ hält zusätzlich
   `frontend/src/index.css.test.mjs` fest (läuft mit `npm test`); wer einen Wert bewusst ändert,
   ändert ihn auch dort.
2. `/ui` im Entwicklungsbuild bei 390 px ansehen, dazu bei 320 px (oder 400 % Zoom in einem 1280 px
   breiten Fenster): nichts scrollt horizontal. Dann bei 768 und 1024 px, den beiden Breakpoints.
3. Die dunkle Palette ist nicht eingeschaltet. Zum Gegenprüfen in der Konsole
   `document.documentElement.dataset.theme = 'dark'` setzen.
4. Tastatur: alles erreichbar, Fokus sichtbar, Escape schließt Sheet und Dialog.
5. Reduzierte Bewegung im System einschalten und gegenprüfen.
6. Am echten Handy testen (Safari und Chrome), nicht nur im Emulator.
