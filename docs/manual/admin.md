# Für Admins: Verwaltung und Auswertung

Als Admin pflegst du, welche Räume es gibt und wer sie buchen darf. Alles andere funktioniert
für dich wie im Kapitel [Für alle](nutzer.md).

Nur Admins sehen oben die Bereiche **Verwaltung** und **Statistik**. Auf jeder Raumseite steht
für dich unten zusätzlich der Link **Türanzeige öffnen (neuer Tab)**.

Rechts oben stehen wie bei allen Standort, Glocke und dein Name (siehe
[Konto und Passwort](nutzer.md#konto-und-passwort)). Weil bei dir vier Bereiche in der Leiste
stehen, zeigt der Standort bis 1280 px Fensterbreite nur die Stecknadel.

## Die Verwaltung

Tippe oben auf **Verwaltung**. Du siehst die Bereiche **Gebäude & Räume**, **Tags**, **Alle
Buchungen** und **Nutzer**.

Unter **Gebäude & Räume** stehen alle Gebäude. Tippe auf ein Gebäude, dann klappt es auf. Darin
stehen die Stockwerke von unten nach oben und in jedem Stockwerk die Räume. Rechts stehen Plätze
und Zugangsart.

Die Reihenfolge beim Einrichten ist immer: erst das Gebäude, dann das Stockwerk, dann der Raum.

![Verwaltung, Bereich Gebäude & Räume: oben rechts Gebäude anlegen, darunter das aufgeklappte Gebäude MCI I mit Erdgeschoss, 1. und 2. Obergeschoss, je Stockwerk Raum anlegen und Bearbeiten und die Räume mit Plätzen und Zugangsart.](bilder/admin-verwaltung.png)

Gut zu wissen:

- Schließt du ein Formular mit Änderungen, fragt die App „Änderungen verwerfen?“. Mit **Weiter
  bearbeiten** kommst du zurück, mit **Verwerfen** ist die Eingabe weg.
- Nach dem Speichern erscheint oben kurz ein Hinweis, zum Beispiel: Raum „I-0.20 Besprechung“
  angelegt.
- Gebäude und Räume werden nie gelöscht, nur deaktiviert. So bleiben alte Buchungen und die
  Statistik erhalten.

## Ein Gebäude anlegen

1. Tippe auf **Gebäude anlegen**.
2. Gib einen **Name** ein, zum Beispiel „MCI V“.
3. Gib bei Bedarf die **Adresse** ein.
4. Prüfe die **Öffnungszeiten** für jeden Wochentag. Ist das Gebäude an einem Tag zu, hake
   **Geschlossen** an.
5. Tippe auf **Speichern**.\
   Das Gebäude steht jetzt in der Liste.

![Fenster Gebäude anlegen: Feld Name mit MCI V, Feld Adresse, darunter die Öffnungszeiten von Montag bis Freitag je 07:00 bis 22:00 mit einem Kästchen Geschlossen, unten Abbrechen und Speichern.](bilder/admin-gebaeude-anlegen.png)

Die Öffnungszeiten gelten für alle Räume im Gebäude. Ein Raum kann eigene Zeiten haben.

## Ein Stockwerk anlegen

1. Tippe auf das Gebäude, damit es aufklappt.
2. Tippe unten im Gebäude auf **Stockwerk anlegen**.
3. Gib die **Ebene** ein: 0 ist das Erdgeschoss, 1 das 1. Obergeschoss, -1 das 1. Untergeschoss.
4. Gib bei Bedarf einen **Name** ein. Ohne Namen heißt es nach der Ebene, etwa „1. Obergeschoss“.
5. Tippe auf **Speichern**.

Ein Stockwerk kannst du nur löschen, wenn keine Räume darauf liegen, auch keine deaktivierten.
Dazu **Bearbeiten**, **Stockwerk löschen** und in der Frage **Löschen**.

## Einen Raum anlegen

1. Tippe beim richtigen Stockwerk auf **Raum anlegen**.\
   Das Fenster **Raum anlegen** öffnet sich. Das Stockwerk ist schon gewählt.
2. Gib einen **Name** ein: Raumcode und Name, zum Beispiel „I-0.12 Besprechung“.
3. Gib die **Plätze** ein. Prüfe **Türen**, **Anzeige**, **Gehzeit in Minuten** (ab dem
   Haupteingang) und **Fensterseite**.
4. Wähle die **Zugangsart** (siehe unten).
5. Hake an, was passt: **Für Studierende buchbar**, **Barrierefrei**, **Lüftung steuerbar**,
   **Beschattung**.
6. Wähle bei **Ausstattung** die Tags des Raums, zum Beispiel „Beamer“.
7. Lass bei **Öffnungszeiten** „Wie das Gebäude“ stehen, oder wähle „Eigene Zeiten für diesen
   Raum“.
8. Tippe auf **Speichern**.\
   Der Raum steht jetzt in der Verwaltung und in der Raumliste.

![Fenster Raum anlegen: Name I-0.20 Besprechung, Stockwerk MCI I Erdgeschoss, Plätze 6, Türen 1, Anzeige, Gehzeit in Minuten, Fensterseite und darunter der Anfang der Zugangsart.](bilder/admin-raum-anlegen.png)
![Weiter unten im selben Fenster, die Zugangsart: die drei Möglichkeiten Digital, Schlüsselbox und Offen mit je einem Satz Erklärung, Schlüsselbox ist gewählt, darunter die Felder Boxcode und Abholhinweis.](bilder/admin-zugangsart.png)

**Für Studierende buchbar** entscheidet, ob Studierende den Raum sehen. Nimmst du den Haken später
weg, bleiben ihre Buchungen gültig. Neue sind nicht mehr möglich.

Einen Raum änderst du, indem du in der Verwaltung auf ihn tippst. Unten im Fenster steht
**Raum deaktivieren**. Danach sieht und bucht ihn niemand mehr. Das geht nur, wenn er keine
laufenden oder künftigen Buchungen hat. Mit **Wieder aktivieren** ist er zurück. Für Gebäude gilt
dasselbe mit **Gebäude deaktivieren**.

## Die Zugangsart wählen

Die Zugangsart sagt, wie man in den Raum kommt und wie man eincheckt. Die Buchung selbst ist für
alle drei gleich.

| Zugangsart | Wann wählen | Was die buchende Person bekommt |
|---|---|---|
| **Digital** | Die Tür hat ein Türsystem mit PIN. | Für jede Buchung einen eigenen 6-stelligen PIN, den die App erzeugt; nach Storno, Freigabe oder Ende gilt er nicht mehr. Die PIN-Eingabe an der Tür ist der Check-in. |
| **Schlüsselbox** | Der Schlüssel hängt in einer Box mit Zahlencode. | Den Code der Box und deinen Abholhinweis. Check-in in der App. |
| **Offen** | Die Tür ist nicht versperrt. | Nichts weiter. Check-in in der App. |

Den PIN einer Buchung sieht nur die Person, die gebucht hat. Auch du als Admin siehst ihn nicht.

Bei **Schlüsselbox** erscheinen zwei Felder mehr (Bild oben, rechts):

- **Boxcode**: der Code, der gerade an der Box eingestellt ist, genau 4 Ziffern. Nur die buchende
  Person sieht ihn bei ihrer Buchung, solange die Buchung läuft. Die App stellt die Box nicht um:
  Stellst du an der Box einen neuen Code ein (am besten regelmäßig und sofort, wenn ein Code
  weitergegeben wurde), trag ihn hier neu ein. Er gilt dann gleich für alle Buchungen, auch für
  schon gebuchte.
- **Abholhinweis**: wo die Box hängt und was mit dem Schlüssel zu tun ist. Er steht auch auf der
  Raumseite.

Wechselst du von Schlüsselbox zu einer anderen Zugangsart, entfernt die App Boxcode und
Abholhinweis beim Speichern.

Du kannst die Zugangsart auch ändern, wenn der Raum schon gebucht ist. Die App stellt die
bestehenden Buchungen dann sofort um:

- **Weg von Digital:** Die PINs der Buchungen gelten nicht mehr und werden am Türsystem gelöscht.
- **Hin zu Digital:** Jede Buchung, die noch läuft oder bevorsteht, bekommt einen eigenen PIN, der
  ans Türsystem geht.

Alle mit einer laufenden oder künftigen Buchung in dem Raum bekommen eine Benachrichtigung
„Neuer Zutritt“. Den neuen Code sehen sie unter „Meine Buchungen“.

## Tags verwalten

Tags beschreiben die Ausstattung, etwa „Whiteboard“. Nach ihnen filtern alle in der Raumliste.
**Beamer**, **Whiteboard** und **Videokonferenz** sind vordefiniert. Sie lassen sich Räumen
zuweisen, aber nicht ändern.

1. Tippe in der Verwaltung auf **Tags**.
2. Gib bei **Neuer Tag** einen Namen ein, höchstens 50 Zeichen, zum Beispiel „Flipchart“.
3. Tippe auf **Anlegen**.\
   Der Tag steht jetzt unter **Alle Tags**. Darunter steht, in wie vielen Räumen er vorkommt.
4. Weise ihn im Formular eines Raums unter **Ausstattung** zu.

Eigene Tags kannst du **Umbenennen** oder **Löschen**. Vor dem Löschen zeigt die App, welche Räume
den Tag verlieren. Mit **Behalten** brichst du ab.

![Seite Tags: oben das Feld Neuer Tag mit der Schaltfläche Anlegen, darunter Alle Tags mit Beamer, Videokonferenz und Whiteboard, jeweils mit der Zahl der Räume und dem Vermerk Vordefiniert, nicht änderbar.](bilder/admin-tags.png)

## Die Statistik lesen

Die Statistik zeigt, wie die Räume genutzt werden. Sie zählt nur Summen, keine Namen von Personen.

1. Tippe oben auf **Statistik**.\
   Du siehst das laufende Semester bis heute, für alle Gebäude.
2. Wähle bei **Zeitraum** eine Schnellwahl: **Diese Woche**, **Dieser Monat** oder **Semester**.
   Jede Wahl reicht bis heute. Für andere Tage ändere **Von** und **Bis**, höchstens 366 Tage.
3. Wähle bei **Zeiteinheit**, wie die Buchungen zusammengefasst werden: je **Tag**, **Woche** oder
   **Monat**.
4. Wähle bei Bedarf ein **Gebäude**.\
   Alle Zahlen darunter gelten sofort für deine Wahl.

„Semester“ heißt: Wintersemester vom 1. September bis 31. Jänner, Sommersemester vom 1. Februar bis
31. August.

So liest du die Zahlen:

- **Auslastung:** wie viel der Öffnungszeit ein Raum belegt war, also mit Check-in. In Prozent.
- **Gebucht:** wie viel der Öffnungszeit gebucht war, auch ohne Check-in.
- **Buchungen** und **Ø Dauer:** alle Buchungen im Zeitraum außer Stornos.
- **Ghost-Rate:** Anteil der Buchungen, bei denen niemand eingecheckt hat. Sie wurden deshalb
  freigegeben. Ist sie hoch, buchen Leute „auf Vorrat“.
- **Auslastung pro Raum:** ein Balken je Raum, der höchste zuerst.
- **Buchungen über die Zeit:** eine Linie mit den Buchungen je Tag, Woche oder Monat.
- **Stoßzeiten:** wie viele Räume im Schnitt gleichzeitig belegt waren, je Wochentag und Stunde. Je
  dunkler das Feld, desto mehr.
- **Top und Flop:** die fünf Räume mit der höchsten und der niedrigsten Auslastung.

Ein Strich „–“ heißt: Es gibt keinen Wert, zum Beispiel weil ein Raum keine Öffnungszeit hat.

Jedes Diagramm kannst du bei **Darstellung** auf **Tabelle** umschalten. Die Tabelle hat dieselben
Zahlen. **CSV herunterladen** speichert alle Zahlen als Datei für Excel.

## Den Türsystem-Simulator bedienen

Das MCI hat in diesem Projekt kein echtes Türsystem angebunden. Der Simulator zeigt, wie es wäre: Er
tut so, als hätte jemand an der Tür eines Raums mit **Zutritt per PIN** den PIN eingegeben. Die
Seite ist deutlich als Simulation gekennzeichnet.

1. Öffne in der Verwaltung **Türsystem-Simulator**.
2. Wähle bei **Raum** den Raum. Zur Wahl stehen nur Räume mit Zugangsart Digital.
3. Gib bei **PIN** den 6-stelligen PIN der Buchung ein und tippe auf **An Tür eingeben**.   Passt alles, steht da „Tür geöffnet, eingecheckt“ mit Name und Zeit der Buchung. Die Buchung ist
   eingecheckt, der Raum **Belegt**, Tür, Licht und Lüftung gehen an.

Sonst sagt der Simulator, warum nicht: „PIN ungültig“, „Zu früh“ (vor Beginn der Buchung) oder „Frist
abgelaufen“. Darunter stehen die letzten 20 Ereignisse des Raums, etwa „Tür
entriegelt“, „Licht an“. Alle Ereignisse aller Räume stehen unter **Ereignislog**.

## Alle Buchungen

Unter **Alle Buchungen** siehst du die Buchungen aller Personen, nach Beginn sortiert, mit Filter nach
Raum, Person und Zeitraum. Mit **Stornieren** stornierst du jede Buchung, auch eine laufende; die Person
bekommt dann einen Hinweis. PIN und Boxcode siehst auch du nicht, sie gehören nur der buchenden
Person.

## Die Türanzeige am Tablet

Ein Tablet an der Tür kann zeigen, ob der Raum frei ist. Es braucht keine Anmeldung und zeigt
keine Namen. Die Adresse ist `/display/` mit der Nummer des Raums, zum Beispiel `/display/12`. Du
öffnest sie mit **Türanzeige öffnen (neuer Tab)** unten auf der Raumseite.

![Türanzeige auf einem Tablet: oben Gebäude, Stockwerk und Raumnummer, groß der Status Frei bis 10:00 auf grünem Grund, unten die Leiste Heute mit einer Reservierung um 10 Uhr und Nächste Buchung 10:00 bis 11:00.](bilder/admin-tueranzeige.png)

Wie du ein Tablet einrichtest, steht im Kapitel [Türanzeige am Tablet](tuerranzeige.md). Dort
steht auch, wie das Tablet auf der Anzeige bleibt und nicht ausgeht.

## Nutzerkonten verwalten

Unter **Verwaltung** → **Nutzer** stehen alle Konten mit Name, E-Mail, Rolle und Status. Oben
suchst du nach Name oder E-Mail und filterst nach **Rolle** und **Status**. **Buchungen** zeigt
die Buchungen der Person ab heute.

![Liste der Konten unter Suche, Rolle und Status: je Konto Name, E-Mail und der Link Buchungen, dazu Rolle und Status, rechts Bearbeiten und Deaktivieren; beim eigenen Konto steht Dein Konto und nur Bearbeiten.](bilder/admin-nutzer.png)

**Ein Konto anlegen**

1. Tippe oben auf **Konto anlegen**.
2. Gib **Name** und **E-Mail** ein. Mit der E-Mail meldet sich die Person an. Jede E-Mail gibt es
   nur einmal.
3. Wähle die **Rolle**: **Mitarbeitende**, **Studierende** oder **Admin**.
4. Gib ein **Startpasswort** ein: mindestens 10 Zeichen, nicht die E-Mail. Oder tippe auf
   **Passwort vorschlagen**.
5. Tippe auf **Speichern**.\
   Gib der Person das Startpasswort persönlich. Sie ändert es selbst unter **Konto**.

**Rolle ändern oder ein neues Passwort setzen**

1. Tippe in der Zeile der Person auf **Bearbeiten**.
2. Wähle eine andere **Rolle**. Hat die Person ihr Passwort vergessen, gib ein **Neues Passwort**
   ein. Bleibt das Feld leer, bleibt das Passwort.
3. Tippe auf **Speichern**.\
   Mit neuer Rolle oder neuem Passwort ist die Person auf allen Geräten abgemeldet. Ob das Konto
   aktiv ist, ändert das Speichern nicht.

**Ein Konto deaktivieren**

Konten werden nie gelöscht. So behalten Buchungen und Statistik ihre Person.

1. Tippe in der Zeile der Person auf **Deaktivieren**.\
   Die Rückfrage sagt, wie viele laufende oder kommende Buchungen storniert werden.
2. Tippe auf **Deaktivieren**. Mit **Aktiv lassen** brichst du ab.\
   Die Person ist sofort abgemeldet und kann sich nicht mehr anmelden. Ihre laufenden und kommenden
   Buchungen sind storniert, die PINs gelten nicht mehr.

**Aktivieren** in der Zeile und in der Rückfrage gibt den Zugang zurück, mit dem bisherigen
Passwort. Stornierte Buchungen kommen nicht zurück.

Dein eigenes Konto kannst du nicht deaktivieren und deine Rolle nicht ändern. Das kann nur ein
anderer Admin. Testkonten der Demo stehen in der [Technischen Spezifikation](technik.md).
