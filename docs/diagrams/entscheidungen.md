# Entscheidungen kurz erklärt

Warum die MCI Raumbuchung so funktioniert, wie sie funktioniert: je Entscheidung ein Satz, der
Grund und was daraus folgt. Für Präsentation und Bericht (INT-91), gesammelt aus CLAUDE.md
(„Getroffene Entscheidungen“) und den [ADRs](../adr/README.md), wo jede Entscheidung mit
Alternativen ausführlich steht. Verbindlich bleibt CLAUDE.md.

**Stand:** 07.11.2026. „Umgesetzt“ heißt: auf `main`. „In Arbeit“ heißt: als offener Pull Request.
„Geplant“ heißt: entschieden, aber noch nicht gebaut. Wo eine Quelle keinen Grund nennt, steht das
da; diese Gründe soll das Team nachtragen (CLAUDE.md, „Offene Fragen“).

Die Diagramme dazu: [README](README.md).

## Zutritt und Hardware

**Keine neue Hardware: drei Zugangsarten (Digital, Schlüsselbox, Offen).**\
Grund: Eine Altbau-Tür nachzurüsten kostet geschätzt 2.000 bis 3.300 € plus Lizenz, bei 30 Räumen
also 60.000 bis 100.000 € (Schätzung, kein Angebot). Die Software kostet keine Lizenz, der Server
rund 30 € im Monat, eine Schlüsselbox 50 bis 150 €.\
Folge: Die App läuft am ersten Tag in jedem Gebäude, auch in Altbauten wie dem MCI IV. Räume mit
Türsystem bindet der Admin als „Digital“ ein, alle anderen als „Schlüsselbox“ oder „Offen“; später
lässt sich jeder Raum aufrüsten. Stand: umgesetzt. Quelle: ADR-004.

**Zutritt nur für die Person, die gebucht hat.**\
Grund: Eine Person trägt die Verantwortung; eine Verwaltung von Gruppen gibt es im MVP nicht.\
Folge: Nur sie sieht PIN oder Boxcode. Gibt sie ihn an Teilnehmende weiter (etwa über Sakai), ist
sie dafür verantwortlich. Stand: umgesetzt. Quelle: CLAUDE.md.

**Tür-PIN pro Buchung, Boxcode pro Raum.**\
Grund: Ein Türsystem kann für jede Buchung einen eigenen PIN annehmen. Eine Schlüsselbox ist
analog; ein neuer Code je Buchung hieße, dass jemand die Box zwischen zwei Buchungen umstellt.\
Folge: Bei „Digital“ erzeugt das System einen PIN aus 6 zufälligen Ziffern, der nach der Buchung
nicht mehr gilt. Bei „Schlüsselbox“ trägt der Admin den Code ein, der gerade an der Box eingestellt
ist (4 Ziffern), und stellt die Box von Zeit zu Zeit um; das System kann diesen Code nicht ungültig
machen. Stand: umgesetzt. Quelle: ADR-016.

**Türsystem simuliert statt angeschlossen.**\
Grund: Im Projekt gibt es kein echtes Türsystem. Der Simulator löst denselben Check-in aus, den ein
echtes Türsystem melden würde.\
Folge: Ein echtes System (z. B. Salto, Nuki) bräuchte nur einen Adapter, die Buchungslogik bliebe.
Stand: Prüfung des PINs umgesetzt, Seite für den Simulator in Arbeit (INT-36). Quelle: CLAUDE.md,
ADR-017.

**Licht und Lüftung nur in Räumen mit Türsystem, sonst simuliert; im Demoraum echtes Licht über KNX.**\
Grund: Ohne Hardware vorführbar; ein Gerät eines Raums lässt sich trotzdem echt anschließen.\
Folge: Mit dem Check-in gehen Tür, Licht und Lüftung an, am Ende aus, die Lüftung läuft 10 Minuten
nach. Die Person kann die Lüftung selbst schalten. Stand: Steuerung umgesetzt, Schalter in der App
in Arbeit (INT-38). Quelle: ADR-017, CLAUDE.md (KNX-Demo, INT-89).

