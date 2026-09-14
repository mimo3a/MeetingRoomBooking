# MeetingRoomBooking – Projektkontext

Buchungssystem für Meetingräume am MCI. Integratives Gesamtprojekt (501), Studierendenprojekt.
Auftraggeber-Dokument: Peter Mirski, Andrea Corradini, Stefan Gschirr (Stand 26.08.2026).

Diese Datei fasst die offizielle Aufgabenstellung und die eigenen Konzept-Notizen zusammen und
dient als Referenz für den schrittweisen Aufbau des Projekts.

## Ziel

Meetingräume unterschiedlicher Größe/Ausstattung sollen einfach und flexibel buchbar sein –
mobil und am Desktop. Spontanbuchungen müssen möglich sein, ungenutzte Reservierungen werden
automatisch wieder freigegeben. Raumfunktionen (Türen, Licht, Lüftung) sollen je nach Raumstatus
automatisiert gesteuert werden können. Das System muss WCAG-konform (barrierefrei) sein.

## Tech-Stack

- **Backend:** Java Spring Boot, Build-Tool Maven
- **Frontend:** React, Build-Tool Vite (mobil + Desktop nutzbar)
- **Datenbank:** PostgreSQL
- **Versionsverwaltung:** Git

Stack ist bewusst analog zum bestehenden Ticket-System/Bugtracker-Projekt gehalten – wo sinnvoll,
Architekturmuster/Konventionen von dort wiederverwenden.

## Rollenmodell

Die Aufgabenstellung kennt nur "Nutzer" (Studierende/Dozierende/Mitarbeiter); für die Umsetzung
wird das feiner in drei Rollen unterteilt:

- **Admin**
  - Gebäude anlegen (Baumstruktur)
  - Buchungen verwalten
  - Tags verwalten
  - Statistiken zur Raumauslastung einsehen
