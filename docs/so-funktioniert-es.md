# So funktioniert die MCI Raumbuchung – einfach erklärt

Für alle im Team, die die App vorstellen oder Fragen dazu beantworten, auch vor Leuten ohne
Technik-Hintergrund. Jeder Abschnitt hat zuerst die kurze Antwort (so kann man es sagen), dann das
Warum. Genaue Regeln stehen in `CLAUDE.md`, die Begründungen in den ADRs (`docs/adr/`), Bilder der
Abläufe in `docs/diagrams/`.

## Die Idee in einem Satz

**Man findet am Handy einen freien Raum, bucht ihn in drei Schritten, und wer nicht auftaucht, gibt
den Raum nach 5 Minuten automatisch wieder frei.**

Das Problem am MCI: Räume sind gebucht, aber leer („Geisterbuchungen“), und man weiß nicht, welcher
Raum gerade frei ist. Unsere App löst das mit drei Dingen: einer Übersicht in Echtzeit, einem
Check-in und der automatischen Freigabe.

## Wer macht was

| Rolle | Darf |
|---|---|
| **Mitarbeitende und Lehrende** | Räume suchen, buchen, auch als wöchentliche Serie, einchecken, auschecken, stornieren |
| **Studierende** | dasselbe, aber nur in Räumen, die das MCI für Studierende freigibt; keine Serien |
| **Admins (Raumverwaltung)** | Gebäude, Räume, Ausstattung und Nutzerkonten pflegen, alle Buchungen sehen und stornieren, Statistik |

## Der Weg einer Buchung – wie im Hotel

Am einfachsten erklärt man es wie ein Hotel: **reservieren, einchecken, auschecken.**

1. **Reservieren.** Lena sucht am Handy einen Raum für 6 Personen mit Beamer und tippt auf
   **Buchen**. Sie sieht sofort ihren Zugang, zum Beispiel einen PIN für die Tür.
2. **Erinnern.** 5 Minuten vor Beginn erinnert die App sie.
3. **Einchecken.** Ab Beginn hat sie 5 Minuten. Sie tippt auf **Einchecken** oder gibt den PIN an
   der Tür ein. Der Raum steht jetzt für alle auf **Belegt** (rot).
4. **Nutzen.** In digitalen Räumen gehen Licht und Lüftung von selbst an.
5. **Auschecken.** Ist sie früher fertig, tippt sie auf **Auschecken**, und der Raum ist sofort
   wieder frei. Sonst endet die Buchung zur gebuchten Zeit.

**Und wenn sie nicht kommt?** Nach 5 Minuten ohne Check-in gibt die App den Raum frei, ihr PIN gilt
nicht mehr, und sie bekommt einen Hinweis. So bleibt kein Raum leer blockiert.

Es ist **eine** App für alles: buchen, einchecken, auschecken. Es braucht keine zweite App an der
Tür.

## Die Ampel: frei, reserviert, belegt

| Farbe | Wort | Heißt |
|---|---|---|
| Grün | Frei | niemand hat den Raum gerade |
| Gelb | Reserviert | eine Buchung hat begonnen, die Person ist noch nicht eingecheckt (die 5 Minuten laufen) |
| Rot | Belegt | jemand ist eingecheckt |

Farbe ist nie das einzige Zeichen: Es stehen immer ein Symbol und das Wort dabei (für Menschen mit
Farbsehschwäche, WCAG).

**Logik dahinter:** Die App speichert die Ampelfarbe nicht, sie **rechnet sie jedes Mal aus** den
Buchungen aus („Gibt es jetzt eine Buchung? Ist jemand eingecheckt?“). Deshalb stimmt die Anzeige
auch dann, wenn ein Hintergrundprozess kurz hängt: Eine abgelaufene Reservierung gilt sofort als
frei, auch bevor die App sie offiziell freigegeben hat.

## Zutritt ohne neue Hardware

**Kurz:** Die App funktioniert in jedem Raum ab dem ersten Tag, egal ob die Tür digital ist oder
ein alter Schlüssel steckt. Pro Raum stellt die Verwaltung ein, wie man hineinkommt:

| Zugangsart | Zutritt | Check-in |
|---|---|---|
| **Digital** (Türsystem vorhanden) | Ein eigener 6-stelliger PIN pro Buchung, nur für die buchende Person, gültig nur während der Buchung | PIN an der Tür eingeben = eingecheckt; oder Knopf in der App |
| **Schlüsselbox** (Altbau, z. B. MCI IV) | Box mit Zahlencode neben der Tür; die App zeigt den Code nur der buchenden Person | Knopf in der App; Schlüssel zurücklegen |
| **Offen** | Tür ist nicht versperrt | Knopf in der App |