## Check-in und Freigabe

**Check-in per PIN an der Tür oder per Knopf in der App; kein QR-Code, kein NFC, kein Sensor.**\
Grund: Der Knopf beweist nicht, dass jemand im Raum ist; er soll nur ungenutzte Räume freigeben.
QR-Aufkleber müsste man an jedem Raum pflegen, NFC geht nur mit Chrome auf Android, ein
Bewegungssensor weiß nicht, wer im Raum ist.\
Folge: Das System weiß nie, wer wirklich im Raum ist (Sonderfall „Jemand ist schon im Raum“).
Stand: umgesetzt. Quelle: ADR-005.

**5 Minuten zum Einchecken, erst ab Beginn.**\
Grund: 5 Minuten sind die Vorgabe des Auftraggebers (üblich sind 10 bis 15). Erst ab Beginn, damit
eine Tür nicht während der Buchung davor aufgeht.\
Folge: Der Wert ist ein Parameter (`booking.checkin-window-minutes`). Ob es bei 5 Minuten bleibt,
ist eine offene Frage an den Auftraggeber. Stand: umgesetzt. Quelle: ADR-005, CLAUDE.md (INT-31).

**Ohne Check-in wird der Raum automatisch frei.**\
Grund: Die Aufgabenstellung verlangt es („ungenutzte Reservierungen werden automatisch freigegeben“).
An der Universität Lüttich stieg die Belegung nach so einer Regel von 78 auf 87 Prozent, die
No-Shows sanken von 22 auf 13 Prozent (Analyse, `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`).\
Folge: Nach der Frist gilt der Raum sofort als frei; spätestens 30 Sekunden später gibt das System
die Buchung frei, der PIN gilt nicht mehr, die Person bekommt einen Hinweis. Die Statistik zählt das
als No-Show. Stand: umgesetzt. Quelle: ADR-005, CLAUDE.md (INT-30).

## Buchen

**Standort nur über das MCI-Netz; im Prototyp simuliert.**\
Grund: Der Auftraggeber will unrealistische Kurzfristbuchungen verhindern. Wer nicht im MCI-Netz
ist, kann nicht in 5 Minuten im Raum sein.\
Folge: Ohne Angabe gilt „nicht im MCI-Netz“, also 60 Minuten Vorlauf; im Netz des Gebäudes reicht
die Gehzeit. Die App nimmt nie an, dass jemand vor Ort ist. Im Betrieb würde der Server das Netz an
der Adresse der Anfrage erkennen (Ausblick). Stand: umgesetzt als Feld im Buchungsdialog, als
Dialog nach dem Anmelden in Arbeit (INT-29). Quelle: ADR-006.

**Feste Grenzen für alle: höchstens 2 Buchungen gleichzeitig, 4 Stunden, 30 Tage im Voraus.**\
Grund: In den Quellen nicht festgehalten (Einschätzung: damit ein Konto nicht viele Räume auf
einmal blockiert).\
Folge: Die Grenzen sind Parameter; Ausnahmen über ein Postfach an die Verwaltung gibt es bewusst
nicht. Das Limit gilt pro Zeitpunkt: Zwei Räume von 8 bis 9 Uhr, dann geht in dieser Zeit kein
dritter, danach schon. Stand: umgesetzt. Quelle: CLAUDE.md (INT-24).

**Serienbuchungen: früher „nicht im MVP“, seit 25.10.2026 vorgesehen.**\
Grund: Lehrende brauchen wiederkehrende Termine (Wunsch beim Zwischenstand am 14.10.).\
Folge: Wöchentlich oder alle 14 Tage, höchstens 16 Wochen, nur für Mitarbeitende und Admins. Freie
Termine werden gebucht, belegte mit Grund angezeigt. Nach 2 verpassten Check-ins in Folge storniert
das System die restlichen Termine. Stand: geplant (INT-93, INT-94). Quelle: CLAUDE.md.