- **User** (Dozierende, Mitarbeiter – bucht selbst)
  - Übersicht aller Gebäude/Räume
  - Filtern nach Zeit und Raumeigenschaften
  - Räume buchen
  - Raumzutritt: PIN wird nach Buchung angezeigt (Tür-System-Anbindung nur als Benachrichtigung
    simuliert, siehe [Entscheidungen](#getroffene-entscheidungen))
  - Raumsteuerung: Licht/Lüftung/Türen automatisch oder manuell (Lüftung muss manuell
    übersteuerbar sein – kann bei Veranstaltungen stören)
  - Visitor-Gruppen (Studierende) verwalten und Buchungen zuteilen
- **Visitor** (Studierende, einer Buchung zugeteilt)
  - Übersicht der zugewiesenen Buchungen
  - Raumzutritt: PIN wird nach Zuteilung angezeigt (analog zu User)

## Datenmodell – Grundzüge

- **Baumstruktur** für Gebäude: Gebäude → Stockwerk → Raum (beliebig viele Ebenen/Gebäude
  anlegbar). Grundrisspläne sind optional hinterlegbar, aber nicht Kernbestandteil.
- **Raumeigenschaften**, unterteilt in fix vorgegebene Felder und frei verwaltbare Tags:
  - fix: Anzahl Zugänge/Türen, Anzeigeelemente (Projektor, LED-Anzeige), Sitzplätze,
    Lüftung/Klimaanlage, Beschattung (z. B. Jalousien), Himmelsrichtung, Barrierefreiheit
    (Aufzug vs. nur Treppe)
  - variabel: administrierbare Tags (z. B. Whiteboard, Beamer – siehe offene Fragen im
    Auftragsdokument)
- **Buchungslimit:** hartes paralleles Limit pro User-Account (z. B. max. 2 Räume gleichzeitig
  im selben Zeitraum)
- **Öffnungszeiten** pro Gebäude/Raum; offen ist, ob Verlängerungen nur pro Account oder global
  angefragt werden können (siehe offene Punkte)
- **Postfach/Nachrichtenfunktion** für Sonderwünsche an Admins (z. B. Verlängerung der
  Öffnungszeiten, temporäre Erhöhung des parallelen Buchungslimits)

## Hauptszenario (Normalablauf laut Aufgabenstellung)

1. Nutzer meldet sich mit Hochschulzugangsdaten an.
2. System zeigt verfügbare Räume inkl. Größe, Ausstattung, Verfügbarkeit und geschätzter
   Erreichbarkeitszeit.
3. Nutzer wählt Raum + gewünschte Buchungszeit.
4. System prüft Verfügbarkeit; bei Konflikt werden Alternativräume/-zeiten vorgeschlagen.
5. Buchung wird bestätigt, Raumstatus → "reserviert" (visuell nur in der App angezeigt).
   System generiert PIN, zeigt ihn in der App an und simuliert per Pop-up die Weitergabe an das
   Tür-System (siehe [Entscheidungen](#getroffene-entscheidungen)).
6. Nutzer betritt Raum innerhalb 5 Minuten nach Buchungsbeginn (Eingabe des PIN am realen
   Türsystem – nicht Teil der Simulation) und bestätigt dies in der App über einen
   "Check-in bestätigen"-Button (Platzhalter-Signal, siehe
   [Entscheidungen](#getroffene-entscheidungen)) → Türen entriegeln automatisch, Licht/Lüftung
   schalten ein.
7. Raum bleibt während der Buchung "belegt".
8. Nach Ablauf: Status → "frei", Türen/Licht/Lüftung schalten automatisch aus.

**Alternativszenario:** Bestätigt der Nutzer den Check-in nicht innerhalb von 5 Minuten nach
Buchungsbeginn, gibt das System den Raum automatisch frei und die Buchung wird storniert.

## Visuelle Statusanzeige

- Grün = frei, Gelb = reserviert, Rot = belegt – Anzeige ausschließlich in der Web-App, keine
  Hardware (LED/Display) am Raum (siehe [Entscheidungen](#getroffene-entscheidungen)).

## Nicht-funktionale Anforderungen

- **Mobilität/Plattformunabhängigkeit:** Smartphones, Tablets, Desktop-PCs, Laptops
- **Barrierefreiheit:** WCAG-konform – Screenreader-Unterstützung, klare Kontraste, skalierbare
  Schrift, Bedienbarkeit über Tastatur/alternative Eingabemethoden
- **Benutzerfreundlichkeit:** intuitive, einfache Bedienung
- **Zuverlässigkeit:** Echtzeit-Updates des Raumstatus
- **Datenschutz:** sichere Speicherung/Verarbeitung von Nutzerdaten

## Getroffene Entscheidungen

- **Anwesenheits-/Zutrittsprüfung: PIN-Code, Tür-System-Anbindung nur als Benachrichtigung
  simuliert (kein Terminal, keine echte Türsteuerung).** Pro Buchung wird ein PIN generiert und
  in der App angezeigt (Smartphone/PC). Die tatsächliche Eingabe des PIN an einem physischen
  Türsystem findet außerhalb des Systems statt und wird nicht simuliert. Stattdessen zeigt das
  System nach der Buchung ein Pop-up/eine Benachrichtigung, die die (fiktive) Weitergabe an ein
  externes Tür-System andeutet, z. B. "PIN: 4711 für Raum 101 an Tür-System-API weitergegeben".
  Begründung für PIN-Code als Methode: kosteneffizienteste Variante im Vergleich zu QR-Code
  (Kamera-Zugriff nötig, auf Desktop-PCs ohne Webcam unpraktisch) und NFC (Web-NFC-API nur in
  Chrome/Android verfügbar, nicht auf iOS/Desktop) – funktioniert plattformunabhängig und
  erfüllt damit die Nicht-funktionale Anforderung "Mobilität/Plattformunabhängigkeit" ohne
  Sonderfälle. Ein Bewegungssensor scheidet aus, da er keine Zuordnung zu einer Person/Buchung
  ermöglicht. Als Referenz für ein realistisches API-Design (falls später doch eine echte
  Anbindung erfolgen soll) dienen Systeme wie Nuki (AT, zeitlich begrenzte Codes) oder Salto KS.

- **Check-in-Erkennung für die 5-Minuten-Regel: manueller Bestätigungs-Button.** Da die
  PIN-Eingabe am Türsystem nicht simuliert wird, gibt es in der App einen "Check-in
  bestätigen"-Button als Platzhalter-Signal dafür, dass der Nutzer den Raum betreten hat. Wird
  er nicht innerhalb von 5 Minuten nach Buchungsbeginn gedrückt, greift die automatische
  Freigabe/Stornierung (5-Minuten-Regel bleibt bestehen).

- **Statistik-Granularität: flexibler Zeitraum.** Admin wählt Zeitraum/Aggregation (Tag/Woche/
  Monat) frei in der UI, statt fixer wöchentlicher/monatlicher Reports.

- **Ausstattungs-Tags: Kernset vordefiniert + frei erweiterbar.** Ein kleines Set fix
  vordefinierter Tags (z. B. Beamer, Whiteboard, Videokonferenz-Technik) ist von Anfang an
  vorhanden; darüber hinaus kann der Admin beliebig weitere Tags anlegen (siehe
  Datenmodell-Abschnitt: fixe Felder + variable Tags).

- **Visuelle Statusanzeige: nur Software/App.** Der Raumstatus (frei/reserviert/belegt) wird
  ausschließlich in der Web-App angezeigt, keine reale oder simulierte Zusatz-Hardware
  (LED/Display) am Raum. Konsistent mit dem Simulationsansatz beim PIN-Zutritt.

- **Erreichbarkeitsanzeige: vereinfachte statische Angabe.** Pro Raum wird eine fest
  hinterlegte Gehzeit (z. B. "5 Min vom Haupteingang") angezeigt, keine Berechnung basierend
  auf aktueller Position/GPS/Lageplan.

## Offene Fragen (noch zu klären)

- Sollen Öffnungszeiten-Verlängerungen pro Einzel-Account oder global angefragt werden können?

## Empfohlene Vorgehensweise (Schritt für Schritt)

Reihenfolge als Vorschlag – jeder Schritt sollte eigenständig testbar/abschließbar sein, bevor
der nächste beginnt:

1. **Projekt-Setup:** Repo-Struktur (Backend/Frontend getrennt), Maven-Projekt (Spring Boot),
   Vite-Projekt (React), PostgreSQL-Anbindung, Grundkonfiguration.
2. **Datenmodell/Entitäten:** Gebäude, Stockwerk/Ebene, Raum, Tag, Nutzer, Rolle, Buchung –
   inkl. Baumstruktur für Gebäude/Räume.
3. **Auth & Rollen:** Login (Hochschulzugangsdaten), Rollenverwaltung Admin/User/Visitor.
4. **Admin: Gebäudeverwaltung:** Anlegen/Bearbeiten von Gebäuden, Stockwerken, Räumen inkl.
   fixer Eigenschaften; Tag-Verwaltung.
5. **User: Raumübersicht & Filter:** Liste aller Gebäude/Räume, Filter nach Zeit/Eigenschaften.
6. **Buchungslogik:** Verfügbarkeitsprüfung, paralleles Buchungslimit, Alternativvorschläge bei
   Konflikt.
7. **Buchungsbestätigung & Statusverwaltung:** frei/reserviert/belegt inkl. visueller Anzeige
   ausschließlich im UI (keine Hardware-Anbindung, siehe Entscheidungen).
8. **Zutrittssystem (MVP):** PIN-Generierung pro Buchung, Anzeige in der App, Pop-up-Simulation
   der Weitergabe an ein Tür-System (kein echtes Terminal, keine echte Türsteuerung).
   "Check-in bestätigen"-Button als Auslöser für die 5-Minuten-Regel (automatische
   Freigabe/Stornierung bei Nichtnutzung).
9. **Automatische Raumsteuerung:** zunächst als Simulation/Stub (Licht/Lüftung/Türen abhängig
   vom Status), Lüftung mit manueller Übersteuerung.
10. **Visitor-Funktionen:** Zuteilung zu Buchungen durch User, Visitor-Übersicht eigener
    Buchungen.
11. **Statistiken:** Raumauslastung für Admins mit frei wählbarem Zeitraum/Aggregation
    (Tag/Woche/Monat).
12. **Barrierefreiheit:** WCAG-Prüfung/Anpassung der UI.
13. **Sonderwünsche-Postfach:** Nachrichten an Admins (Öffnungszeiten-Verlängerung,
    Limit-Erhöhung).
14. **Erreichbarkeitsanzeige:** feste, hinterlegte Gehzeit pro Raum anzeigen (z. B. "5 Min vom
    Haupteingang"), keine Positions-/GPS-Berechnung.

## Hinweise für die Zusammenarbeit

- Bei architektonischen Entscheidungen (z. B. wie Zutritt/Hardware-Steuerung real umgesetzt
  wird) vorher Rückfrage, da die Aufgabenstellung hier bewusst offen ist.
- Die letzte verbleibende offene Frage (Öffnungszeiten-Verlängerung pro Account vs. global)
  zuerst mit Auftraggebern/Betreuern klären, bevor Schritt 13 (Sonderwünsche-Postfach)
  begonnen wird.
- Jeder Roadmap-Schritt sollte als eigener Commit/eigene PR umgesetzt werden.
