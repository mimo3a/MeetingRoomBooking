# Türanzeige am Tablet

Ein beliebiges Tablet an der Tür eines Raums zeigt, ob der Raum gerade frei ist. Es braucht dafür
keine Anmeldung, keine eigene App und keine Hardware des MCI, nur einen Browser und WLAN. Dieser
Abschnitt gehört zum [Benutzer-Manual](README.md), Kapitel [Für Admins](admin.md).

## Was die Anzeige zeigt

- Oben Gebäude und Stockwerk, darunter groß die Raumnummer mit dem Namen des Raums und rechts die
  Uhrzeit.
- Den Status als Ampel über die ganze Breite, immer mit Zeichen und Wort:
  - **Frei** (grün, Ring): „bis 13:00“, also bis zur nächsten Buchung oder bis zum Schluss.
  - **Reserviert** (gelb, halber Kreis): Die Buchung hat begonnen, aber noch niemand hat
    eingecheckt. Darunter steht, bis wann: „Check-in bis 10:05, sonst wird der Raum frei.“
  - **Belegt** (rot, voller Kreis): „bis 11:30“. Schließt direkt eine weitere Buchung an (11:30 bis
    12:00), steht das Ende der ganzen Kette da („bis 12:00“), weil der Raum erst dann frei wird; das gilt
    ebenso bei „Reserviert“.
  - **Geschlossen** (dunkel, Schloss): außerhalb der Öffnungszeit, mit „öffnet morgen um 07:00“.
- Darunter „Heute“: die nächste Buchung („Nächste Buchung 13:00 bis 14:00“, an einem anderen Tag
  mit „morgen“ oder dem Wochentag) und der Tag als Leiste von der Öffnung bis zum Schluss. Belegt
  ist rot, reserviert gelb gestreift, Vergangenes grau, die blaue Linie ist „jetzt“.
- Die Anzeige hat keine Schaltflächen. Gebucht und eingecheckt wird in der App am eigenen Gerät.

Die Anzeige fragt alle 15 Sekunden beim Server nach, dazu sofort, wenn das Tablet aufwacht oder das
WLAN zurück ist; eine Abfrage, die nach 10 Sekunden keine Antwort hat, gibt sie auf. Klappt eine
Abfrage nicht, bleibt der letzte Stand stehen und darunter erscheint „Stand 10:42, keine
Verbindung“. Nach etwa fünf Minuten ohne Verbindung, oder sobald die angezeigte Zeit vorbei ist
(„Frei bis 13:00“ um 13:00), zeigt die Anzeige keinen Status mehr, sondern grau „Unbekannt seit
10:42“: Eine Tür, die stundenlang „Frei“ sagt, obwohl längst jemand eingecheckt hat, wäre schlimmer
als keine Auskunft. Gibt es den Raum nicht (falsche Nummer, Raum deaktiviert), steht „Diesen Raum
gibt es nicht“ auf dem ganzen Bildschirm; ohne Server beim ersten Laden „Keine Verbindung zum
Server“. Alle diese Meldungen verschwinden von selbst, sobald es wieder klappt.

## Datenschutz

Die Anzeige ist öffentlich: Jede Person, die die Adresse kennt, kann sie öffnen. Sie zeigt deshalb
nur Raum, Status und Zeiten. Nicht enthalten sind Namen, E-Mail-Adressen oder andere Angaben dazu,
wer gebucht hat, keine Buchungsnummern, kein PIN und kein Code der Schlüsselbox. Der Server liefert
diese Daten für die Anzeige gar nicht aus (eigener Endpunkt `GET /api/v1/display/rooms/{id}`), sie
sind also auch im Browser nicht versteckt vorhanden.

## Adresse

```
https://<Adresse der App>/display/<Nummer des Raums>
```

Die Nummer des Raums steht in der Adresse seiner Raumseite: `/raeume/12` gehört zu `/display/12`.
Als Admin gibt es unten auf der Raumseite den Link „Türanzeige öffnen (neuer Tab)“. Die Adresse
bleibt gleich, solange es den Raum gibt; ein Umbenennen ändert sie nicht.

## Tablet einrichten

Jedes Tablet mit einem aktuellen Browser reicht (Chrome, Safari, Firefox, Edge). Empfohlen: quer
oder hoch fest an der Wand neben der Tür, auf Augenhöhe, mit Netzteil.

