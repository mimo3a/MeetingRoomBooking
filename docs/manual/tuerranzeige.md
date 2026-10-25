# Türanzeige am Tablet

Ein Tablet an der Tür zeigt, ob der Raum gerade frei ist. Dafür braucht es keine Anmeldung, keine
eigene App und keine Technik vom MCI. Es reichen ein Browser und WLAN.

<!-- pdf:aus -->
Dieses Kapitel gehört zum [Benutzer-Manual](README.md), Teil [Für Admins](admin.md).
<!-- pdf:an -->

## Was die Anzeige zeigt

- Oben stehen Gebäude und Stockwerk. Darunter steht groß die Raumnummer mit dem Namen. Rechts
  steht die Uhrzeit.
- Der Status steht als Ampel über die ganze Breite. Er hat immer ein Zeichen und ein Wort:
  - **Frei** (grün, Ring): „bis 13:00“. Das ist die nächste Buchung oder der Schluss.
  - **Reserviert** (gelb, halber Kreis): Die Buchung hat begonnen. Niemand hat eingecheckt.
    Darunter steht: „Check-in bis 10:05, sonst wird der Raum frei.“
  - **Belegt** (rot, voller Kreis): „bis 11:30“. Folgt direkt eine Buchung bis 12:00, steht
    „bis 12:00“. Erst dann ist der Raum frei. Das gilt auch bei **Reserviert**.
  - **Geschlossen** (dunkel, Schloss): Der Raum hat zu. Dazu steht etwa „öffnet morgen um
    07:00“.
- Darunter steht **Heute**. Dort siehst du die nächste Buchung, etwa „Nächste Buchung 13:00 bis
  14:00“. Ist sie an einem anderen Tag, steht „morgen“ oder der Wochentag dabei.
- Eine Leiste zeigt den Tag von der Öffnung bis zum Schluss. Belegt ist rot, reserviert gelb
  gestreift, Vergangenes grau. Die blaue Linie ist jetzt.
- Die Anzeige hat keine Schaltflächen. Buchen und einchecken geht nur in der App am eigenen Gerät.

Die Anzeige fragt alle 15 Sekunden beim Server nach. Sie fragt auch sofort, wenn das Tablet
aufwacht oder das WLAN zurück ist. Kommt nach 10 Sekunden keine Antwort, gibt sie die Frage auf.

Klappt eine Frage nicht, bleibt der letzte Stand stehen. Darunter steht dann „Stand 10:42, keine
Verbindung“. Nach etwa fünf Minuten zeigt die Anzeige keinen Status mehr. Dann steht grau
„Unbekannt seit 10:42“. Das passiert auch, sobald die angezeigte Zeit vorbei ist. Ein Beispiel:
„Frei bis 13:00“ um 13:00. Der Grund: Eine Tür, die stundenlang falsch „Frei“ sagt, ist schlimmer
als keine Auskunft.

Weitere Meldungen auf dem ganzen Bildschirm:

- „Diesen Raum gibt es nicht“: Die Nummer ist falsch oder der Raum ist deaktiviert.
- „Keine Verbindung zum Server“: Der Server antwortet schon beim ersten Laden nicht.

Alle Meldungen verschwinden von selbst, sobald es wieder klappt.

## Datenschutz

Die Anzeige ist öffentlich. Jede Person, die die Adresse kennt, kann sie öffnen. Sie zeigt deshalb
nur Raum, Status und Zeiten. Sie zeigt nicht, wer gebucht hat. Es gibt dort keine Namen, keine
E-Mail-Adressen, keine Buchungsnummern, keinen PIN und keinen Code der Schlüsselbox.

Der Server schickt diese Daten gar nicht an die Anzeige. Sie stecken also auch nicht versteckt im
Browser. Die Anzeige hat dafür eine eigene Schnittstelle: `GET /api/v1/display/rooms/{id}`.

## Adresse

```
https://<Adresse der App>/display/<Nummer des Raums>
```

Die Nummer steht in der Adresse der Raumseite: Zu `/raeume/12` gehört `/display/12`. Als Admin
findest du unten auf der Raumseite den Link **Türanzeige öffnen (neuer Tab)**. Die Adresse bleibt
gleich, solange es den Raum gibt. Auch ein neuer Name ändert sie nicht.