**Warum so?** Kosten. Eine Altbau-Tür elektronisch nachzurüsten kostet etwa 2.000–3.300 € (Tür,
Schloss, Montage, Brandschutz) plus Lizenz; bei 30 Räumen 60.000–100.000 €. Eine Schlüsselbox kostet
50–150 €. Die Software selbst braucht keine Lizenzen, nur einen Server (etwa 30 € im Monat). Das
MCI kann also klein anfangen und einzelne Räume später aufrüsten, ohne dass sich an der Buchung
etwas ändert.

**Warum bekommt nur die buchende Person den PIN?** Sie ist verantwortlich. Weitergeben an
Teilnehmende geht außerhalb der App (z. B. über Sakai). Eine Gruppenverwaltung haben wir bewusst
weggelassen, sie würde die App kompliziert machen.

**Warum zählt der Knopf in der App als Check-in, obwohl er keine Anwesenheit beweist?** Sein Zweck
ist nicht Kontrolle, sondern Räume freizugeben, die niemand braucht. QR-Codes (Aufkleber pro Raum
pflegen), NFC (nur Android) und Bewegungsmelder (wissen nicht, wer da ist) haben wir verworfen.

## Doppelbuchungen sind unmöglich

**Kurz:** Zwei Personen können denselben Raum nie zur selben Zeit bekommen, auch nicht, wenn sie in
derselben Sekunde auf **Buchen** tippen.

**Logik dahinter:** Die Prüfung passiert nicht nur in der App, sondern in der Datenbank selbst. Die
Datenbank lehnt jede Buchung ab, die sich mit einer anderen im selben Raum überschneidet, wie ein
Türsteher, an dem niemand vorbeikommt. Wer zu spät war, bekommt keine Fehlermeldung, sondern
**Vorschläge**: andere Zeit im gleichen Raum, ein ähnlicher Raum zur gleichen Zeit, oder ein
größerer Raum. Vorgeschlagen wird nur, was man auch wirklich buchen darf.

## Faire Regeln für alle

| Regel | Wert | Warum |
|---|---|---|
| Check-in-Frist | 5 Minuten ab Beginn | Vorgabe des Auftraggebers; einstellbar (üblich wären 10–15) |
| Längste Buchung | 4 Stunden | niemand blockiert einen Raum den ganzen Tag |
| Vorlauf | höchstens 30 Tage | keine Räume auf Vorrat |
| Gleichzeitig | höchstens 2 Buchungen zur selben Zeit | niemand hält mehrere Räume „zur Sicherheit“ |
| Kurzfristig | im MCI-Netz des Gebäudes: Gehzeit zum Raum; sonst 60 Minuten | niemand bucht von zu Hause einen Raum für „jetzt“ |
| Serie | wöchentlich oder alle 2 Wochen, höchstens 16 Wochen | für Lehrveranstaltungen; Wunsch von Andrea |

Alle Werte sind Einstellungen, das MCI kann sie ändern, ohne Programmcode anzufassen.

**Standort:** Ob jemand vor Ort ist, würde im echten Betrieb das MCI-Intranet erkennen (an der
Netzwerkadresse). Im Prototyp ist das **simuliert**: Man wählt beim Anmelden, wo man ist. Ohne Wahl
gilt „nicht im MCI-Netz“, die App nimmt also nie zugunsten der Person an, sie sei schon da.

## Serienbuchungen und der Schutz vor Geisterbuchungen

Lehrende können einen Raum jede Woche (oder alle 2 Wochen) buchen. Die App zeigt vorher jeden
Termin: frei oder belegt, mit Ersatzvorschlag. Gebucht werden die freien.

**Schutz:** Checkt jemand an **zwei Terminen hintereinander** nicht ein, storniert die App die
restlichen Termine der Serie. Sonst blockiert eine vergessene Serie den Raum ein ganzes Semester.

## Benachrichtigungen

Die App meldet sich 5 Minuten vor Beginn, 2 Minuten vor Ende der Check-in-Frist, bei Freigabe, wenn
die Verwaltung eine Buchung storniert oder den Zutritt ändert, und bei einer Schlüsselbox am Ende
(„Schlüssel zurücklegen“). Als Mitteilung am Handy (Web Push) und immer auch in der Glocke in der
App. Am iPhone kommen Mitteilungen nur, wenn die App auf dem Home-Bildschirm installiert ist (Vorgabe
von Apple).

**E-Mails** verschickt die App bewusst nicht: Eine Erinnerung 5 Minuten vorher erreicht man am Handy,
nicht im Postfach. Die Buchungen kann man aber in Outlook, Google oder Apple Kalender übernehmen,
einzeln oder als Abo, das sich von selbst aktualisiert. PINs stehen nie im Kalender.

## Geräte: Licht, Lüftung, Tür

In digitalen Räumen schaltet die App beim Check-in Tür, Licht und Lüftung ein und am Ende wieder aus.
Die Lüftung läuft 10 Minuten nach, und die buchende Person kann sie selbst ein- und ausschalten. Jeder
Befehl landet in einem Protokoll für die Verwaltung.