1. Tablet ins WLAN bringen (siehe „Netz“) und die Adresse der Türanzeige im Browser öffnen.
2. Die Seite **nicht als App installieren** („Zum Startbildschirm hinzufügen“): Die installierte
   App startet bei der Raumliste mit Anmeldung, nicht bei der Türanzeige.
3. Das Tablet auf diese eine Seite festlegen (Kiosk-Modus):
   - **Android:** in den Einstellungen unter Sicherheit die Bildschirmfixierung („App
     anheften“) einschalten, den Browser mit der Türanzeige öffnen und in der Übersicht der Apps
     anheften. Lösen geht nur mit der Geräte-PIN. Wer die Adresszeile ausblenden und das Tablet
     nach einem Neustart von selbst auf die Seite bringen will, nimmt eine Kiosk-Browser-App
     (z. B. Fully Kiosk Browser) und trägt dort die Adresse als Startseite ein.
   - **iPad:** in den Einstellungen unter Bedienungshilfen den „Geführten Zugriff“ einschalten
     und einen Code festlegen. Dann Safari mit der Türanzeige öffnen und die Seitentaste (bzw. die
     Home-Taste) dreimal drücken, „Starten“. Beenden ebenfalls mit dreimal Drücken und dem Code.
4. Bildschirm wach halten: Die Anzeige bittet den Browser selbst darum (Screen Wake Lock), das
   klappt aber nur über HTTPS und nicht auf jedem Gerät. Deshalb zusätzlich am Gerät einstellen:
   - **Android:** Bildschirm-Timeout auf den längsten Wert; in den Entwickleroptionen „Aktiv
     lassen“ (Bildschirm bleibt beim Laden an). Kiosk-Browser-Apps haben dafür meist eine eigene
     Einstellung.
   - **iPad:** Einstellungen, Anzeige & Helligkeit, Automatische Sperre: „Nie“. Im Geführten
     Zugriff unter den Optionen dieselbe Einstellung prüfen.
5. Helligkeit fest einstellen (nicht automatisch), damit die Ampel auch im hellen Gang gut zu
   sehen ist, und Benachrichtigungen ausschalten („Nicht stören“), damit nichts über der Anzeige
   erscheint.
6. Gegen Einbrennen: Die Anzeige verschiebt ihren Inhalt jede Minute um 2 Pixel und ist außerhalb
   der Öffnungszeit dunkel. Bei einem Tablet mit OLED-Bildschirm zusätzlich den Bildschirm nachts
   ausschalten (Zeitplan im Kiosk-Browser bzw. in den Einstellungen des Geräts).
7. Zum Schluss aus etwa drei Metern prüfen: Raumnummer, Status und Uhrzeit lesbar, der Status
   stimmt mit der App überein.

## Netz

- Das Tablet braucht nur Zugang zur Adresse der App (HTTPS, Port 443). Ein Gäste- oder
  Geräte-WLAN reicht; eduroam braucht ein persönliches Konto und passt deshalb schlecht zu einem
  fest montierten Gerät.
- Die Anzeige überträgt alle 15 Sekunden eine kleine Antwort (wenige Kilobyte), auch über ein
  schwaches WLAN.
- Fällt das Netz aus, bleibt der letzte Stand mit dem Hinweis „keine Verbindung“ stehen, nach
  etwa fünf Minuten steht „Unbekannt“ da (siehe oben). Nach einem Neustart des Tablets öffnet ein
  Kiosk-Browser die Seite von selbst, wenn er so eingestellt ist; im Geführten Zugriff bzw. mit
  Bildschirmfixierung muss jemand die Seite neu öffnen.

## Bekannte Grenzen

- Der Status kommt vom Server und ist bis zu 15 Sekunden alt. Wer vor der Tür eincheckt, sieht
  die Änderung also nicht sofort.
- Die Zeiten zeigt die Seite immer in Wiener Zeit, auch wenn das Tablet auf eine andere Zeitzone
  eingestellt ist. Die Uhrzeit des Tablets muss aber stimmen: Es soll sie automatisch beziehen.
- An echten Tablets ist die Einrichtung noch nicht ausprobiert (Stand 15.10.2026); geprüft ist die
  Anzeige im Browser bei Tablet- und Handygrößen.