## Tablet einrichten

Jedes Tablet mit einem aktuellen Browser reicht: Chrome, Safari, Firefox oder Edge. Häng es fest an
die Wand neben der Tür, auf Augenhöhe und mit Netzteil. Quer oder hoch geht beides.

1. Verbinde das Tablet mit dem WLAN (siehe [Netz](#netz)). Öffne die Adresse der Türanzeige im
   Browser.
2. Installiere die Seite **nicht** als App („Zum Startbildschirm hinzufügen“). Die App startet
   sonst bei der Raumliste mit Anmeldung.
3. Leg das Tablet auf diese eine Seite fest:
   - **Android:** Schalte in den Einstellungen unter Sicherheit „App anheften“ ein. Öffne den
     Browser mit der Türanzeige. Hefte ihn in der Übersicht der Apps an. Lösen geht nur mit der
     PIN des Tablets.\
     Soll die Adresszeile weg sein? Soll die Seite nach einem Neustart von selbst kommen? Dann nimm
     eine Kiosk-App, etwa Fully Kiosk Browser. Trag dort die Adresse als Startseite ein.
   - **iPad:** Schalte in den Einstellungen unter Bedienungshilfen den „Geführten Zugriff“ ein.
     Leg einen Code fest. Öffne die Türanzeige in Safari. Drück dreimal die Seitentaste (oder die
     Home-Taste) und tippe auf „Starten“. Zum Beenden drückst du wieder dreimal und gibst den Code
     ein.
4. Halte den Bildschirm wach. Die Anzeige bittet den Browser selbst darum. Das klappt aber nur über
   HTTPS und nicht auf jedem Gerät. Stell es deshalb auch am Tablet ein:
   - **Android:** Stell die Bildschirmzeit auf den längsten Wert. In den Entwickleroptionen gibt es
     „Aktiv lassen“: Der Bildschirm bleibt beim Laden an. Kiosk-Apps haben dafür meist eine eigene
     Einstellung.
   - **iPad:** Einstellungen, Anzeige & Helligkeit, Automatische Sperre: „Nie“. Prüf dieselbe
     Einstellung auch in den Optionen vom Geführten Zugriff.
5. Stell die Helligkeit fest ein, nicht automatisch. So sieht man die Ampel auch im hellen Gang.
   Schalte Mitteilungen aus („Nicht stören“). Dann liegt nichts über der Anzeige.
6. Schutz vor eingebrannten Bildern: Die Anzeige verschiebt ihren Inhalt jede Minute um 2 Pixel.
   Außerhalb der Öffnungszeit ist sie dunkel. Hat das Tablet einen OLED-Bildschirm, schalte ihn
   nachts zusätzlich aus. Das geht in der Kiosk-App oder in den Einstellungen des Tablets.
7. Prüf zum Schluss aus etwa drei Metern: Raumnummer, Status und Uhrzeit sind lesbar. Der Status
   stimmt mit der App überein.

## Netz

- Das Tablet braucht nur Zugang zur Adresse der App (HTTPS, Port 443). Ein Gäste- oder
  Geräte-WLAN reicht. Für eduroam braucht man ein persönliches Konto. Das passt schlecht zu
  einem Gerät an der Wand.
- Die Anzeige holt alle 15 Sekunden wenige Kilobyte. Das geht auch über schwaches WLAN.
- Fällt das Netz aus, steht erst „keine Verbindung“ und dann „Unbekannt“ da (siehe oben).
- Nach einem Neustart des Tablets öffnet eine Kiosk-App die Seite von selbst, wenn sie so
  eingestellt ist. Mit „App anheften“ oder Geführtem Zugriff muss jemand die Seite neu öffnen.

## Bekannte Grenzen

- Der Status kommt vom Server und ist bis zu 15 Sekunden alt. Checkt jemand vor der Tür ein,
  sieht man das also nicht sofort.
- Die Zeiten sind immer Wiener Zeit, auch bei einem Tablet in einer anderen Zeitzone. Die Uhr des
  Tablets muss aber stimmen. Stell sie auf „automatisch“.
- An echten Tablets ist die Einrichtung noch nicht ausprobiert (Stand 16.10.2026). Geprüft ist die
  Anzeige im Browser in Tablet- und Handygröße.
