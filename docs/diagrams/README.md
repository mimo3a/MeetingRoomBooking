# Diagramme: wer was tut, wie eine Buchung abläuft, wohin die Daten gehen

Beim Zwischenstand am 14.10.2026 hat sich der Auftraggeber Abläufe aus der echten Welt gewünscht
statt Technik: was beim Buchen passiert, wohin die Daten gehen, wie der PIN entsteht und wer ihn hat,
wie der Check-in funktioniert und wann ein Raum wieder frei wird. Dazu Anwendungsfälle je Rolle und
Entscheidungen mit Grund. Diese Seite sammelt die Diagramme dafür (Story INT-91). Sie sind für die
Abschlusspräsentation (INT-51), den technischen Bericht (INT-52) und das Manual (INT-53) gedacht.

**Stand:** 07.11.2026. Jede Aussage ist gegen den Code auf `main` (Stand a80279c) geprüft und gegen
die offenen Branches, die diese Abläufe ändern: Standort-Pop-up (INT-29), Push und Glocke (INT-34),
Türsystem-Simulator (INT-36), Gerätepanel (INT-38) und Statistik-Ansicht (INT-40). Was es im
Prototyp noch nicht zu sehen gibt, ist im Bild als „(in Arbeit)“ markiert (Liste
[unten](#was-erst-mit-offenen-pull-requests-kommt)).

Die Quellen (`*.mmd`) sind Mermaid und lassen sich als Text ändern. Daraus entstehen je ein SVG
(für Bericht und Web, Schrift eingebettet) und ein PNG (für Folien). Jedes Bild ist eine ganze Folie
im Format 16:9 (1920 × 1080) mit dem Titel oben. Wie man die Bilder neu erzeugt, steht
[am Ende](#bilder-neu-erzeugen). Die Entscheidungen in einfacher Sprache stehen auf einer eigenen
Seite: [Entscheidungen kurz erklärt](entscheidungen.md).

## So liest man die Bilder

![Legende: Weißes Kästchen mit runden Enden, eine Person tut etwas. Blaues Kästchen, das System tut etwas. Gelb Reserviert, rot Belegt, grün Frei, der Status des Raums, das Wort steht immer im Kästchen. Blau gestrichelt in Arbeit, ebenso ein gestrichelter Pfeil; grau gestrichelt geplant oder offene Frage. Graues Kästchen, ein Hinweis. Blaues Oval ein Anwendungsfall, Figur eine Rolle, weißer Kasten ein anderes System. Ein Punkt, an dem sich Linien treffen.](legende.svg)

| Form                                                 | Bedeutung                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Weißes Kästchen mit runden Enden, dunkler Rand       | Eine Person tut etwas („Du buchst in der App“).                                                         |
| Blaues Kästchen, eckig                               | Das System tut etwas.                                                                                   |
| Gelb „Reserviert“, rot „Belegt“, grün „Frei“         | Status des Raums wie in der App. Das Wort steht immer im Kästchen, die Farbe allein sagt nichts.        |
| Blau gestrichelt, „(in Arbeit)“; gestrichelter Pfeil | Im Backend fertig oder als offener Pull Request gebaut, im Prototyp aber noch nicht zu sehen.           |
| Grau gestrichelt, „(geplant)“                        | Entschieden, aber noch nicht gebaut.                                                                    |
| Grau gestrichelt, „(offene Frage)“                   | So ist es heute; ob es so bleibt, entscheidet das Team (CLAUDE.md, „Offene Fragen“).                    |
| Graues Kästchen                                      | Hinweis oder Grenze des Systems.                                                                        |
| Blaues Oval im Rahmen „MCI Raumbuchung“              | Anwendungsfall: etwas, das jemand mit dem System tun kann.                                              |
| Figur links, weißer Kasten rechts außerhalb          | Wer das System nutzt (Rolle) bzw. wer mitwirkt, ohne es zu bedienen. Eine Linie heißt: wirkt dabei mit. |
| Punkt, an dem sich zwei Linien treffen               | Der Pfeil danach gilt für beide („Stornieren“ aus „Reserviert“ und aus „Eingecheckt“).                  |

Die Bilder nutzen die Farben der App (`docs/design/tokens.md`, helle Palette) und die Schrift Noto
Sans. Jede Beschriftung ist mindestens 36 px hoch, also 18 pt, wenn das Bild die Folie füllt.
Diagramme einer Familie (Anwendungsfälle, Abläufe, Sonderfälle) haben dieselbe Schriftgröße, damit
Folien nebeneinander gleich aussehen.

## 1 Wer nutzt das System?

Drei Rollen, je ein Anwendungsfall-Diagramm nach UML. Links steht die Rolle, im Rahmen „MCI
Raumbuchung“, was sie mit dem System tun kann. Rechts außerhalb stehen die Beteiligten, die nicht
selbst bedienen: das Türsystem, die Uhr des Systems (sie prüft etwa alle 30 Sekunden, was zu tun
ist) und beim Admin die Person, deren Buchung er storniert. Alle Anwendungsfälle setzen eine
Anmeldung voraus.

### Mitarbeitende und Lehrende

![Anwendungsfälle für Mitarbeitende und Lehrende im Rahmen MCI Raumbuchung: Raum suchen und Belegung sehen, Raum buchen auch spontan, Standort angeben (Simulation), Serie buchen (geplant), Zutritt sehen, Einchecken, Auschecken oder stornieren, Lüftung schalten (in Arbeit). Rechts das Türsystem beim Einchecken, PIN an der Tür in Arbeit, und die Uhr des Systems: erinnern (in Arbeit), ohne Check-in freigeben.](use-cases-mitarbeitende.svg)

Mitarbeitende und Lehrende (Rolle User) finden einen Raum, buchen ihn, auch spontan, und checken in
der App ein. Mit dem PIN an der Tür einzuchecken ist in Arbeit: Das Backend kann den PIN prüfen,
aber auf `main` ruft das niemand auf; im Prototyp tippt ihn künftig ein Admin im
Türsystem-Simulator (INT-36). Ohne Check-in gibt die Uhr des Systems den Raum nach 5 Minuten von
selbst frei. Den Standort wählt man im Prototyp selbst („Simulation“); im Betrieb erkennt ihn das
MCI-Netz. Quelle: [use-cases-mitarbeitende.mmd](use-cases-mitarbeitende.mmd), Folie:
[PNG](use-cases-mitarbeitende.png).

### Studierende

![Anwendungsfälle für Studierende, nur für Räume, die für sie buchbar sind: wie Mitarbeitende, aber ohne Serie, Verwaltung und Statistik.](use-cases-studierende.svg)

Studierende nutzen die App wie alle anderen, sehen und buchen aber nur Räume, bei denen der Admin
„Für Studierende buchbar“ angehakt hat. Serienbuchungen, Verwaltung und Statistik gibt es für sie
nicht. Quelle: [use-cases-studierende.mmd](use-cases-studierende.mmd), Folie:
[PNG](use-cases-studierende.png).

### Admins

![Anwendungsfälle für Admins: Kann außerdem alles, was Mitarbeitende können. Im Rahmen: Gebäude, Stockwerke, Räume, Tags pflegen, Zugangsart und Boxcode festlegen, Räume für Studierende buchbar machen, alle Buchungen sehen und stornieren, Türanzeige am Tablet einrichten; Statistik ansehen, Türsystem-Simulator bedienen und Ereignislog der Geräte lesen in Arbeit; Nutzerkonten verwalten geplant.](use-cases-admin.svg)

Ein Admin hat alle Anwendungsfälle der Mitarbeitenden (in UML eine Vererbung zwischen den Rollen;
im Bild als Hinweis links oben, weil Mermaid keinen Vererbungspfeil zeichnet). Dazu pflegen Admins
Räume samt Zugangsart, machen Räume für Studierende buchbar und sehen und stornieren alle
Buchungen. Statistik-Ansicht, Türsystem-Simulator und Ereignislog sind in Arbeit; Kennzahlen und
Tabelle zum Herunterladen gibt es schon im Backend (INT-39). Quelle:
[use-cases-admin.mmd](use-cases-admin.mmd), Folie: [PNG](use-cases-admin.png).

## 2 Wie läuft eine Buchung ab?

### Was beim Buchen passiert

![Was beim Buchen passiert: Du gibst den Standort an (Simulation) und wählst Raum und Zeit. Das System prüft die Zeit (Viertelstunde, höchstens 4 Stunden, bis 30 Tage voraus, Öffnungszeit), den Vorlauf (im MCI-Netz des Gebäudes die Gehzeit, sonst 60 Minuten), höchstens 2 Buchungen zur selben Zeit und ob der Raum frei ist. Alles passt: reserviert ab Beginn, Zutritt je nach Zugangsart. Raum belegt: andere Zeiten am selben Tag, andere oder größere Räume über die Suche. Regel verletzt: Die App sagt, was nicht passt.](ablauf-buchen.svg)

Die App prüft die Regeln schon beim Eingeben, der Server prüft sie beim Buchen noch einmal. Wer nicht
im MCI-Netz des Gebäudes ist, bucht mindestens 60 Minuten im Voraus; im Netz reicht die Gehzeit zum
Raum (Entscheidung zum Standort). Doppelt buchen ist auch dann ausgeschlossen, wenn zwei Personen im
selben Moment buchen: Das verhindert die Datenbank selbst (ADR-003). Ist der Raum belegt, schlägt der
Buchungsdialog freie Zeiten gleicher Dauer am selben Tag vor und führt für andere oder größere Räume
zur Raumsuche mit derselben Zeit; Vorschläge vom Server dafür sind geplant (INT-25). Studierende
sehen und buchen nur Räume, die für sie buchbar sind. Quelle: [ablauf-buchen.mmd](ablauf-buchen.mmd),
Folie: [PNG](ablauf-buchen.png).

### Drei Zugangsarten im Vergleich

![Drei Zugangsarten im Vergleich. Digital: PIN nur für dich, gilt nur in deiner Buchung; Check-in in der App, an der Tür in Arbeit; Tür, Licht, Lüftung schaltet das System. Schlüsselbox: Code der Box, gilt bis der Admin sie umstellt; Check-in in der App; Schlüssel holen und zurücklegen, keine Geräte. Offen: kein Code, Check-in in der App, keine Geräte. Für alle gleich: buchen, ab Beginn 5 Minuten zum Einchecken, ohne Check-in wird der Raum frei.](zugangsarten.svg)

Der Ablauf ist für alle Räume gleich, nur Zutritt, Check-in und Geräte unterscheiden sich. Die drei
Bilder danach zeigen je Zugangsart den ganzen Weg in drei Spalten: buchen, ab Beginn (5 Minuten zum
Einchecken) und danach, mit oder ohne Check-in. Quelle: [zugangsarten.mmd](zugangsarten.mmd), Folie:
[PNG](zugangsarten.png).

### Raum mit Türsystem (Digital)

![Ablauf Digital: Du buchst, das System erzeugt einen PIN nur für dich und gibt ihn ans Türsystem; Erinnerung in Arbeit. Ab Beginn reserviert, 5 Minuten zum Einchecken mit Countdown. Check-in in der App, mit dem PIN an der Tür in Arbeit: belegt, Tür, Licht und Lüftung an; nach Ende oder Auschecken frei, PIN ungültig, Lüftung noch 10 Minuten. Ohne Check-in nach 5 Minuten frei, PIN ungültig.](ablauf-digital.svg)

Nach dem Buchen erzeugt das System einen 6-stelligen PIN, den nur du siehst, und gibt ihn ans
Türsystem. Ab Beginn checkst du in der App ein; mit dem PIN an der Tür einzuchecken ist in Arbeit (im
Prototyp über den Türsystem-Simulator des Admins, INT-36). Mit dem Check-in gehen Tür, Licht und
Lüftung an. Am Ende oder beim Auschecken gilt der PIN nicht mehr, die Geräte gehen aus, die Lüftung
läuft 10 Minuten nach. Checkt niemand ein, gilt der PIN ebenfalls nicht mehr; die Geräte waren nie
an. Türsystem und Geräte sind simuliert; im Demoraum schaltet das Licht über KNX, wenn der Aufbau
angeschlossen ist (INT-89). Quelle: [ablauf-digital.mmd](ablauf-digital.mmd), Folie:
[PNG](ablauf-digital.png).

### Raum mit Schlüsselbox

![Ablauf Schlüsselbox: Du buchst, die App zeigt dir den Code der Box und den Abholhinweis; der Code gilt, bis der Admin die Box umstellt, wer ihn sah, kennt ihn. Ab Beginn reserviert. Check-in in der App, belegt ohne Geräte; nach Ende oder Auschecken frei, Hinweis Schlüssel zurücklegen beim Auschecken, zum Ende in Arbeit. Ohne Check-in nach 5 Minuten frei, die App zeigt den Code nicht mehr.](ablauf-schluesselbox.svg)

Der Code der Box gehört zum Raum, nicht zur Buchung: Der Admin hinterlegt, was an der Box
eingestellt ist. Die App zeigt ihn nur der buchenden Person, solange ihre Buchung läuft oder
bevorsteht. Danach zeigt sie ihn nicht mehr, aber an der Box gilt er weiter, bis der Admin sie
umstellt. Beim Auschecken sagt die App „Leg den Schlüssel zurück in die Box“; zum regulären Ende
kommt derselbe Hinweis aufs Handy und in die Glocke, das ist in Arbeit (INT-34). Ob der Schlüssel
zurück ist, kann das System nicht prüfen. Quelle: [ablauf-schluesselbox.mmd](ablauf-schluesselbox.mmd),
Folie: [PNG](ablauf-schluesselbox.png).

### Offener Raum

![Ablauf Offen: Du buchst, kein Code nötig. Ab Beginn reserviert. Check-in in der App, belegt ohne Geräte; nach Ende oder Auschecken frei. Ohne Check-in nach 5 Minuten frei.](ablauf-offen.svg)

Die Tür ist nicht versperrt, es gibt keinen Code. Eingecheckt wird in der App; der Check-in dient
nur dazu, ungenutzte Räume nach 5 Minuten wieder freizugeben. Quelle:
[ablauf-offen.mmd](ablauf-offen.mmd), Folie: [PNG](ablauf-offen.png).

### Status einer Buchung

![Status einer Buchung: Reserviert, ab Beginn 5 Minuten zum Einchecken. Mit Check-in Eingecheckt, Raum belegt; nach 5 Minuten ohne Check-in Freigegeben, Raum frei. Von Eingecheckt am Ende oder beim Auschecken Abgeschlossen, Raum frei. Aus Reserviert und Eingecheckt führt ein gemeinsamer Pfeil Stornieren, durch dich oder einen Admin, zu Storniert, Raum frei.](status-buchung.svg)

Jede Buchung hat genau einen dieser Status; so steht er unter „Meine Buchungen“. Stornieren geht aus
„Reserviert“ und aus „Eingecheckt“; die beiden Linien treffen sich in einem Punkt, damit der Pfeil
nur eine Beschriftung hat. Freigegeben, abgeschlossen und storniert sind endgültig, der Raum ist dann
frei. Quelle: [status-buchung.mmd](status-buchung.mmd), Folie: [PNG](status-buchung.png).

## 3 Wohin gehen die Daten?

### Überblick

![Datenfluss: Oben deine App, die App für Admins und die Datenbank, jeweils mit Pfeilen in beide Richtungen zum MCI-Server. Du schickst Buchung, Check-in, Standort und bekommst deine Buchungen und deinen PIN oder Code. Der Admin schickt Räume und Boxcode und bekommt Buchungen mit Namen, ohne PIN. In der Datenbank ist das Passwort unlesbar, PIN und Code verschlüsselt. Unten Pfeile vom Server zum Türsystem (PIN, Raum, Zeit; Check-in melden in Arbeit), zu Tür, Licht, Lüftung (an, aus; Licht im Demoraum über KNX), zur Türanzeige (Status ohne Namen) und gestrichelt zum Push-Dienst von Google, Apple oder Mozilla und weiter zu deinem Handy (Erinnerung ohne PIN, verschlüsselt, in Arbeit).](datenfluss.svg)

Alles läuft über den MCI-Server; die App spricht nie direkt mit Türsystem, Geräten oder Datenbank.
Jeder Pfeil zeigt, wohin die Daten gehen. Passwörter liegen nur unlesbar (als Hash) in der
Datenbank, PIN und Boxcode verschlüsselt. Die Türanzeige am Tablet zeigt keine Namen, die Statistik
nur Summen. Erinnerungen aufs Handy gehen über den Push-Dienst des Browser-Herstellers (Google,
Mozilla, Apple); der Dienst sieht nur eine verschlüsselte Nachricht, und darin steht nie ein PIN
oder ein Code. Quelle: [datenfluss.mmd](datenfluss.mmd), Folie: [PNG](datenfluss.png).

### Der Weg des PINs

![Der Weg des Tür-PINs zwischen dir in der App, dem MCI-Server, dem Türsystem und dir an der Tür: Der PIN hat 6 zufällige Ziffern, ist auf dem Server verschlüsselt gespeichert und gilt nach dem Ende nicht mehr; Admins sehen ihn nicht, Push-Nachrichten und Protokolle enthalten ihn nie. Buchung, PIN mit Raum und Zeitraum ans Türsystem, PIN nur für dich, gestrichelt PIN ab Beginn an der Tür (in Arbeit) und Check-in (in Arbeit), am Ende PIN löschen.](pin-weg.svg)

Von den Menschen sehen den Tür-PIN nur die buchende Person: in der Bestätigung gleich nach dem
Buchen und unter „Meine Buchungen“. Dazu kennt ihn das Türsystem. Gespeichert ist er verschlüsselt
auf dem Server, der ihn für die Anzeige entschlüsselt. Admins sehen ihn nicht, auch nicht unter
„Alle Buchungen“; Push-Nachrichten und Protokolle enthalten ihn nie. Er öffnet die Tür erst ab
Beginn. Nach Ende, Auschecken, Storno oder Freigabe gilt er nicht mehr, der Server lässt ihn am
Türsystem löschen und zeigt ihn nicht mehr an. In der Datenbank bleibt er verschlüsselt stehen,
markiert als ungültig; wann er dort gelöscht wird, ist offen (Anonymisierung nach 12 Monaten, INT-48;
offene Frage in CLAUDE.md). Quelle: [pin-weg.mmd](pin-weg.mmd), Folie: [PNG](pin-weg.png).

### Wer hat den Boxcode?

Den Code einer Schlüsselbox trägt der Admin ein; er sieht ihn in der Raumverwaltung. Die App zeigt
ihn jeder Person mit einer laufenden oder kommenden Buchung in dem Raum. Weil der Code zum Raum
gehört, kennen ihn alle, die den Raum seit dem letzten Umstellen der Box gebucht haben, und das System
kann ihn nicht ungültig machen. Deshalb soll der Admin die Box regelmäßig umstellen und den neuen
Code eintragen (Manual, Kapitel für Admins).

## 4 Sonderfälle

### Jemand ist schon im Raum

![Was, wenn schon jemand im Raum ist: Überzieht die vorige Buchung, endet sie zur gebuchten Zeit und ihr PIN öffnet nicht mehr. Ist jemand ohne Buchung drin, ist der Raum für das System deiner. Du checkst wie immer ein und klärst es vor Ort. Das System sieht nicht, wer im Raum ist, und schickt niemanden weg.](sonderfall-raum-besetzt.svg)

Das System kennt nur Buchungen, keine Personen im Raum (kein Sensor, Entscheidung zum Check-in).
Es schickt niemanden weg; App und Türanzeige zeigen aber, dass der Raum gebucht ist, ohne Namen.
Wichtig: Auch wenn jemand drin ist, innerhalb von 5 Minuten einchecken. Sonst wird der Raum frei, und
die andere Person könnte ihn ab der nächsten Viertelstunde buchen. Quelle:
[sonderfall-raum-besetzt.mmd](sonderfall-raum-besetzt.mmd), Folie: [PNG](sonderfall-raum-besetzt.png).

### Kein Check-in

![Was, wenn niemand eincheckt, am Beispiel einer Buchung ab 10:00: 09:55 Erinnerung (in Arbeit), 10:00 reserviert mit Countdown, 10:03 Erinnerung (in Arbeit). Um 10:05 frei, der PIN öffnet nicht mehr, Hinweis in der offenen App. Einchecken geht nicht mehr, neu buchen ab der nächsten Viertelstunde, ohne MCI-Netz in 60 Minuten. Zählt als No-Show; bei Serien nach 2 verpassten Check-ins Rest storniert (geplant).](sonderfall-kein-checkin.svg)

Ab 10:05 gilt der Raum als frei, in der App und an der Türanzeige, und der PIN öffnet die Tür nicht
mehr. In der Regel innerhalb von etwa 30 Sekunden gibt das System die Buchung dann auch fest frei:
Der PIN wird am Türsystem gelöscht, und es entsteht der Hinweis „Buchung freigegeben“. Zu sehen ist
er heute, wenn „Räume“ oder „Meine Buchungen“ gerade offen sind; aufs Handy und in die Glocke kommt
er erst mit INT-34. Einchecken geht danach nicht mehr („Check-in-Frist abgelaufen“). Neu buchen
kannst du wie jede Buchung: Beginn zur nächsten vollen Viertelstunde, im MCI-Netz des Gebäudes nach
der Gehzeit, sonst frühestens in 60 Minuten. Quelle: [sonderfall-kein-checkin.mmd](sonderfall-kein-checkin.mmd),
Folie: [PNG](sonderfall-kein-checkin.png).

### Ein Admin storniert

![Was, wenn ein Admin eine Buchung storniert: Storniert, auch wenn schon eingecheckt, mit Rückfrage. Sofort danach gilt der PIN nicht mehr, das Türsystem löscht ihn; war die Person eingecheckt und hat der Raum ein Türsystem, gehen Tür und Licht aus, die Lüftung läuft 10 Minuten nach; der Raum ist frei. Die Person sieht Storniert unter Meine Buchungen; der Hinweis Buchung storniert ist in Arbeit.](sonderfall-admin-storniert.svg)

Admins dürfen jede Buchung stornieren, auch eine, in der schon jemand eingecheckt ist. PIN und Raum
werden sofort frei. Geschaltet wird nur, wenn die Person schon eingecheckt war und der Raum ein
Türsystem hat; bei einer Buchung, die nur reserviert ist, waren die Geräte nie an. Dazu entsteht der
Hinweis „Buchung storniert“; aufs Handy und in die Glocke kommt er erst mit INT-34. Storniert die
Person selbst, bekommt sie keinen. Quelle: [sonderfall-admin-storniert.mmd](sonderfall-admin-storniert.mmd),
Folie: [PNG](sonderfall-admin-storniert.png).

### Ein Raum ist nicht mehr für Studierende buchbar

![Was, wenn ein Raum nicht mehr für Studierende buchbar ist: Bestehende Buchungen von Studierenden gelten weiter, Zutritt, Einchecken, Stornieren wie vorher. Neu buchen geht für Studierende nicht mehr, der Raum ist in Liste und Belegung für sie ausgeblendet. Offene Frage: Die Raumseite sagt Diesen Raum gibt es nicht, auch bei laufender Buchung.](sonderfall-student-flag.svg)

Nimmt der Admin bei einem Raum den Haken „Für Studierende buchbar“ weg, bleiben die Buchungen von
Studierenden gültig (Entscheidung in CLAUDE.md). Neu buchen können sie ihn nicht mehr, und er ist für
sie ausgeblendet. Heute gilt das auch für die Raumseite ihrer eigenen laufenden Buchung; ob das so
bleiben soll, ist eine offene Frage an das Team. Quelle:
[sonderfall-student-flag.mmd](sonderfall-student-flag.mmd), Folie: [PNG](sonderfall-student-flag.png).

### Die Zugangsart eines gebuchten Raums ändert sich

![Was, wenn ein Admin die Zugangsart ändert: Für jede laufende oder kommende Buchung gilt weg von Digital der PIN nicht mehr und das Türsystem löscht ihn; hin zu Digital gibt es einen neuen PIN fürs Türsystem. Die Personen bekommen den Hinweis Neuer Zutritt ohne Code (in Arbeit); den neuen Code gibt es nur unter Meine Buchungen.](sonderfall-zugangsart.svg)

Der Admin darf die Zugangsart auch mit Buchungen ändern; das System zieht die PINs sofort nach. Wer
betroffen ist, bekommt den Hinweis „Neuer Zutritt“ ohne Code, weil Push-Nachrichten über fremde
Dienste laufen; aufs Handy und in die Glocke kommt er erst mit INT-34. Quelle:
[sonderfall-zugangsart.mmd](sonderfall-zugangsart.mmd), Folie: [PNG](sonderfall-zugangsart.png).

## 5 Entscheidungen

Warum das System so ist, in einfacher Sprache mit Grund und Folge: [entscheidungen.md](entscheidungen.md).
Die ausführliche Fassung mit Alternativen steht in den [ADRs](../adr/README.md).

## Für Folien und Bericht

Vorschlag; die Präsentation (INT-51) und der Bericht (INT-52) gibt es noch nicht.

**Folien:** Jedes PNG ist eine ganze Folie mit Titel. Auf eine leere 16:9-Folie (Layout „Leer“, ohne
eigene Titelzeile) setzen und auf die ganze Fläche ziehen; dann ist die kleinste Schrift 18 pt. Unter
einer zusätzlichen Titelzeile oder zu zweit auf einer Folie wird die Schrift zu klein; deshalb je Bild
eine Folie. Ein Logo passt in die Ecke oben rechts, dort ist das Bild leer.

| Folie (Abschlusspräsentation, INT-51)                          | Bild                                                                                                                                                       |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| So liest man die Bilder (vor dem ersten Diagramm, kurz)        | `legende.png`                                                                                                                                              |
| Wer nutzt das System?                                          | `use-cases-mitarbeitende.png`, als Rückfrage-Folien `use-cases-studierende.png` und `use-cases-admin.png`                                                  |
| Was beim Buchen passiert                                       | `ablauf-buchen.png`                                                                                                                                        |
| Drei Zugangsarten (statt zwei Abläufe auf einer Folie)         | `zugangsarten.png`                                                                                                                                         |
| Eine Buchung von A bis Z (zur Live-Demo im Raum mit Türsystem) | `ablauf-digital.png`                                                                                                                                       |
| Ohne Türsystem (Rückfrage-Folien, je eine)                     | `ablauf-schluesselbox.png`, `ablauf-offen.png`                                                                                                             |
| Was „Reserviert“, „Eingecheckt“, „Freigegeben“ heißt           | `status-buchung.png`                                                                                                                                       |
| Wohin gehen die Daten?                                         | `datenfluss.png`                                                                                                                                           |
| Wer hat den PIN?                                               | `pin-weg.png`                                                                                                                                              |
| Was, wenn …? (je Frage eine Folie, gut als Reserve für Fragen) | `sonderfall-raum-besetzt.png`, `sonderfall-kein-checkin.png`, `sonderfall-admin-storniert.png`, `sonderfall-student-flag.png`, `sonderfall-zugangsart.png` |
| Warum so?                                                      | Text aus [entscheidungen.md](entscheidungen.md), höchstens fünf Zeilen je Folie                                                                            |

**Bericht:** die SVG nehmen (scharf in jeder Größe). In PowerPoint eingefügt sehen sie aus wie im
Browser (geprüft am 07.11. mit `status-buchung`, `pin-weg`, `datenfluss`, `ablauf-digital`,
`sonderfall-zugangsart` und `use-cases-mitarbeitende`, nach der letzten Änderung `status-buchung`,
`pin-weg`, `datenfluss` und `legende` noch einmal); Word ist nicht geprüft. Kann ein Werkzeug kein SVG, das PNG nehmen. Der Titel steht im Bild; die
Bildunterschrift im Bericht kann ihn daher kurz halten.

| Kapitel (technischer Bericht, INT-52)          | Bild                                                                                                                                |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Anforderungen und Rollen                       | `legende.svg`, `use-cases-mitarbeitende.svg`, `use-cases-studierende.svg`, `use-cases-admin.svg`                                    |
| Fachlicher Ablauf (Kontrollfluss)              | `ablauf-buchen.svg`, `zugangsarten.svg`, `ablauf-digital.svg`, `ablauf-schluesselbox.svg`, `ablauf-offen.svg`, `status-buchung.svg` |
| Datenschutz und Sicherheit (Informationsfluss) | `datenfluss.svg`, `pin-weg.svg`                                                                                                     |
| Betrieb und Grenzfälle                         | alle `sonderfall-*.svg`                                                                                                             |
| Entscheidungen                                 | [entscheidungen.md](entscheidungen.md) als Übersicht, Einzelheiten in den ADRs                                                      |

**Manual (INT-53):** Im Kapitel „Für alle“ steht `status-buchung.png` (Abschnitt „So läuft eine
Buchung ab“). Ins Manual kommen nur Diagramme mit mindestens 42 px Schrift, das sind im PDF bei 130 mm
Breite rund 8 pt (`diagrams.test.mjs` prüft das). Die Sonderfälle haben 39,6 px; deshalb steht der
Wechsel der Zugangsart im Kapitel für Admins nur als Text. Das PDF des Manuals hat höchstens 20 Seiten;
mehr Bilder kosten Platz für die Bilder nach dem Feature-Freeze (`docs/manual/README.md`).

## Was erst mit offenen Pull Requests kommt

Stand 07.11.2026. Ist ein Pull Request gemergt, die Markierung „(in Arbeit)“ in der Quelle
entfernen, die Klasse `arbeit` durch die normale ersetzen bzw. den gestrichelten Pfeil durchziehen
(`-.->` wird `-->`, im Sequenzdiagramm `-->>` wird `->>`) und die Bilder neu erzeugen. Was nach dem
Merge von INT-36 genau zu ändern ist, steht in `TASKS.md` bei INT-91 („Achtung (Merge)“).

| Im Bild „(in Arbeit)“ oder „(geplant)“                                                                                                                                                                                   | Story und Branch                                                                                    | Was heute auf `main` gilt                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Erinnerung 5 Min vor Beginn und 2 Min vor Ablauf der Frist; Hinweise „Buchung freigegeben“, „Buchung beendet“ bzw. „Schlüssel zurücklegen“ (zum Ende), „Buchung storniert“, „Neuer Zutritt“ aufs Handy und in die Glocke | INT-34, `aj8725/int-34-frontend-push-berechtigung-service-worker-benachrichtigungen`                | Das Backend erzeugt alle diese Nachrichten (INT-33), die App kann sie aber noch nicht anzeigen (kein Abruf von `/notifications`). Sichtbar sind der Countdown zum Check-in, der Hinweis „Buchung freigegeben“, solange „Räume“ oder „Meine Buchungen“ offen sind, nach dem Auschecken „Leg den Schlüssel zurück in die Box“ (Schlüsselbox) und der Status unter „Meine Buchungen“. |
| PIN an der Tür eingeben (Check-in über das Türsystem); Türsystem-Simulator bedienen; Hinweis „PIN … an Tür-System übergeben (Simulation)“ nach dem Buchen                                                                | INT-36, `aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up`                | Die Prüfung des PINs gibt es nur als Methode im Backend (`SimulatedDoorSystem.enterPin`), ohne Endpunkt und ohne Seite; an der Tür einchecken geht auf `main` nicht. Mit INT-36 tippt den PIN ein Admin im Simulator (`/verwaltung/tuersystem`).                                                                                                                                   |
| Lüftung schalten; Ereignislog der Geräte lesen                                                                                                                                                                           | INT-38, `aj8725/int-38-frontend-geratepanel-turlichtluftung-mit-luftungsschalter` (baut auf INT-36) | Geräte schalten automatisch (INT-37), das Übersteuern gibt es nur in der API.                                                                                                                                                                                                                                                                                                      |
| Statistik ansehen (Ansicht)                                                                                                                                                                                              | INT-40, `aj8725/int-40-frontend-statistik-dashboard-mit-recharts-und-tabellen`                      | Kennzahlen und Tabelle zum Herunterladen (CSV) gibt es in der API (INT-39), die Seite „Statistik“ ist ein Platzhalter.                                                                                                                                                                                                                                                             |
| Standort angeben (Simulation)                                                                                                                                                                                            | INT-29, `aj8725/int-29-netzwerk-regel-als-pop-up-simulation-standortwahl-und`                       | Gilt schon, als Feld „MCI-Netz (Simulation)“ im Buchungsdialog; mit INT-29 als Dialog „Standort“ nach dem Anmelden. Im Bild deshalb nicht markiert.                                                                                                                                                                                                                                |
| Andere oder größere Räume als Vorschlag vom Server                                                                                                                                                                       | INT-25 (kein Branch)                                                                                | Der Dialog rechnet freie Zeiten am selben Tag selbst und führt für andere Räume zur Raumsuche. Im Bild nicht markiert, weil beides heute geht.                                                                                                                                                                                                                                     |
| Serie buchen; nach 2 verpassten Check-ins Rest storniert (geplant)                                                                                                                                                       | INT-93, INT-94 (kein Branch)                                                                        | Entschieden am 25.10.2026, noch nicht umgesetzt.                                                                                                                                                                                                                                                                                                                                   |
| Nutzerkonten verwalten (geplant)                                                                                                                                                                                         | INT-14                                                                                              | Noch nicht umgesetzt.                                                                                                                                                                                                                                                                                                                                                              |

## Bilder neu erzeugen

Mermaid ist bewusst keine Abhängigkeit des Projekts. Einmal außerhalb des Repos installieren, dann
mit dem Skript rendern. Playwright, Chrome und die Schrift kommen wie bei den E2E-Tests aus
`frontend/node_modules`, also vorher einmal `npm ci`:

```bash
npm install --prefix <ordner-außerhalb> mermaid@11.17.2
cd frontend
npm ci                                                                            # einmal
node scripts/render-diagrams.mjs --mermaid <ordner-außerhalb>/node_modules/mermaid/dist/mermaid.min.js
node scripts/render-diagrams.mjs --mermaid <…>/mermaid.min.js ablauf-digital.mmd   # nur eine Familie
npm test                                                                          # prüft die Bilder
```

- **Die Quelle ändern, nie das Bild.** SVG (`data-quelle`) und PNG (Textblock `quelle`) tragen den
  Fingerabdruck ihrer Quelle; `frontend/scripts/diagrams.test.mjs` (läuft mit `npm test`) meldet
  jedes Bild, das nicht mehr zur Quelle passt, jede Farbe außerhalb der hellen Palette, fehlende
  Titel und Beschreibungen, ein Diagramm ohne Platz in „Für Folien und Bericht“, einen Pfeil mit
  „(in Arbeit)“ oder „(geplant)“, der nicht gestrichelt ist, und kaputte Links.
- Das Skript misst jedes Bild und bricht mit Fehler ab, wenn eine Beschriftung kleiner als 36 px
  würde, eine Linie durch eine Beschriftung oder unter ihrem weißen Kasten läuft (sie sähe dort
  unterbrochen aus), zwei Beschriftungen übereinander liegen, ein Pfeil
  im Sequenzdiagramm an eine Notiz stößt oder Text aus einer Form mit runden Enden ragt. Die Zahl
  dieser Fehler steht im SVG (`data-probleme`), der Test verlangt 0. Dann Text kürzen, umstellen
  oder das Diagramm teilen. Gleiche Quelle gibt byteweise gleiche Bilder; SVG sind in Git mit LF
  gespeichert (`.gitattributes`), damit ein neuer Lauf unter Windows nichts in `git status` ändert.
- Mit einem Dateinamen rechnet das Skript die ganze Familie neu (`ablauf-*`, `sonderfall-*`,
  `use-cases-*`), weil sie dieselbe Schriftgröße bekommen.
- Jede Quelle beginnt mit `accTitle` (Titel, steht auch sichtbar oben im Bild) und `accDescr` (der
  Inhalt in Sätzen); daraus werden Titel und Beschreibung im SVG für Screenreader. Das SVG ist für
  sie ein Bild (`role="img"`); das Wort, mit dem Mermaid seinen Diagrammtyp benennt
  (`aria-roledescription`, etwa „flowchart-v2“), nimmt das Skript heraus.
- Farben nur über die `classDef` am Ende jeder Quelle, Werte aus `docs/design/tokens.md`. Zeilen
  bricht die Quelle selbst um (`<br/>`); das Skript schaltet den automatischen Umbruch von Mermaid
  ab (der bricht Beschriftungen an Pfeilen sonst nach rund 200 px um, mitten im Wort).
- Für PowerPoint und Word schreibt das Skript die weißen Hintergründe der Beschriftungen, die
  Linienstärken und das Muster gestrichelter Pfeile als Attribute ins SVG; Office liest das CSS
  dafür nicht.
- Gitea zeigt `.mmd`-Dateien als Text. Zum Ausprobieren eine Quelle in einen Mermaid-Editor
  kopieren; die Formen `person`, `text` und `f-circ` brauchen Mermaid 11.
