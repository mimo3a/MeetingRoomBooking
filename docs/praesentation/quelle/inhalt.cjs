/**
 * Inhalt der Abschlusspräsentation vom 04.12.2026 (INT-51): je Folie Titel, Dauer und Sprechtext,
 * dazu das Demo-Skript. `folien.cjs` baut daraus die .pptx (Sprechtext als Notizen),
 * `sprechtext.cjs` die .docx. Wer hier etwas ändert, erzeugt beide Dateien neu (README im Ordner
 * darüber).
 */

/**
 * Teile der Präsentation mit Minuten laut Abstimmung im Team (29.11.2026). Seit 02.12. (Wunsch
 * Maksym) kommt das Fazit vor der Live-Demo; die Demo steht am Ende, danach die Fragen.
 */
const TEILE = [
  { name: 'Start', lang: 'Einleitung und Ablauf', minuten: 1 },
  { name: 'Für Anwender', lang: 'Für Käufer und Anwender', minuten: 4 },
  { name: 'Technik', lang: 'Technik', minuten: 4 },
  { name: 'Fazit', lang: 'Fazit und Ausblick', minuten: 1 },
  { name: 'Live-Demo', lang: 'Live-Demo', minuten: 10 },
];

/**
 * Ergebnis des Lasttests (INT-48, docs/lasttest.md, Stand 29.11.2026). Gemessen auf einer
 * Testumgebung, nicht auf einem Server: Die Folien nennen ihre Leistung, keinen Gerätenamen.
 */
const LASTTEST = {
  gross: '6 ms',
  unterGross: ['Antwortzeit bei 200 gleichzeitigen Nutzern', '0 Fehler in 5 Minuten (95 % der Anfragen)'],
  punkte: ['bis rund 4.000 Nutzer unter 10 ms', 'Grenze erst bei rund 6.500 Nutzern', 'keine Doppelbuchung'],
  umgebung:
    'eine Backend-Instanz mit Datenbank in Docker, 5 CPU-Kerne und 4,8 GB RAM für alles (inkl. Lastgenerator k6). Testdaten: 4 Gebäude, 15 Räume, 17 Personen, rund 1.100 Buchungen. Netzlaufzeit ist nicht enthalten, mehrere Instanzen sind nicht gemessen.',
  satz:
    'Gemessen haben wir das auch. Mit k6 haben wir viele Personen nachgespielt, die gleichzeitig die App offen haben, Räume ansehen, buchen und stornieren. Schon eine kleine Testumgebung mit 5 Kernen schafft 200 Personen ohne spürbare Wartezeit und ohne Fehler. Erst bei mehreren Tausend wird die Rechenleistung knapp, nicht die Datenbank. Die Netzlaufzeit ist dabei nicht mitgemessen.',
};

/**
 * Folien in Reihenfolge. `sekunden` ist die geplante Sprechzeit, `teil` der Index in TEILE,
 * `aufFolie` sagt in einem Satz, was zu sehen ist, `text` sind die gesprochenen Absätze.
 */