Im Prototyp ist das eine **Simulation**. In der Präsentation schaltet die App über einen kleinen
Rechner (Raspberry Pi) echtes Licht über KNX, den Standard in Gebäuden. Die Buchungslogik weiß nicht,
ob am anderen Ende eine Simulation oder ein echtes Gerät hängt. Deshalb kann das MCI später echte
Türsysteme (z. B. Salto, Nuki) anschließen, ohne die App umzubauen.

## Statistik für die Raumverwaltung

Die Verwaltung sieht für einen frei wählbaren Zeitraum: **Auslastung** pro Raum (wie viel der
Öffnungszeit wirklich belegt war), **Geisterquote** (Anteil der Buchungen ohne Check-in),
**Stoßzeiten** (Wochentag × Uhrzeit) und die 5 meist und 5 wenigst genutzten Räume, auch als
Excel-Datei. Damit kann das MCI entscheiden, wo mehr Räume oder Ausstattung nötig sind. Die
Statistik zeigt nur Zahlen, keine Namen.

## Datenschutz und Sicherheit

- Passwörter werden nur als Hash gespeichert, niemand kann sie lesen.
- PINs und Boxcodes sind verschlüsselt gespeichert; sehen kann sie nur die buchende Person, nicht
  einmal Admins.
- Ein Tür-PIN gilt nur während der eigenen Buchung, danach nicht mehr.
- Die Türanzeige am Tablet zeigt keine Namen.
- Deaktiviert die Verwaltung ein Konto, endet die Anmeldung sofort.
- Geplant, aber noch nicht umgesetzt: Buchungen nach 12 Monaten anonymisieren (INT-48).

## Läuft das auch im Großen? (Skalierbarkeit)

- Die App ist eine Web-App: kein App Store, keine Installation durch die IT. Rollout heißt: Räume
  eintragen, Link verschicken.
- Der Server merkt sich nichts zwischen zwei Anfragen. Wird es eng, startet man ihn mehrmals
  nebeneinander. Hintergrundaufgaben (Freigabe, Erinnerungen) laufen trotzdem nur einmal.
- Ein Befehl startet alles (Datenbank, Server, App).
- Die Übersicht aktualisiert sich alle 15 Sekunden von selbst.

## Was passiert, wenn …? (Sonderfälle)

| Frage | Antwort |
|---|---|
| … ich zu spät komme? | Nach 5 Minuten ist der Raum frei und mein PIN ungültig. Ist er noch frei, buche ich neu („Neu buchen“ im Hinweis). |
| … jemand schon im Raum sitzt, obwohl ich gebucht habe? | Die App zeigt: Der Raum gehört mir (meine Buchung, mein PIN). Wer drinsitzt, ohne zu buchen, sieht in der App, dass der Raum belegt ist. Klären vor Ort; die Verwaltung sieht alle Buchungen. |
| … zwei gleichzeitig buchen? | Einer bekommt den Raum, der andere sofort Vorschläge. Nie beide. |
| … die Verwaltung meine Buchung storniert? | Ich bekomme sofort einen Hinweis, mein PIN gilt nicht mehr. |
| … die Verwaltung die Zugangsart ändert? | Die App zieht die PINs nach und sagt mir Bescheid. Den neuen Zutritt sehe ich unter „Meine Buchungen“. |
| … ein Raum für Studierende gesperrt wird? | Bestehende Buchungen bleiben gültig, neue gehen nicht mehr. |
| … ich kein Netz habe? | Die App zeigt eine Offline-Seite; Buchen braucht Verbindung. |
| … der Hintergrundprozess ausfällt? | Die Ampel stimmt trotzdem (sie wird ausgerechnet, siehe oben); die Freigabe holt er beim nächsten Lauf nach. |

## Was die App (noch) nicht kann – ehrlich gesagt

- **Feiertage und Schließtage** kennt sie nicht; eine Serie läuft auch über Weihnachten.
- **Standort** ist simuliert, im Betrieb käme er aus dem MCI-Netz.
- **Anmeldung** mit eigenem Konto; MCI-Login (SSO) wäre der nächste Schritt.
- **Gruppen** gibt es nicht: Nur die buchende Person hat den Zutritt.
- **Echte Türen** sind simuliert; nur das Licht in der Demo ist echt (KNX).

## Glossar

| Wort | Heißt |
|---|---|
| Check-in | „Ich bin da“ – per Knopf in der App oder PIN an der Tür |
| Freigabe | Die App gibt einen Raum frei, weil niemand eingecheckt hat |
| Zugangsart | Wie man in einen Raum kommt: Digital (PIN), Schlüsselbox, Offen |
| PWA | Web-App, die man wie eine App aufs Handy legen kann, ohne App Store |
| Web Push | Mitteilungen aufs Handy von einer Web-App |
| Simulation | Teil, der so tut als ob, weil die echte Hardware oder das MCI-Netz fehlt |
| KNX | Standard für Gebäudetechnik (Licht, Jalousien, Lüftung) |
