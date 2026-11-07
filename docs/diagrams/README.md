# Diagramme: wer was tut, wie eine Buchung abläuft, wohin die Daten gehen

Beim Zwischenstand am 14.10.2026 hat sich der Auftraggeber Abläufe aus der echten Welt gewünscht
statt Technik: was beim Buchen passiert, wohin die Daten gehen, wie der PIN entsteht und wer ihn hat,
wie der Check-in funktioniert und wann ein Raum wieder frei wird. Dazu Anwendungsfälle je Rolle und
Entscheidungen mit Grund. Diese Seite sammelt die Diagramme dafür (Story INT-91). Sie sind für die
Abschlusspräsentation (INT-51), den technischen Bericht (INT-52) und das Manual (INT-53) gedacht.

**Stand:** 07.11.2026. Jede Aussage ist gegen den Code auf `main` (Stand a80279c) geprüft und gegen
die offenen Branches, die diese Abläufe ändern: Standort-Pop-up (INT-29), Push und Glocke (INT-34),
Türsystem-Simulator (INT-36), Gerätepanel (INT-38) und Statistik-Ansicht (INT-40). Was erst mit
einem dieser Pull Requests kommt, ist im Bild als „(in Arbeit)“ markiert (Liste
[unten](#was-erst-mit-offenen-pull-requests-kommt)).

Die Quellen (`*.mmd`) sind Mermaid und lassen sich als Text ändern. Daraus entstehen je ein SVG
(für Bericht und Web, Schrift eingebettet) und ein PNG (für Folien), beide 16:9 in 1920 × 1080 mit
weißem Grund. Wie man sie neu erzeugt, steht [am Ende](#bilder-neu-erzeugen). Die Entscheidungen in
einfacher Sprache stehen auf einer eigenen Seite: [Entscheidungen kurz erklärt](entscheidungen.md).

## So liest man die Bilder

| Form                                                  | Bedeutung                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Weißes Kästchen mit runden Enden, dunkler Rand        | Eine Person tut etwas („Du buchst in der App“).                                                  |
| Blaues Kästchen, eckig                                | Das System tut etwas.                                                                            |
| Gelb „Reserviert“, rot „Belegt“, grün „Frei“          | Status des Raums wie in der App. Das Wort steht immer im Kästchen, die Farbe allein sagt nichts. |
| Blau gestrichelt, „(in Arbeit)“                       | Gibt es im Backend oder als offenen Pull Request, aber noch nicht auf `main`.                    |
| Grau gestrichelt, „(geplant)“                         | Entschieden, aber noch nicht umgesetzt.                                                          |
| Graues Kästchen ohne Pfeil                            | Hinweis oder Grenze des Systems.                                                                 |
| Figur oder weißer Kasten mit Linien (Anwendungsfälle) | Wer das System nutzt. Eine Linie heißt: nutzt diesen Fall.                                       |

Die Bilder nutzen die Farben der App (`docs/design/tokens.md`, helle Palette) und die Schrift Noto
Sans. Jede Beschriftung ist im fertigen Bild mindestens 28 px hoch, auf einer Folie also rund 14 pt.

## 1 Wer nutzt das System?

Drei Rollen, je ein Anwendungsfall-Diagramm. Links steht die Rolle, in der Mitte, was sie mit dem
System tun kann. Rechts stehen die Beteiligten, die keine Menschen sind: das Türsystem und die Uhr
des Systems, die alle 30 Sekunden prüft, was zu tun ist.

### Mitarbeitende und Lehrende

![Anwendungsfälle für Mitarbeitende und Lehrende: Anmelden, Standort angeben, Raum suchen, buchen, Zutritt sehen, einchecken, auschecken oder stornieren; Lüftung schalten in Arbeit, Serie buchen geplant. Rechts Türsystem und Uhr des Systems.](use-cases-mitarbeitende.svg)

Mitarbeitende und Lehrende (Rolle User) finden einen Raum, buchen ihn, auch spontan, und checken
in der App oder mit dem PIN an der Tür ein. Ohne Check-in gibt die Uhr des Systems den Raum nach 5
Minuten von selbst frei. Den Standort wählt man im Prototyp selbst („Simulation“); im Betrieb
erkennt ihn das MCI-Netz. Quelle: [use-cases-mitarbeitende.mmd](use-cases-mitarbeitende.mmd),
Folie: [PNG](use-cases-mitarbeitende.png).

### Studierende

![Anwendungsfälle für Studierende: wie Mitarbeitende, aber nur freigegebene Räume suchen und buchen; nicht für Studierende sind Serie buchen, Verwaltung und Statistik.](use-cases-studierende.svg)

Studierende nutzen die App wie alle anderen, sehen und buchen aber nur Räume, die das MCI für sie
freigegeben hat. Serienbuchungen, Verwaltung und Statistik gibt es für sie nicht. Quelle:
[use-cases-studierende.mmd](use-cases-studierende.mmd), Folie: [PNG](use-cases-studierende.png).

### Admins

![Anwendungsfälle für Admins: alles wie Mitarbeitende, dazu Gebäude, Stockwerke und Räume pflegen, Zugangsart und Boxcode festlegen, Räume für Studierende freigeben, Tags verwalten, alle Buchungen sehen und stornieren, Türanzeige einrichten; Statistik, Simulator und Ereignislog in Arbeit, Nutzerkonten geplant.](use-cases-admin.svg)

Admins können alles, was Mitarbeitende können. Dazu pflegen sie Räume samt Zugangsart, geben Räume
für Studierende frei und sehen und stornieren alle Buchungen; die betroffene Person bekommt dann
einen Hinweis. Statistik-Ansicht, Türsystem-Simulator und Ereignislog sind in Arbeit. Quelle:
[use-cases-admin.mmd](use-cases-admin.mmd), Folie: [PNG](use-cases-admin.png).

## 2 Wie läuft eine Buchung ab?

Der Ablauf ist für alle Räume gleich, nur der Zutritt und der Check-in unterscheiden sich je
Zugangsart. Jedes Bild hat drei Spalten: buchen, ab Beginn (5 Minuten zum Einchecken) und danach,
mit oder ohne Check-in.

### Raum mit Türsystem (Digital)

![Ablauf Digital: Du buchst, das System erzeugt einen PIN nur für dich und gibt ihn ans Türsystem. Ab Beginn reserviert, 5 Minuten zum Einchecken. Mit PIN an der Tür oder in der App belegt, Tür, Licht und Lüftung an; nach Ende oder Auschecken frei, PIN ungültig, Lüftung 10 Minuten Nachlauf. Ohne Check-in Freigabe.](ablauf-digital.svg)

Nach dem Buchen erzeugt das System einen 6-stelligen PIN, den nur du siehst, und gibt ihn ans
Türsystem. Ab Beginn ist die PIN-Eingabe an der Tür der Check-in; Tür, Licht und Lüftung gehen an.
Am Ende, beim Auschecken oder wenn niemand eincheckt, gilt der PIN nicht mehr, die Geräte gehen aus,
die Lüftung läuft 10 Minuten nach. Türsystem und Geräte sind simuliert; im Demoraum schaltet das
Licht über KNX, wenn der Aufbau angeschlossen ist (INT-89). Quelle:
[ablauf-digital.mmd](ablauf-digital.mmd), Folie: [PNG](ablauf-digital.png).

### Raum mit Schlüsselbox

![Ablauf Schlüsselbox: Du buchst, die App zeigt dir den Code der Box und den Abholhinweis. Ab Beginn reserviert. Schlüssel aus der Box, in der App einchecken, belegt ohne Gerätesteuerung; nach Ende oder Auschecken frei mit Hinweis Schlüssel zurücklegen, das prüft niemand. Ohne Check-in Freigabe, der Code wird nicht mehr angezeigt.](ablauf-schluesselbox.svg)

Der Code der Box gehört zum Raum, nicht zur Buchung: Der Admin hinterlegt, was an der Box
eingestellt ist. Die App zeigt ihn nur der buchenden Person, solange ihre Buchung läuft oder
bevorsteht. Eingecheckt wird in der App; ob der Schlüssel zurückkommt, kann das System nicht prüfen.
Quelle: [ablauf-schluesselbox.mmd](ablauf-schluesselbox.mmd), Folie: [PNG](ablauf-schluesselbox.png).

### Offener Raum

![Ablauf Offen: Du buchst, kein Code nötig. Ab Beginn reserviert. In der App einchecken, belegt; nach Ende oder Auschecken frei. Ohne Check-in Freigabe.](ablauf-offen.svg)

Die Tür ist nicht versperrt, es gibt keinen Code. Eingecheckt wird in der App; der Check-in dient
nur dazu, ungenutzte Räume nach 5 Minuten wieder freizugeben. Quelle:
[ablauf-offen.mmd](ablauf-offen.mmd), Folie: [PNG](ablauf-offen.png).

### Status einer Buchung

![Status einer Buchung: Buchen führt zu Reserviert. Von dort Check-in zu Eingecheckt, 5 Minuten ohne Check-in zu Freigegeben, Stornieren zu Storniert. Von Eingecheckt Ende oder Auschecken zu Abgeschlossen oder Stornieren zu Storniert.](status-buchung.svg)

Jede Buchung hat genau einen dieser Status; so steht er unter „Meine Buchungen“. Freigegeben,
abgeschlossen und storniert sind endgültig, der Raum ist dann frei. Quelle:
[status-buchung.mmd](status-buchung.mmd), Folie: [PNG](status-buchung.png).

## 3 Wohin gehen die Daten?

### Überblick

![Datenfluss: Die App schickt Anmeldung, Buchung, Check-in und Standort an den Server und bekommt eigene Buchungen mit PIN oder Boxcode nur für dich. Der Server speichert in der Datenbank, Passwort als Hash, PIN und Boxcode verschlüsselt; gibt den PIN ans Türsystem; schaltet Licht und Lüftung; gibt der Türanzeige Status ohne Namen, Admins Buchungen mit Namen ohne Tür-PIN; Erinnerungen über den Push-Dienst in Arbeit.](datenfluss.svg)

Alles läuft über den Server; die App spricht nie direkt mit Türsystem, Geräten oder Datenbank.
Passwörter liegen nur als Hash in der Datenbank, PIN und Boxcode verschlüsselt (AES-256-GCM). Die
Türanzeige am Tablet zeigt keine Namen, die Statistik nur Summen. Erinnerungen per Push gehen über
den Dienst des Browser-Herstellers (Google, Mozilla, Apple), deshalb stehen darin nie ein PIN oder
ein Code. Quelle: [datenfluss.mmd](datenfluss.mmd), Folie: [PNG](datenfluss.png).

### Der Weg des PINs

![Der Weg des Tür-PINs als Ablauf zwischen dir, Server, Datenbank und Türsystem: buchen, PIN erzeugen, verschlüsselt speichern, ans Türsystem; in Meine Buchungen nur für dich; an der Tür eingeben, Check-in; am Ende löschen. Admins sehen den PIN nicht.](pin-weg.svg)

Den Tür-PIN haben nur zwei: die buchende Person (unter „Meine Buchungen“) und das Türsystem.
Admins sehen ihn nicht, auch nicht unter „Alle Buchungen“; Push-Nachrichten und Protokolle
enthalten ihn nie. Er öffnet die Tür erst ab Beginn und gilt nach Ende, Auschecken, Storno oder
Freigabe nicht mehr. Quelle: [pin-weg.mmd](pin-weg.mmd), Folie: [PNG](pin-weg.png).

## 4 Sonderfälle

### Jemand ist schon im Raum

![Sonderfall jemand ist schon im Raum: Überzieht die vorige Buchung, endet sie zur gebuchten Zeit und ihr PIN öffnet nicht mehr. Ist jemand ohne Buchung drin, gehört der Raum dir. Du checkst ein wie immer und klärst es vor Ort. Das System sieht nicht, wer im Raum ist.](sonderfall-raum-besetzt.svg)

Das System kennt nur Buchungen, keine Personen im Raum (kein Sensor, Entscheidung zum Check-in).
Es schickt niemanden weg; App und Türanzeige zeigen aber, dass der Raum gebucht ist, ohne Namen.
Wichtig: Auch wenn jemand drin ist, innerhalb von 5 Minuten einchecken, sonst wird der Raum frei
und die andere Person könnte ihn buchen. Quelle:
[sonderfall-raum-besetzt.mmd](sonderfall-raum-besetzt.mmd), Folie: [PNG](sonderfall-raum-besetzt.png).

### Kein Check-in

![Sonderfall kein Check-in am Beispiel 10:00: 09:55 Erinnerung, 10:00 reserviert mit Countdown, 10:03 zweite Erinnerung, 10:05 frei, bis etwa 10:05:30 Freigabe mit Hinweis; danach kein Einchecken mehr, zählt als No-Show.](sonderfall-kein-checkin.svg)

Ab 10:05 gilt der Raum sofort als frei, auch für die Anzeige; spätestens beim nächsten Lauf der
Uhr (alle 30 Sekunden) wird die Buchung freigegeben, der PIN gilt nicht mehr und du bekommst einen
Hinweis. Einchecken geht danach nicht mehr („Check-in-Frist abgelaufen“), neu buchen schon, wenn
der Raum noch frei ist. Quelle: [sonderfall-kein-checkin.mmd](sonderfall-kein-checkin.mmd),
Folie: [PNG](sonderfall-kein-checkin.png).

### Ein Admin storniert

![Sonderfall ein Admin storniert unter Alle Buchungen: Die Buchung ist storniert, auch wenn eingecheckt. PIN ungültig, Tür zu, Licht aus, Lüftung Nachlauf, Raum frei. Die Person sieht Storniert; Hinweis per Push und Glocke in Arbeit.](sonderfall-admin-storniert.svg)

Admins dürfen jede Buchung stornieren, auch eine, in der schon jemand eingecheckt ist. Alles, was
beim normalen Ende passiert, passiert sofort; dazu bekommt die Person den Hinweis „Buchung
storniert“. Storniert sie selbst, bekommt sie keinen. Quelle:
[sonderfall-admin-storniert.mmd](sonderfall-admin-storniert.mmd), Folie: [PNG](sonderfall-admin-storniert.png).

### Ein Raum wird für Studierende gesperrt

![Sonderfall ein Admin nimmt einen Raum aus der Freigabe für Studierende: Bestehende Buchungen von Studierenden gelten weiter, Zutritt, Einchecken und Stornieren wie vorher. Neue Buchungen gehen nicht mehr, der Raum ist für Studierende ausgeblendet, die Raumseite sagt Diesen Raum gibt es nicht.](sonderfall-student-flag.svg)

Nimmt das MCI einen Raum aus der Freigabe, bleiben die Buchungen von Studierenden gültig
(Entscheidung in CLAUDE.md). Neu buchen können sie ihn nicht mehr, und er ist für sie überall
ausgeblendet, auch die Raumseite ihrer eigenen laufenden Buchung. Quelle:
[sonderfall-student-flag.mmd](sonderfall-student-flag.mmd), Folie: [PNG](sonderfall-student-flag.png).

### Die Zugangsart eines gebuchten Raums ändert sich

![Sonderfall ein Admin ändert die Zugangsart eines gebuchten Raums: Weg von Digital gilt der PIN nicht mehr, hin zu Digital gibt es einen neuen PIN. Die Personen bekommen den Hinweis Neuer Zutritt ohne Code; den neuen Code gibt es nur unter Meine Buchungen.](sonderfall-zugangsart.svg)

Der Admin darf die Zugangsart auch mit Buchungen ändern; das System zieht die PINs sofort nach.
Wer betroffen ist, bekommt einen Hinweis ohne Code, weil Push-Nachrichten über fremde Dienste
laufen. Quelle: [sonderfall-zugangsart.mmd](sonderfall-zugangsart.mmd),
Folie: [PNG](sonderfall-zugangsart.png).

## 5 Entscheidungen

Warum das System so ist, in einfacher Sprache mit Grund und Folge: [entscheidungen.md](entscheidungen.md).
Die ausführliche Fassung mit Alternativen steht in den [ADRs](../adr/README.md).

## Für Folien und Bericht

Vorschlag; die Präsentation (INT-51) und der Bericht (INT-52) gibt es noch nicht. Für Folien die
PNG nehmen (16:9, passt ohne Zuschnitt auf eine Folie), für den Bericht die SVG (scharf in jeder
Größe; falls das Werkzeug kein SVG kann, das PNG).

| Folie (Abschlusspräsentation, INT-51)                          | Bild                                                                                                                                                       |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wer nutzt das System?                                          | `use-cases-mitarbeitende.png`, als Rückfrage-Folien `use-cases-studierende.png` und `use-cases-admin.png`                                                  |
| Eine Buchung von A bis Z (zur Live-Demo im Raum mit Türsystem) | `ablauf-digital.png`                                                                                                                                       |
| Ohne Türsystem: Schlüsselbox und offener Raum                  | `ablauf-schluesselbox.png`, `ablauf-offen.png`                                                                                                             |
| Was „Reserviert“, „Eingecheckt“, „Freigegeben“ heißt           | `status-buchung.png`                                                                                                                                       |
| Wohin gehen die Daten?                                         | `datenfluss.png`                                                                                                                                           |
| Wer hat den PIN?                                               | `pin-weg.png`                                                                                                                                              |
| Was, wenn …? (je Frage eine Folie, gut als Reserve für Fragen) | `sonderfall-raum-besetzt.png`, `sonderfall-kein-checkin.png`, `sonderfall-admin-storniert.png`, `sonderfall-student-flag.png`, `sonderfall-zugangsart.png` |
| Warum so?                                                      | Text aus [entscheidungen.md](entscheidungen.md), höchstens fünf Zeilen je Folie                                                                            |

| Kapitel (technischer Bericht, INT-52)          | Bild                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Anforderungen und Rollen                       | `use-cases-mitarbeitende.svg`, `use-cases-studierende.svg`, `use-cases-admin.svg`          |
| Fachlicher Ablauf (Kontrollfluss)              | `ablauf-digital.svg`, `ablauf-schluesselbox.svg`, `ablauf-offen.svg`, `status-buchung.svg` |
| Datenschutz und Sicherheit (Informationsfluss) | `datenfluss.svg`, `pin-weg.svg`                                                            |
| Betrieb und Grenzfälle                         | alle `sonderfall-*.svg`                                                                    |
| Entscheidungen                                 | [entscheidungen.md](entscheidungen.md) als Übersicht, Einzelheiten in den ADRs             |

Im Manual (INT-53) stehen schon: `status-buchung.png` im Kapitel „Für alle“ (Abschnitt „So läuft
eine Buchung ab“) und `sonderfall-zugangsart.png` im Kapitel für Admins (Abschnitt „Die Zugangsart
wählen“); das Kapitel für Studierende sagt den Sonderfall „Raum für Studierende gesperrt“ in
Worten. Das PDF des Manuals hat damit 20 von höchstens 20 Seiten; mehr Bilder dort kosten Platz
für die Bilder nach dem Feature-Freeze (`docs/manual/README.md`).

## Was erst mit offenen Pull Requests kommt

Stand 07.11.2026. Ist ein Pull Request gemergt, die Markierung „(in Arbeit)“ in der Quelle
entfernen, die Klasse `arbeit` durch die normale ersetzen und die Bilder neu erzeugen.

| Im Bild „(in Arbeit)“ oder „(geplant)“                                                                                      | Story und Branch                                                                                    | Was heute auf `main` gilt                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push-Erinnerung 5 Min vor Beginn und 2 Min vor Fristende; Hinweise „Buchung storniert“, „Neuer Zutritt“ per Push und Glocke | INT-34, `aj8725/int-34-frontend-push-berechtigung-service-worker-benachrichtigungen`                | Das Backend erzeugt alle Nachrichten (INT-33), die App kann sie aber noch nicht anzeigen. Sichtbar sind der Countdown zum Check-in, der Hinweis „Buchung freigegeben“ auf der offenen Seite und der Status unter „Meine Buchungen“. |
| Türsystem-Simulator bedienen; Hinweis „PIN … an Tür-System übergeben (Simulation)“ nach dem Buchen                          | INT-36, `aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up`                | Die PIN-Prüfung an der Tür gibt es im Backend (INT-35), ohne Seite dafür.                                                                                                                                                           |
| Lüftung schalten; Ereignislog der Geräte lesen                                                                              | INT-38, `aj8725/int-38-frontend-geratepanel-turlichtluftung-mit-luftungsschalter` (baut auf INT-36) | Geräte schalten automatisch (INT-37), das Übersteuern gibt es nur in der API.                                                                                                                                                       |
| Statistik ansehen, CSV laden (Ansicht)                                                                                      | INT-40, `aj8725/int-40-frontend-statistik-dashboard-mit-recharts-und-tabellen`                      | Kennzahlen und CSV gibt es in der API (INT-39), die Seite „Statistik“ ist ein Platzhalter.                                                                                                                                          |
| Standort angeben (Simulation)                                                                                               | INT-29, `aj8725/int-29-netzwerk-regel-als-pop-up-simulation-standortwahl-und`                       | Gilt schon, als Feld „MCI-Netz (Simulation)“ im Buchungsdialog; mit INT-29 als Dialog „Standort“ nach dem Anmelden. Im Bild deshalb nicht markiert.                                                                                 |
| Serie buchen; nach 2 verpassten Check-ins Rest storniert (geplant)                                                          | INT-93, INT-94 (kein Branch)                                                                        | Entschieden am 25.10.2026, noch nicht umgesetzt.                                                                                                                                                                                    |
| Nutzerkonten verwalten (geplant)                                                                                            | INT-14                                                                                              | Noch nicht umgesetzt.                                                                                                                                                                                                               |

## Bilder neu erzeugen

Mermaid ist bewusst keine Abhängigkeit des Projekts. Einmal außerhalb des Repos installieren, dann
mit dem Skript rendern (Playwright und Chrome wie bei den E2E-Tests):

```bash
npm install --prefix <ordner-außerhalb> mermaid@11.17.2
cd frontend
node scripts/render-diagrams.mjs --mermaid <ordner-außerhalb>/node_modules/mermaid/dist/mermaid.min.js
node scripts/render-diagrams.mjs --mermaid <…>/mermaid.min.js ablauf-digital.mmd   # nur eins
npm test                                                                          # prüft die Bilder
```

- **Die Quelle ändern, nie das Bild.** Jedes SVG trägt den Fingerabdruck seiner Quelle
  (`data-quelle`); `frontend/scripts/diagrams.test.mjs` (läuft mit `npm test`) meldet jedes Bild,
  das nicht mehr zur Quelle passt, jede Farbe außerhalb der hellen Palette, fehlende Titel und
  Beschreibungen und kaputte Links.
- Das Skript bricht ab, wenn eine Beschriftung im Bild kleiner als 28 px würde: dann Text kürzen
  oder das Diagramm teilen. Gleiche Quelle gibt byteweise gleiche Bilder.
- Jede Quelle beginnt mit `accTitle` (kurzer Titel) und `accDescr` (der Inhalt in Sätzen); daraus
  werden Titel und Beschreibung im SVG für Screenreader.
- Farben nur über die `classDef` am Ende jeder Quelle, Werte aus `docs/design/tokens.md`. Zeilen
  bricht die Quelle selbst um (`<br/>`).
- Gitea zeigt `.mmd`-Dateien als Text. Zum Ausprobieren eine Quelle in einen Mermaid-Editor
  kopieren; die Formen `person` und `text` brauchen Mermaid 11.