const FOLIEN = [
  {
    nr: 1,
    teil: 0,
    sekunden: 20,
    titel: 'MCI Raumbuchung',
    aufFolie:
      'Die Folie sieht aus wie die Türanzeige der App: rot, „Belegt bis 10:40“, darunter der Zeitplan der 25 Minuten.',
    text: [
      'Guten Morgen. Dieser Raum ist gerade belegt, bis 10:40, von uns, der Gruppe 3.',
      'Genau darum geht es in den nächsten zwanzig Minuten: Wer einen Raum bucht, soll ihn auch nutzen. Und wer einen braucht, soll sofort sehen, welcher frei ist. Unser Projekt heißt MCI Raumbuchung.',
    ],
  },
  {
    nr: 2,
    teil: 0,
    sekunden: 30,
    titel: '20 Minuten in fünf Teilen',
    aufFolie:
      'Zeitleiste mit den fünf Teilen und ihren Minuten, darunter die drei Bewertungskriterien mit der Stelle, an der sie beantwortet werden.',
    text: [
      'So ist die Zeit aufgeteilt. Zuerst vier Minuten für alle, die das System kaufen oder benutzen würden: das Problem, die Funktionen, die Kosten und die Bedienung.',
      'Dann vier Minuten Technik: die wichtigsten Entscheidungen, die Architektur und die Skalierbarkeit.',
      'Danach ein kurzes Fazit entlang der drei Kriterien: Kosten, Benutzerfreundlichkeit, Skalierbarkeit. Zum Schluss gehört die Hälfte der Zeit der laufenden App, live auf unserer Testinstanz, und danach euren Fragen.',
    ],
  },
  {
    nr: 3,
    teil: 1,
    sekunden: 45,
    titel: 'Gebucht, aber leer',
    aufFolie:
      'Links drei Probleme, rechts vier Beispielräume: im Kalender gebucht, im Raum niemand da. Unten die Idee in einem Satz.',
    text: [
      'Das Problem kennt am MCI jeder. Ein Raum ist im Kalender gebucht, aber niemand sitzt drin. Wir nennen das Geisterbuchung.',
      'Gleichzeitig sucht jemand anderer spontan einen Raum und geht von Tür zu Tür, weil nirgends steht, was gerade wirklich frei ist.',
      'Dazu kommt: Das MCI hat moderne Räume mit Türsystem, aber auch Altbauten mit ganz normalen Türen und Schlüsseln. Eine Lösung muss in beiden funktionieren.',
      'Unsere Antwort passt in einen Satz: Man findet am Handy einen freien Raum, bucht ihn in drei Schritten, und wer nicht auftaucht, gibt den Raum nach fünf Minuten automatisch wieder frei.',
    ],
  },
  {
    nr: 4,
    teil: 1,
    sekunden: 55,
    titel: 'Wie im Hotel: reservieren, einchecken, auschecken',
    aufFolie:
      'Drei Schritte nebeneinander, darunter die Regel „ohne Check-in nach 5 Minuten wieder frei“, die Ampel und die drei Rollen.',
    text: [
      'Am einfachsten erklärt man die App wie ein Hotel: reservieren, einchecken, auschecken.',
      'Ich reserviere einen Raum und sehe sofort meinen Zugang, zum Beispiel einen PIN für die Tür. Ab Beginn habe ich fünf Minuten zum Einchecken, per Knopf in der App oder mit dem PIN an der Tür. Bin ich früher fertig, checke ich aus, und der Raum ist sofort wieder frei.',
      'Komme ich gar nicht, gibt die App den Raum nach fünf Minuten frei. Jeder Raum zeigt dazu eine Ampel: frei, reserviert oder belegt.',
      'Drei Rollen nutzen das System. Lehrende und Mitarbeitende buchen alle Räume, auch als wöchentliche Serie. Studierende buchen nur Räume, die das MCI für sie freigibt. Die Verwaltung pflegt die Räume und sieht die Statistik. Die Einzelheiten kommen gleich live.',
    ],
  },
  {
    nr: 5,
    teil: 1,
    sekunden: 70,
    titel: 'Läuft in jedem Raum, ohne neue Hardware',
    aufFolie:
      'Zwei Zahlen im Vergleich: Türen nachrüsten 60.000 bis 100.000 Euro gegen rund 30 Euro Server im Monat. Darunter die drei Zugangsarten.',
    text: [
      'Jetzt zur Frage, die jeden Käufer interessiert: Was kostet das? Unsere wichtigste Entscheidung war: Das System braucht keine neue Hardware.',
      'Eine einzige Altbau-Tür elektronisch nachzurüsten kostet etwa 2.000 bis 3.300 Euro, für Tür, Schloss, Montage und Brandschutz. Bei dreißig Räumen sind das 60.000 bis 100.000 Euro, dazu Lizenzen jedes Jahr.',
      'Unsere Software kostet keine Lizenzen. Sie braucht einen Server für rund dreißig Euro im Monat.',
      'Möglich machen das drei Zugangsarten, die die Verwaltung pro Raum einstellt. Digital: Wo schon ein Türsystem hängt, bekommt die buchende Person einen PIN. Schlüsselbox: Im Altbau hängt neben der Tür eine Box mit Zahlencode für 50 bis 150 Euro, den Code zeigt die App. Offen: Der Raum ist unversperrt, eingecheckt wird per Knopf.',
      'Buchen, Check-in und Freigabe sind überall gleich. Das MCI kann also morgen in jedem Gebäude starten und einzelne Räume später aufrüsten. Einführen heißt: Räume eintragen, Link verschicken.',
    ],
  },
  {
    nr: 6,
    teil: 1,
    sekunden: 60,
    titel: 'Buchen in drei Schritten, am Handy zuerst',
    aufFolie:
      'Drei Handybilder: Raum finden, Zeit wählen, bestätigt mit PIN. Links vier Punkte zur Bedienung.',
    text: [
      'Günstig hilft nur, wenn es auch jemand benutzen will. Wir haben die App zuerst fürs Handy gebaut, denn einen Raum sucht man unterwegs.',
      'Buchen geht in drei Schritten: Raum wählen, Zeit wählen, bestätigen. Der Status ist nie nur eine Farbe, es stehen immer ein Symbol und das Wort dabei.',
      'Das gehört zur Barrierefreiheit. Unser Maßstab ist WCAG 2.2, Stufe AA: Alles lässt sich mit der Tastatur bedienen, die Kontraste sind gemessen, und automatische Prüfungen laufen in unseren Tests mit.',
      'Installieren muss man nichts. Die App läuft im Browser und lässt sich wie eine App auf den Startbildschirm legen. Dann erinnert sie auch per Mitteilung.',
    ],
  },
  {
    nr: 7,
    teil: 2,
    sekunden: 70,
    titel: 'Vier Entscheidungen, die das System tragen',
    aufFolie: 'Vier Zeilen: links die Entscheidung, rechts der Grund in einem Satz.',
    text: [
      'Für den technischen Teil vier Entscheidungen, jeweils mit dem Grund.',
      'Erstens: ein Programm statt vieler kleiner Dienste. Das Backend ist ein modularer Monolith. Ein Befehl startet alles, ein kleines Team kann es betreiben, und die Module bleiben trotzdem sauber getrennt.',
      'Zweitens: Den Schutz vor Doppelbuchungen übernimmt die Datenbank selbst. Auch wenn zwei Personen in derselben Sekunde buchen, bekommt nur eine den Raum. Die andere bekommt keine Fehlermeldung, sondern Vorschläge.',
      'Drittens: Die Ampel wird nicht gespeichert, sondern bei jeder Anfrage aus den Buchungen berechnet. Fällt ein Hintergrundprozess aus, stimmt die Anzeige trotzdem.',
      'Viertens: Türen, Licht und Lüftung hängen hinter einer Schnittstelle. Heute steckt dahinter eine Simulation, für Licht gibt es schon einen Adapter für den Gebäudestandard KNX. Ein echtes Türsystem lässt sich später anschließen, ohne die Buchungslogik anzufassen.',
      'Alle zwanzig Entscheidungen mit ihren Alternativen stehen im technischen Bericht.',
    ],
  },
  {
    nr: 8,
    teil: 2,
    sekunden: 55,
    titel: 'Die Architektur auf einen Blick',
    aufFolie:
      'Vereinfachtes Bild: Web-App, Server mit Modulen, Datenbank; darunter Türsystem, Geräte und Mitteilungen.',
    text: [
      'So sieht das im Bild aus, bewusst vereinfacht.',
      'Links die Oberfläche: eine Web-App, dieselbe für Handy und Desktop. Sie spricht über eine dokumentierte Schnittstelle mit dem Server.',
      'In der Mitte der Server: Java mit Spring Boot, ein Programm, innen nach Fachgebieten geteilt, zum Beispiel Buchung, Raumstatus, Geräte und Statistik.',
      'Rechts die Datenbank, PostgreSQL. Dort liegen die Buchungen, und dort sitzt auch der Schutz vor Doppelbuchungen.',
      'Unten die Außenwelt: Türsystem und Geräte sind über die Schnittstelle angebunden, Erinnerungen gehen als Mitteilung aufs Handy. Alles zusammen startet mit einem Befehl. Das genaue Diagramm steht im technischen Bericht.',
    ],
  },
  {
    nr: 9,
    teil: 2,
    sekunden: 45,
    titel: 'Vom Buchen bis zum freien Raum',
    aufFolie:
      'Eine Zeitleiste wie in der App: buchen, Erinnerung, reserviert (5 Minuten), belegt, frei; darunter der Weg ohne Check-in.',
    text: [
      'Und so läuft eine Buchung durch das System, von links nach rechts.',
      'Beim Buchen prüft der Server die Regeln und die Datenbank den Raum, dann entsteht der Zugang. Fünf Minuten vor Beginn kommt eine Erinnerung.',
      'Ab Beginn ist der Raum reserviert, und die Frist von fünf Minuten läuft. Mit dem Check-in ist er belegt, und in digitalen Räumen gehen Tür, Licht und Lüftung an. Am Ende oder beim Auschecken ist er wieder frei.',
      'Ohne Check-in gibt ein Hintergrundprozess den Raum nach fünf Minuten frei, der PIN gilt nicht mehr, und die Person bekommt einen Hinweis. Die Abläufe je Zugangsart stehen im Bericht.',
    ],
  },
  {
    nr: 10,
    teil: 2,
    sekunden: 60,
    titel: 'Wächst mit: mehr Räume, mehr Gebäude, mehr Server',
    aufFolie:
      'Vier Punkte zur Skalierbarkeit, rechts das Ergebnis des Lasttests (6 Millisekunden bei 200 gleichzeitigen Nutzern), darunter die Testumgebung mit ihrer Leistung.',
    text: [
      'Trägt das auch, wenn das ganze MCI mitmacht? Vier Dinge sorgen dafür.',
      'Der Server merkt sich zwischen zwei Anfragen nichts. Wird es eng, stellt man eine zweite Instanz daneben.',
      'Die Hintergrundaufgaben, also Freigabe und Erinnerungen, laufen trotzdem nur einmal. Dafür sorgt ShedLock.',
      'Die Datenbank schützt vor Doppelbuchungen, egal wie viele Instanzen davorstehen, und Indizes halten die Suche schnell.',
      'Und weil es eine Web-App ist, muss niemand etwas installieren.',
      LASTTEST.satz,
      'Bevor wir es live zeigen, kurz unser Fazit.',
    ],
  },
  {
    nr: 11,
    teil: 3,
    sekunden: 55,
    titel: 'Fazit und Ausblick',
    aufFolie:
      'Grün wie „Frei“ in der App: „Frei ab 10:40“, rechts der QR-Code zur Testinstanz. Darunter das Fazit zu den drei Kriterien und der Ausblick. Sie leitet in die Demo über und steht nach der Demo während der Fragen noch einmal.',
    text: [
      'Unser Fazit entlang der drei Kriterien.',
      'Umsetzbar und günstig: Die App läuft heute, in jedem Gebäude, ohne neue Hardware, für rund dreißig Euro im Monat.',
      'Benutzerfreundlich: Buchen in drei Schritten am Handy, barrierearm gebaut, mit einer Ampel, die jeder versteht.',
      'Skalierbar: mehr Räume, mehr Gebäude, mehr Server, ohne Umbau.',
      'Was als Nächstes käme: die Anmeldung mit dem MCI-Konto, echte Türsysteme über die vorbereitete Schnittstelle und der Standort direkt aus dem MCI-Netz.',
      'Der QR-Code führt zur Testinstanz, ein Testkonto antippen genügt. Bitte erst nach der Demo ausprobieren, weil wir dieselben Konten zeigen; während der Fragen steht er noch einmal da.',
      'Und jetzt zeigen wir es live.',
    ],
  },
  {
    nr: 12,
    teil: 4,
    sekunden: 600,
    demo: true,
    titel: 'Live-Demo',
    aufFolie:
      'Gelb schraffiert wie „Reserviert“ in der App: 10 Minuten Live-Demo, Adresse der Testinstanz, die Stationen als Zeitleiste. Danach Wechsel in den Browser; nach der Demo zurück zu Folie 11 für die Fragen.',
    text: [
      'Der Sprechtext der Demo steht im Abschnitt „Live-Demo“ als Klick-für-Klick-Skript.',
    ],
  },
  {
    nr: 13,
    teil: 4,
    sekunden: 0,
    reserve: true,
    titel: 'Reserve für Fragen: Regeln und Grenzen',
    aufFolie:
      'Nicht Teil der 20 Minuten. Links die Regeln mit Wert und Grund, rechts, was die App noch nicht kann.',
    text: [
      'Diese Folie wird nur bei Fragen gezeigt. Alle Werte sind Einstellungen, das MCI kann sie ändern, ohne Programmcode anzufassen.',
    ],
  },
  {
    nr: 14,
    teil: 4,
    sekunden: 0,
    reserve: true,
    titel: 'Reserve für Fragen: der Lasttest im Detail',
    aufFolie:
      'Nicht Teil der 20 Minuten. Diagramm aus docs/lasttest.md: Antwortzeit bei 10 bis 16.000 gleichzeitigen Nutzern, daneben die Testumgebung.',
    text: [
      'Nur bei Fragen zur Messung. Gemessen mit k6 auf einer Testumgebung, nicht auf einem Server: eine Backend-Instanz mit Datenbank in Docker, 5 CPU-Kerne und 4,8 GB Arbeitsspeicher für Backend, Datenbank und Lastgenerator zusammen. Testdaten wie nach einem Monat Betrieb: 15 Räume, 17 Personen, rund 1.100 Buchungen. Jede simulierte Person lädt alle 15 Sekunden die Raumliste, öffnet manchmal eine Raumseite und bucht und storniert gelegentlich.',
      'Bis rund 4.000 gleichzeitige Nutzer bleiben 95 Prozent der Antworten unter 10 Millisekunden. Bei etwa 3.250 Anfragen pro Sekunde, das entspricht rund 6.500 Nutzern, ist die CPU voll. Fehler gab es in keinem Lauf, Doppelbuchungen auch nicht.',
      'Ehrlich dazu: Die Netzlaufzeit über WLAN, Handy und HTTPS ist nicht enthalten, die kommt im Betrieb dazu. Mehr Last trägt das System mit mehr Rechenleistung oder mehreren Instanzen nebeneinander; das ist vorbereitet, aber nicht gemessen.',
    ],
  },
];

