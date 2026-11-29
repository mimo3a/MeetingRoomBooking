# Usability-Test: Auswertung (INT-47)

## Teilnehmende

| Nr. | Datum | Gerät | SUS | Aufgaben ohne Hilfe | Bemerkung |
|---|---|---|---|---|---|
| P1 | | | | / 10 | |
| P2 | | | | / 10 | |
| P3 | | | | / 10 | |
| P4 | | | | / 10 | |
| P5 | | | | / 10 | |
| **Mittel** | | | | | |

SUS pro Person: (Antwort 1 − 1) + (5 − Antwort 2) + (Antwort 3 − 1) + … + (5 − Antwort 10), mal 2,5.

## Pilotlauf 26.11.2026 (kein Teilnehmer, keine SUS-Werte)

Bevor echte Personen testen, hat Maksym mit KI-Unterstützung (Claude Code im Browser-Pane)
den Leitfaden einmal durchgespielt: echter Stack (Docker Compose, frische Seed-Daten),
Handy-Ansicht 375 px, Konto Lena, Standort „im Netz von MCI I“. Zweck: prüfen, ob die Aufgaben
lösbar und eindeutig sind, und offensichtliche Hürden vorab finden. Das ersetzt den Test mit
Menschen nicht: Wer das Projekt kennt, findet Wege, die Neulinge nicht finden. Deshalb hier
keine Erfolgsquote und kein SUS-Wert.

| Nr. | Lösbar? | Beobachtung |
|---|---|---|
| 1 Anmelden, Standort | ja | Standort-Dialog kommt nach dem Anmelden von selbst. „Gehzeit als Vorlauf“ ist Fachsprache. Die Balken unter der Uhr auf der Anmeldeseite erklärt nichts. |
| 2 Raum finden | ja, über „Filter“ | Ausstattung (Beamer) steht nicht auf den Karten der Liste, nur im Filter und auf der Raumseite. Aktive Filter zeigt die Liste nur als Zahl am Knopf. Beim Antippen von „Beamer“ springt „Whiteboard“ in die nächste Zeile. |
| 3 Buchen 30 Min | ja | „Jetzt buchen“ schlägt um 09:43 den Beginn 10:00 vor (15-Minuten-Raster + 4 Min Gehzeit). Wer „jetzt“ liest, erwartet sofort. |
| 4 Zutritt finden | ja, sofort | PIN, Check-in-Fenster und Freigabezeit stehen groß in der Bestätigung und unter „Meine Buchungen“. |
| 5 Konflikt, Alternative | ja, mit Scrollen | Der Zeitplan zeigt die Reservierung schon vorher (gut). Ein Tipp auf den belegten Block tut nichts. Mit belegter Zeit im Dialog steht der Hinweis „Reserviert“ samt Alternativen am Handy unterhalb des sichtbaren Bereichs, unter der Erklärung zum Standort; „Buchen“ bleibt aktiv. „Übernehmen“ trägt die Alternative ein, gebucht wird erst mit „Buchen“ (klar). |
| 6 Serie | ja | „Bis“ steht von selbst auf dem Maximum (16 Wochen, „16 Termine buchen“). Wer es nicht ändert, blockiert den Raum bis März, auch über Weihnachten. Vorschau der Termine und Hinweis zum Auto-Storno sind verständlich. |
| 7 Einchecken | ja, ein Tipp | Großer Check-in-Kasten mit Countdown oben auf der Raumliste. Nach dem Neuladen zeigte die Liste ca. 5 s nur Platzhalter. |
| 8 Auschecken | ja | Nach dem Check-in verschwindet der Kasten; Auschecken gibt es nur unter „Buchungen → Aktuell“, dort unter dem Gerätepanel (Scrollen). Rückfrage und Toast klar. |
| 9 Stornieren | ja | Rückfrage nennt Raum und Zeit, Toast „Buchung storniert“. |
| 10 Kalender | ja | „Zum Kalender hinzufügen“ auf jeder Karte, Kalender-Abo darunter erklärt. Download nicht ausgelöst (am iPhone nicht geprüft). |

Weitere Kleinigkeiten: Raumnamen brechen am Bindestrich um („in I-“ / „0.12 Besprechung“). Der
Abholhinweis der Seed-Schlüsselbox sagt „Code steht in der Buchung“, direkt neben dem Code.

### Hypothesen für den Test mit Menschen

Darauf beim Beobachten besonders achten (Protokoll, Spalte „Umwege“):

1. Aufgabe 5: Sieht die Person den Konflikt im Dialog, ohne zu scrollen? Tippt sie auf „Buchen“
   und wundert sich, dass nichts passiert?
2. Aufgabe 6: Ändert die Person „Bis“, oder bucht sie 16 Termine?
3. Aufgabe 3: Stört der spätere Beginn bei „Jetzt buchen“?
4. Aufgabe 8: Wo sucht die Person zuerst das Auschecken (Raumliste, Raumseite, Glocke)?

Bestätigen sich 1, 2 oder 4 bei mindestens zwei Personen, wird daraus je eine Story.

## Ergebnisse mit Teilnehmenden

(nach den Tests ausfüllen: Erfolgsquote je Aufgabe, Median der Zeit, Probleme nach Schwere,
Zitate, Entscheidungen „Story“ oder „so lassen, weil …“)