## Rollen

**Studierende buchen selbst, aber nur freigegebene Räume.**\
Grund: Wunsch des Auftraggebers.\
Folge: Der Admin gibt jeden Raum einzeln frei. Nimmt er die Freigabe zurück, bleiben bestehende
Buchungen gültig; neue gehen nicht mehr. Stand: umgesetzt. Quelle: CLAUDE.md.

**Admins dürfen jede Buchung stornieren, auch eingecheckte.**\
Grund: steht so im Rollenmodell (CLAUDE.md), am 21.10.2026 bestätigt; ein Grund ist nicht
festgehalten (Einschätzung: Die Verwaltung muss einen Raum freimachen können).\
Folge: Die Person bekommt einen Hinweis. Stand: umgesetzt, der Hinweis per Push und Glocke in
Arbeit (INT-34). Quelle: CLAUDE.md (INT-26, INT-28, INT-33).

**Die Zugangsart darf sich auch bei gebuchten Räumen ändern.**\
Grund: Entscheidung von Josef am 29.10.2026, ein Grund ist nicht festgehalten (Einschätzung: Die
Verwaltung soll nicht warten müssen, bis keine Buchung mehr besteht).\
Folge: Das System macht alte PINs ungültig bzw. vergibt neue und schickt den Betroffenen einen
Hinweis ohne Code. Verworfen: den Wechsel bei Buchungen sperren. Stand: umgesetzt. Quelle:
CLAUDE.md (INT-96).

## Daten und Datenschutz

**PIN und Boxcode verschlüsselt; nur die buchende Person sieht ihren Code.**\
Grund: Ein Code ist ein Schlüssel.\
Folge: Gespeichert mit AES-256-GCM. Auch Admins sehen keinen Tür-PIN (den Boxcode pflegen sie
selbst). Push-Nachrichten, Protokolle und die Türanzeige enthalten nie einen Code. Stand: umgesetzt.
Quelle: CLAUDE.md (INT-35).

**Statistik nur in Summen, Türanzeige ohne Namen.**\
Grund: So wenig Personendaten wie möglich (CLAUDE.md, Datenschutz).\
Folge: Die Statistik zeigt Auslastung je Raum, Stoßzeiten und den Anteil der No-Shows, nie einzelne
Personen; Buchungen sollen nach 12 Monaten anonymisiert werden. Stand: Statistik umgesetzt
(Ansicht in Arbeit, INT-40), Anonymisierung geplant (INT-48). Quelle: CLAUDE.md.

**Eigene Benutzerkonten statt MCI-Login.**\
Grund: Keycloak wäre ein weiterer Dienst mit Einrichtung und Risiko, das MCI-Login braucht die IT
des MCI (ADR-008, Alternativen). Warum das Team vom Vorschlag der Analyse (Keycloak) abgewichen ist,
steht nirgends.\
Folge: Passwörter liegen nur als Hash in der Datenbank. Ein späterer Anschluss an das MCI-Login ist
vorbereitet (Spalte `external_id`). Stand: umgesetzt. Quelle: ADR-008.

## Technik in einem Satz

**Web-App, die man installieren kann, statt App aus dem Store.** Grund: eine Codebasis für Handy und
Computer, kein App-Store. Folge: Erinnerungen per Web Push; auf dem iPhone nur, wenn die App
installiert ist. Quelle: ADR-009.

**Status in der App, keine Anzeige am Raum.** Grund: keine Hardware. Folge: Wer will, stellt ein
Tablet mit der Türanzeige an die Tür. Quelle: CLAUDE.md, ADR-014.

**Alle Zeiten in Wiener Zeit.** Grund: Das MCI ist in Innsbruck; ein Gerät in einer anderen Zeitzone
zeigte falsche Uhrzeiten (Bug INT-58). Folge: Jede Uhrzeit in der App ist Innsbrucker Zeit, egal wo
das Gerät ist. Quelle: ADR-013.