/**
 * Demo: Blöcke in der Standardreihenfolge. `dauer` in Sekunden, `wo` ist der vorbereitete Tab,
 * `schritte` sind einzelne Klicks mit dem, was man sieht und sagt.
 */
const DEMO = {
  adresse: 'https://mci-book.mg-srv-tst.de',
  anker: '10:30',
  /** Schluss der Demo, leitet zu den Fragen über (Teil der 10 Minuten). */
  schluss: {
    dauer: 15,
    klick: 'Zurück zu den Folien: in PowerPoint „11“ tippen und Enter. Das Fazit mit dem QR-Code steht während der Fragen.',
    sagen:
      'Damit checken wir aus. Der QR-Code von vorhin steht wieder da, probiert die App gern selbst aus. Der Raum ist ab 10:40 wieder frei, bis dahin gehört die Zeit euren Fragen. Danke.',
  },
  bloecke: [
    {
      id: 'A',
      titel: 'Anmelden und Standort',
      dauer: 40,
      wo: 'Tab 1 (Anmeldeseite)',
      schritte: [
        {
          klick: 'Unter „Mit Testkonto anmelden“ auf „Lena“ klicken.',
          sehen: 'Die Raumliste öffnet sich, davor der Dialog „Standort“ mit dem Schild „Simulation“.',
          sagen:
            'Das ist unsere Testinstanz im Internet. Zum Ausprobieren gibt es Testkonten, ein Klick genügt. Ich bin jetzt Lena, eine Lehrende.',
        },
        {
          klick: '„Im MCI-Netz von MCI I“ wählen, dann „Übernehmen“.',
          sehen: 'Der Dialog schließt, oben rechts steht „Im MCI-Netz von MCI I“.',
          sagen:
            'Die App fragt, wo ich bin. Im Betrieb erkennt das MCI-Netz den Standort selbst, hier ist er simuliert. Wer vor Ort ist, darf kurzfristig buchen. Wer zu Hause sitzt, braucht eine Stunde Vorlauf. So bucht niemand von daheim einen Raum für jetzt.',
        },
      ],
    },
    {
      id: 'B',
      titel: 'Raumliste, Ampel, Stundenskala, Filter',
      dauer: 70,
      wo: 'Tab 1 (Lena)',
      schritte: [
        {
          klick: 'Nur zeigen: Zahl oben, Zeile „I-1.10 Fokus“ (rot), Zeile „I-0.12 Besprechung“ (blauer Block ab 10:30).',
          sehen:
            'Oben „… von 15 Räumen sind jetzt frei“. Jede Zeile: Raum, Plätze, Gehzeit, daneben der Status mit Symbol und Wort, rechts die Tagesleiste mit Stundenskala und der Linie „Jetzt“.',
          sagen:
            'Auf einen Blick: so viele Räume sind jetzt frei. Jede Zeile ist ein Raum. Der Status steht als Wort und Symbol da, nicht nur als Farbe. Rechts der ganze Tag als Leiste: Rot ist belegt, gelb schraffiert ist reserviert, blau ist meine eigene Buchung, die Linie zeigt jetzt.',
        },
        {
          klick: 'Links im Filter Gebäude „MCI I“ wählen, bei Ausstattung „Beamer“ anklicken.',
          sehen: 'Es bleiben zwei Räume: „I-1.04 Meeting“ und „I-2.01 Konferenz“. Die Zahl oben ändert sich sofort.',
          sagen:
            'Ich brauche einen Raum im MCI I mit Beamer. Der Filter wirkt sofort, ohne Suchknopf. Zwei Räume passen.',
        },
      ],
    },
    {
      id: 'C',
      titel: 'Buchen, Konflikt, Alternativen',
      dauer: 90,
      wo: 'Tab 1 (Lena)',
      schritte: [
        {
          klick: 'Zeile „I-1.04 Meeting“ anklicken, auf der Raumseite „Jetzt buchen“.',
          sehen:
            'Die Raumseite mit Plätzen, Ausstattung, Gehzeit, „Zutritt per PIN“ und Wochenplan. Dann der Dialog „Raum buchen“ mit einem Zeitvorschlag ab der nächsten Viertelstunde.',
          sagen:
            'Schritt eins: der Raum. Schritt zwei: die Zeit. Die App schlägt die nächste mögliche Viertelstunde vor, weil ich im Gebäude bin. Hier ließe sich die Buchung auch jede Woche wiederholen, das ist die Serie für Lehrveranstaltungen.',
        },
        {
          klick: 'Im Feld „Beginn“ 11:30 eintippen (das Ende springt auf 12:30).',
          sehen:
            'Gelber Hinweis „Reserviert: Zu dieser Zeit ist der Raum schon gebucht: 11:30 bis 13:30“. Darunter „Andere Möglichkeiten“ in drei Gruppen: andere Zeit im gleichen Raum, anderer Raum zur gleichen Zeit, größerer Raum.',
          sagen:
            'Ich möchte den Raum aber erst um halb zwölf. Da ist er schon gebucht. Die App sagt das, bevor ich abschicke, und macht gleich Vorschläge: eine andere Zeit im selben Raum, ein ähnlicher Raum zur selben Zeit oder ein größerer. Vorgeschlagen wird nur, was ich wirklich buchen darf.',
        },
        {
          klick: 'Beim ersten Vorschlag unter „Andere Zeit, gleicher Raum“ auf „Übernehmen“, dann „Buchen“.',
          sehen:
            '„Buchung bestätigt“ mit Tag, Zeit und Raum, darunter groß der 6-stellige PIN und das Check-in-Fenster. Unten der Hinweis „PIN … für Raum I-1.04 an Tür-System übergeben (Simulation)“.',
          sagen:
            'Schritt drei: bestätigen. Sofort sehe ich meinen Zugang: einen PIN nur für mich und nur für diese Buchung. Das System hat ihn im selben Moment an das Türsystem übergeben. Auch wenn zwei Personen gleichzeitig buchen, bekommt nur eine den Raum, das garantiert die Datenbank.',
        },
        { klick: '„Zu meinen Buchungen“ klicken.', sehen: 'Die Seite „Meine Buchungen“, Reiter „Kommend“.', sagen: '' },
      ],
    },
    {
      id: 'D',
      titel: 'Meine Buchungen: PIN, Serie, Glocke',
      dauer: 80,
      wo: 'Tab 1 (Lena)',
      schritte: [
        {
          klick: 'Nur zeigen: oberste Karte „Heute 10:30 bis 11:30, I-0.12 Besprechung“.',
          sehen: 'Karte mit „PIN für die Tür“, „Reserviert“, „Check-in 10:30 bis 10:35“, „Zum Kalender hinzufügen“ und „Stornieren“.',
          sagen:
            'Hier steht alles, was ich gebucht habe. Diese Buchung beginnt gleich um halb elf. Ich sehe den PIN, und wann ich einchecken muss: in den ersten fünf Minuten. Den PIN sieht nur die buchende Person, nicht einmal die Verwaltung.',
        },
        {
          klick: 'Nach unten scrollen bis zur Karte mit dem Schild „Serie: jede Woche“ (Dienstag, I-2.01 Konferenz).',
          sehen: 'Karte „Di., 8. Dez., 10:00 bis 11:30, I-2.01 Konferenz, Serie jede Woche, Termin 6 von 12“. Ganz oben der Satz zur Serien-Regel.',
          sagen:
            'Lena hat ihre Lehrveranstaltung als Serie gebucht, jeden Dienstag. Damit eine vergessene Serie den Raum nicht ein ganzes Semester blockiert, gilt: Wer zweimal hintereinander nicht eincheckt, verliert die restlichen Termine.',
        },
        {
          klick: 'Oben rechts auf die Glocke klicken, danach mit Escape schließen.',
          sehen: 'Liste der Hinweise, zuoberst „Deine Buchung beginnt um 10:30“, darunter ältere wie „Buchung freigegeben“.',
          sagen:
            'Die App erinnert fünf Minuten vor Beginn und noch einmal kurz vor Ablauf der Frist, auf Wunsch als Mitteilung aufs Handy. E-Mails verschickt sie bewusst nicht: Eine Erinnerung fünf Minuten vorher liest man am Handy, nicht im Postfach.',
        },
      ],
    },
    {
      id: 'E',
      titel: 'Studentin: nur freigegebene Räume',
      dauer: 40,
      wo: 'Tab 3 (Sara)',
      schritte: [
        {
          klick: 'Zu Tab 3 wechseln. Nur zeigen: Zahl oben.',
          sehen: '„… von 8 Räumen sind jetzt frei“ statt 15. Räume wie „I-1.04 Meeting“ oder „I-2.01 Konferenz“ fehlen.',
          sagen:
            'Das ist dieselbe App für Sara, eine Studentin. Sie sieht 8 statt 15 Räume: nur die, die die Verwaltung für Studierende freigegeben hat. Buchen, Check-in und alle Regeln sind gleich, nur Serien gibt es für Studierende nicht.',
        },
      ],
    },
    {
      id: 'F',
      titel: 'Verwaltung: Statistik',
      dauer: 75,
      wo: 'Tab 2 (Admin)',
      schritte: [
        {
          klick: 'Zu Tab 2 wechseln, oben auf „Statistik“.',
          sehen: 'Kennzahlen: Auslastung, Gebucht, Buchungen, Ø Dauer, Ghost-Rate. Zeitraum „Semester“ ist vorgewählt.',
          sagen:
            'Jetzt die Sicht der Verwaltung. Die Zahlen kommen aus vier Wochen Testdaten. Die wichtigste Kennzahl ist die Ghost-Rate: der Anteil der Buchungen, bei denen niemand eingecheckt hat. Genau diese Räume gibt die App nach fünf Minuten wieder frei.',
        },
        {
          klick: 'Nach unten scrollen: „Auslastung pro Raum“, „Stoßzeiten“, „Top und Flop“.',
          sehen: 'Balken je Raum, eine Tabelle Wochentag mal Uhrzeit, die fünf meist und am wenigsten genutzten Räume. Oben rechts „CSV herunterladen“.',
          sagen:
            'Damit sieht das MCI, welche Räume gefragt sind, wann die Stoßzeiten liegen und wo Räume fehlen oder leer stehen. Alles lässt sich für Excel herunterladen. Die Statistik zählt nur Summen, keine Namen.',
        },
      ],
    },
    {
      id: 'G',
      titel: 'Check-in am Türsystem (Simulator)',
      dauer: 70,
      wo: 'Tab 2 (Admin)',
      uhr: true,
      schritte: [
        {
          klick: 'Oben „Verwaltung“, dann „Türsystem-Simulator“. Raum „I-0.12 Besprechung“ ist vorgewählt.',
          sehen: 'Schild „Simulation ohne echtes Türsystem“, Auswahl „Raum“, Feld „PIN“, Knopf „An Tür eingeben“, darunter das Ereignislog des Raums.',
          sagen:
            'Ein echtes Türsystem ist in diesem Projekt nicht angebunden. Diese Seite spielt das Tastenfeld an der Tür nach. Sie nutzt dieselbe Schnittstelle, über die später ein echtes Türsystem den Zutritt meldet.',
        },
        {
          klick: 'Lenas PIN für I-0.12 eintippen (vom Zettel), „An Tür eingeben“.',
          sehen: '„Tür geöffnet, eingecheckt“ mit dem Satz „Lena Lehrende ist um … an der Tür eingecheckt“. Im Ereignislog darunter neue Zeilen für Tür, Licht und Lüftung.',
          sagen:
            'Lena steht vor der Tür und tippt ihren PIN. Die Tür geht auf, und damit ist sie eingecheckt, ohne das Handy in die Hand zu nehmen. Im selben Moment schaltet das System Licht und Lüftung ein. Jeder Befehl steht im Ereignislog.',
        },
      ],
    },
    {
      id: 'H',
      titel: 'Belegt, Geräte, Ereignislog',
      dauer: 75,
      wo: 'Tab 1 (Lena), dann Tab 2 (Admin)',
      schritte: [
        {
          klick: 'Zu Tab 1 wechseln, oben auf „Räume“, Filter mit „Filter zurücksetzen“ leeren.',
          sehen: '„I-0.12 Besprechung“ steht jetzt auf „Belegt bis 11:30“, rot, für alle sichtbar.',
          sagen: 'Zurück bei Lena. Ihr Raum steht jetzt für alle auf Belegt. Die Liste aktualisiert sich von selbst.',
        },
        {
          klick: '„Meine Buchungen“, Reiter „Aktuell“. Bei „Geräte im Raum“ den Schalter „Lüftung“ umlegen (und „Licht“, falls ein Schalter dabeisteht).',
          sehen: 'Karte „eingecheckt seit …“, darunter „Geräte im Raum“: Tür entriegelt, Licht an, Lüftung mit Schalter. Ganz unten „Auschecken“.',
          sagen:
            'Während ihrer Buchung kann Lena Licht und Lüftung selbst schalten. Am Ende schaltet das System alles aus, die Lüftung läuft zehn Minuten nach. Ist sie früher fertig, tippt sie auf Auschecken, und der Raum ist sofort wieder frei.',
        },
        {
          klick: 'Zu Tab 2 wechseln (Türsystem-Simulator), Seite neu laden.',
          sehen: 'Im Ereignislog steht der neue Befehl mit dem Auslöser „Person“ statt „System“.',
          sagen:
            'Die Verwaltung sieht im Ereignislog, wer was geschaltet hat: das System oder eine Person. Heute ist das eine Simulation. Für echtes Licht gibt es schon einen Adapter für KNX, den Standard in der Gebäudetechnik.',
        },
      ],
    },
    {
      id: 'J',
      titel: 'Handy und installierte App',
      dauer: 45,
      wo: 'Fenster 2 (schmal, Lena)',
      schritte: [
        {
          klick: 'Das schmale Browserfenster nach vorne holen. Unten zwischen „Räume“ und „Buchungen“ wechseln.',
          sehen: 'Dieselbe App in Handybreite: Leiste unten mit „Räume“ und „Buchungen“, „Filter“ als Knopf, große Schrift.',
          sagen:
            'Zum Schluss dieselbe App am Handy. Für diese Breite haben wir sie zuerst gebaut. Sie kommt ohne App Store aus: Man öffnet den Link und legt die App auf den Startbildschirm. Dann meldet sie sich auch, wenn sie geschlossen ist.',
        },
      ],
    },
  ],
};

