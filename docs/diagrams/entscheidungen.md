# Entscheidungen kurz erklärt

Warum die MCI Raumbuchung so funktioniert, wie sie funktioniert: je Entscheidung ein Satz, der
Grund und was daraus folgt. Für Präsentation und Bericht (INT-91), gesammelt aus CLAUDE.md
(„Getroffene Entscheidungen“) und den [ADRs](../adr/README.md), wo jede Entscheidung mit
Alternativen ausführlich steht. Verbindlich bleibt CLAUDE.md.

**Auswahl:** alle Entscheidungen, die man bei der Nutzung merkt. Nicht aufgenommen sind
Entscheidungen, die nur die Entwicklung betreffen: ein Programm statt mehrerer Dienste (ADR-001), der
Datenbankzugriff (ADR-002), die Tests gegen den ganzen Aufbau (ADR-015), die Regeln für Reviews und
Datenmodell (CLAUDE.md).

**Stand:** 07.11.2026. „Umgesetzt“ heißt: im Prototyp auf `main`. „In Arbeit“ heißt: gebaut, aber
noch nicht im Prototyp (offener Pull Request). „Geplant“ heißt: entschieden, aber noch nicht gebaut.
Wo keine Quelle einen Grund nennt, steht „vom Team noch zu bestätigen“; diese Gründe klärt das Team
(CLAUDE.md, „Offene Fragen“).

Die Diagramme dazu: [README](README.md).

## Zutritt und Hardware

**Keine neue Türhardware: drei Zugangsarten (Digital, Schlüsselbox, Offen).**\
Grund: Eine Altbau-Tür nachzurüsten kostet geschätzt 2.000 bis 3.300 € plus Lizenz, bei 30 Räumen
also 60.000 bis 100.000 € (Schätzung, kein Angebot). Die Software kostet keine Lizenz, der Server
rund 30 € im Monat. Eine Schlüsselbox kostet 50 bis 150 € und hängt außerhalb des Systems.\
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
ist (4 Ziffern), und stellt die Box von Zeit zu Zeit um. Das System kann diesen Code nicht ungültig
machen: Wer den Raum seit dem letzten Umstellen gebucht hat, kennt ihn. Stand: umgesetzt. Quelle:
ADR-016.

**Türsystem simuliert statt angeschlossen.**\
Grund: Im Projekt gibt es kein echtes Türsystem. Der Simulator löst denselben Check-in aus, den ein
echtes Türsystem melden würde.\
Folge: Ein echtes System (z. B. Salto, Nuki) bräuchte nur einen Adapter, die Buchungslogik bliebe.
Stand: PIN-Übergabe ans Türsystem und Prüfung des PINs im Backend umgesetzt; die Seite, auf der ein
Admin einen PIN an der Tür eintippt, ist in Arbeit (INT-36). Quelle: CLAUDE.md, ADR-017.

**Geräte nur in Räumen mit Türsystem, dort simuliert; im Demoraum echtes Licht über KNX.**\
Grund: Ohne Hardware vorführbar; ein Gerät eines Raums lässt sich trotzdem echt anschließen.\
Folge: Mit dem Check-in gehen Tür, Licht und Lüftung an, am Ende aus, die Lüftung läuft 10 Minuten
nach. Ohne Check-in bleibt alles aus. Die Person kann die Lüftung selbst schalten. Stand: Steuerung
umgesetzt, Schalter in der App in Arbeit (INT-38). Quelle: ADR-017, CLAUDE.md (KNX-Demo, INT-89).

## Check-in und Freigabe

**Check-in per Knopf in der App oder per PIN an der Tür; kein QR-Code, kein NFC, kein Sensor.**\
Grund: Der Knopf beweist nicht, dass jemand im Raum ist; er soll nur ungenutzte Räume freigeben.
QR-Aufkleber müsste man an jedem Raum pflegen, NFC geht nur mit Chrome auf Android, ein
Bewegungssensor weiß nicht, wer im Raum ist.\
Folge: Das System weiß nie, wer wirklich im Raum ist (Sonderfall „Jemand ist schon im Raum“).
Stand: Knopf in der App umgesetzt, PIN an der Tür in Arbeit (INT-36). Quelle: ADR-005.

