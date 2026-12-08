# Abschlusspräsentation 04.12.2026 (INT-51)

Gruppe 3, Freitag, 4. Dezember 2026, 10:15 bis 10:40: höchstens 20 Minuten Präsentation mit
Live-Demo, danach 5 Minuten Fragen und 5 Minuten Benotung durch die anderen Gruppen. Bewertet
werden Umsetzbarkeit/Kosten, Benutzerfreundlichkeit und Skalierbarkeit, dazu Ablauf, Struktur,
Fokus, verständliche Sprache und Zeitmanagement.

| Datei | Inhalt |
|---|---|
| `MCI-Raumbuchung-Abschlusspraesentation.pptx` | 12 Folien und zwei Reservefolien für Fragen (Regeln und Grenzen, Lasttest im Detail), 16:9. Der Sprechtext steht je Folie in den Notizen. |
| `MCI-Raumbuchung-Abschlusspraesentation.pdf` | Dieselben Folien als PDF zum schnellen Ansehen (aus Keynote exportiert, nicht aus PowerPoint; nach Änderungen an der .pptx neu exportieren). |
| `MCI-Raumbuchung-Sprechtext.docx` | Zeitplan, Sprechtext je Folie, Demo-Skript Klick für Klick mit Vorbereitung und Uhr-Regel, Hilfe bei Pannen, kurze Antworten auf mögliche Fragen. |
| `quelle/` | Skripte, aus denen beide Dateien entstehen (siehe unten). |

## Zeiten

| Teil | Folien | geplant | abgestimmt |
|---|---|---|---|
| Einleitung und Ablauf | 1–2 | 0:50 | 1:00 |
| Für Käufer und Anwender: Problem, Funktionen, Kosten, Bedienung | 3–6 | 3:50 | 4:00 |
| Technik: Entscheidungen, Architektur, Ablauf, Skalierbarkeit | 7–10 | 3:50 | 4:00 |
| Fazit und Ausblick, mit QR-Code zur Testinstanz | 11 | 0:55 | 1:00 |
| Live-Demo auf https://mci-book.mg-srv-tst.de, mit Schluss zu den Fragen | 12 | 10:00 | 10:00 |
| **Summe** | | **19:25** | **20:00** |

Seit 02.12. (Wunsch Maksym) kommt das Fazit vor der Demo; die Demo steht am Ende und leitet mit
einem kurzen Schluss zu den Fragen über. Nach der Demo in PowerPoint „11“ und Enter tippen: Das Fazit
mit dem QR-Code steht dann während der Fragen.

35 Sekunden Reserve für Wechsel zwischen Folien und Browser. Die Zeiten je Folie stehen im
Sprechtext und in den Notizen der Folien; die Leiste unten auf jeder Folie zeigt, wo man im
Zeitplan sein soll.

## Was noch offen ist

- **Kein Platzhalter mehr.** Der Usability-Test mit Testpersonen (INT-47) hat noch nicht
  stattgefunden; die Folien nennen deshalb keine Zahl dazu, und der Platzhalter auf Folie 6 ist
  entfernt (29.11.). Für Fragen steht eine ehrliche Antwort im Sprechtext. Gibt es bis zum 04.12.
  echte Ergebnisse, kommt ein Satz auf Folie 6 dazu.
- Die Zahl aus dem Lasttest (INT-48, `docs/lasttest.md`) steht seit 29.11. auf Folie 10, im Fazit
  und im Sprechtext: 200 gleichzeitige Nutzer mit p95 = 6 ms und 0 % Fehlern, Grenze bei rund
  6.500 Nutzern. Folie 10 nennt dazu die Testumgebung mit ihrer Leistung (eine Backend-Instanz mit
  Datenbank in Docker, 5 CPU-Kerne und 4,8 GB RAM für alles), bewusst ohne Gerätenamen und nicht als
  „Server“. Ändert sich die Messung, `LASTTEST` in `quelle/inhalt.cjs` anpassen.
- **Demo einmal an einem Werktag durchspielen.** Am 29.11. (Sonntag, Gebäude geschlossen) waren der
  erfolgreiche Check-in am Türsystem-Simulator, das Gerätepanel und „Jetzt buchen“ nicht auslösbar.
  Was geprüft ist und was nicht, steht im Sprechtext unter „Was am 29.11. geprüft ist und was
  nicht“.
- **In PowerPoint öffnen und durchsehen.** Die Datei besteht die Prüfung des Formats und öffnet in
  PowerPoint; gerendert und angesehen wurden die Folien nur über Keynote.
- Die Testkonten der Testinstanz melden seit 29.11. mit einem Klick an, ohne Zugangspasswort
  (Entscheidung Maksym, damit das Publikum über den QR-Code auf der Fazit-Folie selbst testen kann).
  Es sind dieselben Konten wie in der Demo. Seit das Fazit vor der Demo steht (02.12.), ist der
  QR-Code schon vor der Demo zu sehen; der Sprechtext bittet deshalb, erst nach der Demo
  auszuprobieren, und die Pannenhilfe sagt, was zu tun ist, wenn jemand Lenas Ankerbuchung
  storniert.

## Gestaltung

Die Folien sprechen die Sprache der App statt der MCI-Vorlage: Titel, Demo und Fazit sehen aus wie
die Türanzeige („Belegt bis 10:40“, „Reserviert für 10 Minuten“, „Frei ab 10:40“), die Leiste unten
ist die Tagesleiste der Raumliste. Farbe steht nur für einen Status: grün frei oder günstig, gelb
schraffiert reserviert, rot belegt oder teuer. Schrift Arial, damit die Datei auf
jedem Rechner gleich aussieht. Architektur und Ablauf sind bewusst vereinfacht und als Formen
gezeichnet (in PowerPoint änderbar); die genauen Diagramme aus `docs/diagrams/` gehören in den
technischen Bericht, die Folien verweisen darauf.

## Ändern

Kleine Änderungen (Zahl einsetzen, Satz kürzen) direkt in PowerPoint und Word. Wer das tut, ändert
beide Dateien von Hand, die Skripte passen dann nicht mehr dazu.

Neu erzeugen aus `quelle/` (Texte in `inhalt.cjs`, Folien in `folien.cjs`, Dokument in
`sprechtext.cjs`). Die Pakete sind bewusst keine Abhängigkeit des Projekts, einmal außerhalb des
Repos installieren:

```bash
npm install --prefix <ordner> pptxgenjs docx sharp lucide-static qrcode
NODE_PATH=<ordner>/node_modules node docs/praesentation/quelle/folien.cjs docs/praesentation/MCI-Raumbuchung-Abschlusspraesentation.pptx
NODE_PATH=<ordner>/node_modules node docs/praesentation/quelle/sprechtext.cjs docs/praesentation/MCI-Raumbuchung-Sprechtext.docx
```

Ohne das zweite Argument von `folien.cjs` (Pfad zu einem `apply_theme.js`, das die Farben ins
Design der Datei schreibt) zeigt PowerPoint die Standardfarben von Office; die abgelegte Datei ist
mit Design erzeugt. Die Handybilder kommen aus `docs/manual/bilder/`. Die Reservefolie 14 braucht das
Diagramm `docs/lasttest/antwortzeit.png` (kommt mit INT-48 nach `main`; bis dahin den Pfad in der
Umgebungsvariable `LASTTEST_BILD` angeben, sonst entfällt die Folie mit einer Warnung).