/** Mögliche Fragen mit kurzer Antwort (aus docs/so-funktioniert-es.md und CLAUDE.md). */
const FRAGEN = [
  [
    'Der Knopf in der App beweist doch nicht, dass jemand im Raum ist?',
    'Stimmt. Sein Zweck ist nicht Kontrolle, sondern Räume freizugeben, die niemand braucht. In digitalen Räumen ist die PIN-Eingabe an der Tür der Check-in. QR-Code, NFC und Bewegungsmelder haben wir geprüft und verworfen (Pflegeaufwand, nur Android, keine Zuordnung zur Person).',
  ],
  [
    'Warum 5 Minuten für den Check-in?',
    'Vorgabe des Auftraggebers. Üblich sind 10 bis 15 Minuten. Der Wert ist eine Einstellung, wie alle Limits.',
  ],
  [
    'Wie erkennt das System, ob jemand vor Ort ist?',
    'Im Prototyp simuliert: Man wählt den Standort. Im Betrieb würde der Server die Netzwerkadresse mit den IP-Bereichen der Gebäude vergleichen. Ohne Angabe gilt immer „nicht im MCI-Netz“.',
  ],
  [
    'Was passiert, wenn zwei Personen gleichzeitig buchen?',
    'Die Datenbank lässt nur eine Buchung zu (Exclusion Constraint). Die andere Person bekommt Vorschläge statt einer Fehlermeldung.',
  ],
  [
    'Warum eine eigene Anmeldung und nicht das MCI-Konto?',
    'Für den Prototyp hatten wir keinen Zugang zum MCI-Login. Das Datenmodell hat dafür schon ein Feld; die Anbindung ist der erste Punkt im Ausblick.',
  ],
  [
    'Wer sieht den PIN?',
    'Nur die buchende Person. PIN und Boxcode sind verschlüsselt gespeichert, auch Admins sehen sie nicht. Der PIN gilt nur während der eigenen Buchung.',
  ],
  [
    'Was kann die App noch nicht?',
    'Feiertage und Schließtage, MCI-Login, Gruppen, echte Türen. Der Standort ist simuliert. Das steht so auch im Bericht.',
  ],
  [
    'Habt ihr die App mit echten Nutzern getestet?',
    'Vorbereitet ist ein Test mit 10 Aufgaben und dem SUS-Fragebogen, einen Pilotlauf haben wir selbst durchgespielt. Der Test mit Testpersonen steht noch aus, deshalb nennen wir heute keine Zahl dazu.',
  ],
  [
    'Wie belastbar ist die Zahl aus dem Lasttest?',
    'Sie zeigt, dass schon eine kleine Testumgebung (eine Instanz, 5 CPU-Kerne, 4,8 GB RAM) weit mehr trägt, als das MCI braucht. Die Netzlaufzeit ist nicht enthalten, mehrere Instanzen sind nicht gemessen (Reservefolie 14).',
  ],
  [
    'Was passiert, wenn der Hintergrundprozess ausfällt?',
    'Die Ampel stimmt trotzdem, weil sie berechnet wird. Die Freigabe holt der Prozess beim nächsten Lauf nach.',
  ],
];