**Nur die Person, die gebucht hat, checkt ein, auch Admins nicht.**\
Grund: verhindert Check-ins aus Versehen oder zum Spaß für fremde Buchungen.\
Folge: Einchecken für jemand anderen geht nicht; wer verhindert ist, storniert. Stand: umgesetzt.
Quelle: CLAUDE.md (Zugangsarten, INT-31).

**5 Minuten zum Einchecken, erst ab Beginn.**\
Grund: 5 Minuten sind die Vorgabe des Auftraggebers (üblich sind 10 bis 15). Erst ab Beginn, damit
eine Tür nicht während der Buchung davor aufgeht.\
Folge: Der Wert lässt sich einstellen. Ob es bei 5 Minuten bleibt, ist eine offene Frage an den
Auftraggeber. Stand: umgesetzt. Quelle: ADR-005, CLAUDE.md (INT-31).

**Ohne Check-in wird der Raum automatisch frei.**\
Grund: Die Projektidee verlangt es: Räume „sollen automatisch freigegeben werden, wenn sie nicht
rechtzeitig genutzt werden“. An der Universität Lüttich stieg die Belegung nach Einführung einer
automatischen Stornierung von 78 auf 87 Prozent, die No-Shows sanken von 22 auf 13 Prozent; dort allerdings erst 30 Minuten nach
Beginn, bei uns nach 5 (Analyse, `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 4).\
Folge: Nach der Frist gilt der Raum sofort als frei, und der PIN öffnet nicht mehr. In der Regel
innerhalb von etwa 30 Sekunden gibt das System die Buchung fest frei und schickt einen Hinweis. Die
Statistik zählt das als No-Show. Stand: umgesetzt; den Hinweis zeigt die App heute nur, solange sie
offen ist, aufs Handy kommt er mit INT-34. Quelle: ADR-005, CLAUDE.md (INT-30).

## Buchen

**Doppelt buchen ist unmöglich, bei Konflikt gibt es Alternativen.**\
Grund: Zwei Personen dürfen denselben Raum nie zur selben Zeit bekommen, auch wenn sie im selben
Moment buchen.\
Folge: Nicht nur die App, auch die Datenbank selbst lehnt Überschneidungen ab. Ist der Raum belegt,
zeigt die App freie Zeiten am selben Tag und führt zur Suche nach anderen oder größeren Räumen.
Stand: umgesetzt; Vorschläge anderer Räume vom Server geplant (INT-25). Quelle: ADR-003.

**Standort nur über das MCI-Netz; im Prototyp simuliert.**\
Grund: Der Auftraggeber will unrealistische Kurzfristbuchungen verhindern. Wer nicht im MCI-Netz
ist, kann nicht in 5 Minuten im Raum sein.\
Folge: Ohne Angabe gilt „nicht im MCI-Netz“, also 60 Minuten Vorlauf; im Netz des Gebäudes reicht
die Gehzeit. Die App nimmt nie an, dass jemand vor Ort ist. Im Betrieb würde der Server das Netz an
der Adresse der Anfrage erkennen (Ausblick). Stand: umgesetzt als Feld im Buchungsdialog, als
Dialog nach dem Anmelden in Arbeit (INT-29). Quelle: ADR-006.

**Gehzeit fest je Raum, kein GPS und kein Lageplan.**\
Grund: GPS ist in Gebäuden unzuverlässig, ein Weg über Lagepläne zu aufwendig (Analyse).\
Folge: Der Admin trägt je Raum ein, wie viele Minuten man vom Haupteingang braucht. Die App zeigt sie
bei jedem Raum, und im MCI-Netz des Gebäudes ist sie der Vorlauf. Stand: umgesetzt. Quelle: CLAUDE.md, ADR-006.

**Feste Grenzen für alle: höchstens 2 Buchungen gleichzeitig, 4 Stunden, 30 Tage im Voraus.**\
Grund (vom Team noch zu bestätigen): Ein Konto soll nicht viele Räume auf einmal blockieren.\
Folge: Die Grenzen lassen sich einstellen; Ausnahmen über ein Postfach an die Verwaltung gibt es
bewusst nicht. Das Limit gilt pro Zeitpunkt: Zwei Räume von 8 bis 9 Uhr, dann geht in dieser Zeit
kein dritter, danach schon. Stand: umgesetzt. Quelle: CLAUDE.md (INT-24).

**Stornieren bis zum Ende, früher auschecken.**\
Grund (vom Team noch zu bestätigen): Ein Raum soll frei werden, sobald ihn niemand mehr braucht.\
Folge: Eine Buchung lässt sich stornieren, solange sie nicht zu Ende ist, auch nach dem Check-in.
Wer früher fertig ist, checkt aus; der Raum ist dann sofort frei. Stand: umgesetzt. Quelle:
CLAUDE.md (INT-26).

**Serienbuchungen: früher „nicht im MVP“, seit 25.10.2026 vorgesehen.**\
Grund damals (04.10.): Serien sind laut Analyse die Hauptquelle für gebuchte, aber ungenutzte Räume
(„Ghost Meetings“) und nur mit einer automatischen Stornierung der Serie sinnvoll.\
Grund heute: Lehrende brauchen wiederkehrende Termine (Wunsch beim Zwischenstand am 14.10.).\
Folge: Wöchentlich oder alle 14 Tage, höchstens 16 Wochen, nur für Mitarbeitende und Admins. Freie
Termine werden gebucht, belegte mit Grund angezeigt. Damit Serien keine Räume blockieren, gilt die
Bedingung von damals: Nach 2 verpassten Check-ins in Folge storniert das System die restlichen
Termine. Stand: geplant (INT-93, INT-94). Quelle: CLAUDE.md (Stand 04.10. und 25.10.), Analyse.

## Rollen

**Studierende buchen selbst, aber nur Räume, die für sie buchbar sind.**\
Grund: Wunsch des Auftraggebers.\
Folge: Der Admin hakt bei jedem Raum einzeln „Für Studierende buchbar“ an. Nimmt er den Haken weg,
bleiben bestehende Buchungen gültig; neue gehen nicht mehr. Stand: umgesetzt. Quelle: CLAUDE.md.

**Admins dürfen jede Buchung stornieren, auch eingecheckte.**\
Grund (vom Team noch zu bestätigen): Die Verwaltung muss einen Raum freimachen können. Die Regel
steht so im Rollenmodell und wurde am 21.10.2026 bestätigt.\
Folge: Die Person bekommt den Hinweis „Buchung storniert“. Stand: umgesetzt, der Hinweis aufs Handy
und in der Glocke in Arbeit (INT-34). Quelle: CLAUDE.md (INT-26, INT-28, INT-33).

**Die Zugangsart darf sich auch bei gebuchten Räumen ändern.**\
Grund (vom Team noch zu bestätigen): Die Verwaltung soll nicht warten müssen, bis keine Buchung
mehr besteht. Entschieden von Josef am 29.10.2026.\
Folge: Das System macht alte PINs ungültig bzw. vergibt neue und schickt den Betroffenen den Hinweis
„Neuer Zutritt“ ohne Code. Verworfen: den Wechsel bei Buchungen sperren. Stand: umgesetzt, der
Hinweis aufs Handy und in der Glocke in Arbeit (INT-34). Quelle: CLAUDE.md (INT-96).

## Daten und Datenschutz

**PIN und Boxcode verschlüsselt; nur die buchende Person sieht ihren Code.**\
Grund: Ein Code ist ein Schlüssel.\
Folge: PIN und Boxcode liegen verschlüsselt in der Datenbank (Verfahren in CLAUDE.md, INT-35). Auch
Admins sehen keinen Tür-PIN (den Boxcode pflegen sie selbst). Push-Nachrichten, Protokolle und die
Türanzeige enthalten nie einen Code. Nach dem Ende bleibt der PIN verschlüsselt gespeichert, gilt
aber nicht mehr und wird nicht mehr angezeigt. Stand: umgesetzt. Quelle: CLAUDE.md (INT-35).

**Statistik nur in Summen, Türanzeige ohne Namen.**\
Grund: So wenig Personendaten wie möglich (CLAUDE.md, Datenschutz).\
Folge: Die Statistik zeigt Auslastung je Raum, Stoßzeiten und den Anteil der No-Shows, nie einzelne
Personen; Buchungen sollen nach 12 Monaten anonymisiert werden. Stand: Statistik umgesetzt
(Ansicht in Arbeit, INT-40), Anonymisierung geplant (INT-48). Quelle: CLAUDE.md.

**Eigene Benutzerkonten statt MCI-Login.**\
Grund (vom Team noch zu bestätigen): Das MCI-Login braucht die IT des MCI; ein eigener
Anmeldedienst, wie ihn die Analyse vorschlug, wäre ein weiterer Dienst mit Einrichtung und Risiko.\
Folge: Passwörter liegen nur unlesbar (als Hash) in der Datenbank. Ein späterer Anschluss an das
MCI-Login ist vorbereitet. Stand: umgesetzt. Quelle: ADR-008.

## Technik in einem Satz

**Web-App, die man installieren kann, statt App aus dem Store.** Grund: eine Codebasis für Handy und
Computer, kein App-Store. Folge: Erinnerungen aufs Handy über den Push-Dienst des Browsers, auf dem
iPhone nur, wenn die App installiert ist; Stand: in Arbeit (INT-34). Quelle: ADR-009.

**Status in der App, keine Anzeige am Raum.** Grund: keine Hardware. Folge: Wer will, stellt ein
Tablet mit der Türanzeige an die Tür. Quelle: CLAUDE.md, ADR-014.

**Die App fragt den Status regelmäßig ab, statt ihn zugeschickt zu bekommen.** Grund (vom Team noch zu
bestätigen): weniger Aufwand im MVP, der Server braucht dafür nichts Zusätzliches. Folge: Der Status ist bis zu 15 bzw. 30 Sekunden alt; endet eine Buchung
zwischen zwei Abfragen, zeigt die Türanzeige kurz noch „bis 11:30“. Quelle: ADR-007.

**Belegung als Zeitleiste je Raum, kein Stockwerksplan.** Grund: zeigt auf einen Blick, wann ein Raum
frei ist; ein Plan bräuchte gezeichnete Grundrisse je Gebäude. Folge: Wo ein Raum liegt, sagt nur
die Gehzeit. Quelle: ADR-010.

**Tab zu heißt abgemeldet.** Grund: Neuladen ohne neue Anmeldung und ohne Umbau am Server; an
geteilten Rechnern bleibt keine Anmeldung liegen. Folge: Ein Neuladen bleibt
angemeldet, ein neuer Tab (etwa mit Strg+Klick) braucht eine neue Anmeldung. Stand: umgesetzt, als
Teamentscheidung noch nicht bestätigt (ADR-012 vorgeschlagen). Quelle: ADR-012.

**Alle Zeiten in Wiener Zeit.** Grund: Das MCI ist in Innsbruck; ein Gerät in einer anderen Zeitzone
zeigte falsche Uhrzeiten (Bug INT-58). Folge: Jede Uhrzeit in der App ist Innsbrucker Zeit, egal wo
das Gerät ist. Quelle: ADR-013.

**Ausstattung als feste Felder und Tags.** Grund (vom Team noch zu bestätigen): Häufiges wie Plätze
oder Barrierefreiheit soll jeder Raum gleich haben, alles andere ergänzt der Admin frei. Folge: Ein
Kernset an Tags (Beamer, Whiteboard, Videokonferenz) ist vorgegeben, der Admin legt weitere an. Quelle:
CLAUDE.md.