/** Regeln für die Reservefolie und das Dokument (Werte aus CLAUDE.md, Konfigurationsparameter). */
const REGELN = [
  ['Check-in-Frist', '5 Minuten ab Beginn', 'Vorgabe des Auftraggebers'],
  ['Längste Buchung', '4 Stunden', 'niemand blockiert einen Raum den ganzen Tag'],
  ['Vorlauf', 'höchstens 30 Tage', 'keine Räume auf Vorrat'],
  ['Gleichzeitig', '2 Buchungen zur selben Zeit', 'niemand hält Räume „zur Sicherheit“'],
  ['Kurzfristig', 'vor Ort: Gehzeit, sonst 60 Minuten', 'niemand bucht von zu Hause für „jetzt“'],
  ['Serie', 'wöchentlich oder 14-tägig, bis 16 Wochen', 'für Lehrveranstaltungen'],
];

const GRENZEN = [
  'Feiertage und Schließtage kennt die App nicht.',
  'Der Standort ist simuliert, im Betrieb käme er aus dem MCI-Netz.',
  'Anmeldung mit eigenem Konto, noch kein MCI-Login.',
  'Keine Gruppen: Nur die buchende Person hat den Zutritt.',
  'Türen und Geräte sind simuliert; für Licht gibt es einen KNX-Adapter.',
];

function mmss(sekunden) {
  const m = Math.floor(sekunden / 60);
  const s = sekunden % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Folien mit Beginn und Ende in Sekunden ab Start der Präsentation. */
function zeitplan() {
  let t = 0;
  return FOLIEN.map((f) => {
    const von = t;
    t += f.sekunden;
    return { ...f, von, bis: t };
  });
}

module.exports = {
  TEILE,
  FOLIEN,
  DEMO,
  FRAGEN,
  REGELN,
  GRENZEN,
  LASTTEST,
  mmss,
  zeitplan,
};
