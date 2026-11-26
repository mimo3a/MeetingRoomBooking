# Usability-Test: Leitfaden (INT-47)

Ziel: Finden Leute, die die App nie gesehen haben, ohne Hilfe einen Raum, buchen ihn, kommen
hinein und werden ihn wieder los? Ergebnis ist ein SUS-Wert (System Usability Scale) und eine
Liste von Stellen, an denen jemand hängen geblieben ist. Beides kommt in die Präsentation
(Kriterium „Benutzerfreundlichkeit“) und in den Bericht.

- **Wer:** 3 bis 5 Kommilitoninnen und Kommilitonen, die nicht im Projekt sind und die App
  noch nie gesehen haben.
- **Dauer:** ca. 20 Minuten pro Person (5 Einführung, 12 Aufgaben, 3 Fragebogen).
- **Rollen im Team:** eine Person leitet (liest vor, hilft nur, wenn jemand ganz feststeckt),
  eine Person protokolliert (Vorlage `protokoll-vorlage.md`).
- **Gerät:** Mindestens zwei Personen am Handy (die App ist mobile-first), die anderen am Laptop.
  Im Protokoll notieren, welches Gerät.

## Vorbereitung (Testleitung, vor jeder Sitzung)

1. Stack mit frischen Daten starten: `docker compose down -v && docker compose up --build`
   (`-v` löscht die lokale Datenbank; danach Seed-Daten, Passwort `demo1234`, siehe README). Am Handy die Adresse des Laptops im WLAN
   verwenden, z. B. `http://192.168.x.y:5173`.
2. Als Admin unter Verwaltung → Nutzer pro Testperson ein **frisches Konto** anlegen (Rolle
   Mitarbeitende, z. B. `test1@demo.mci.local`, Passwort mit mindestens 10 Zeichen, auf ein
   Kärtchen schreiben). Nicht `lena@…` nehmen: Die Seed-Daten geben Lena schon Buchungen, das
   verwirrt („Das habe ich nicht gebucht“).
3. Als **Max** (`max@demo.mci.local`) eine Buchung für **morgen 10:00–11:00 in I-1.04** anlegen.
   Daran stößt Aufgabe 5. (Freitag gibt es dort sonst nichts; an einem Wochenende ein anderes
   Datum nehmen, an dem MCI I offen ist.)
4. Browser der Testperson: abgemeldet, privates Fenster, Benachrichtigungen erlaubt lassen.
5. Stoppuhr und Protokoll bereit.
6. Aufgabe 7 braucht eine Buchung, die gerade beginnt. Eine Spontanbuchung beginnt zur nächsten
   vollen Viertelstunde nach „jetzt + Gehzeit“, also bis zu 19 Minuten später. Die Sitzung so
   legen, dass Aufgabe 3 kurz vor einer Viertelstunde fällt (z. B. 10:52 → Beginn 11:00), oder
   Aufgabe 7 ans Ende stellen.

## Einführung (vorlesen)

> Danke, dass du mitmachst. Wir testen die App, nicht dich: Wenn etwas nicht klappt, liegt es an
> uns. Bitte sag laut, was du denkst, suchst und erwartest, auch wenn es dir banal vorkommt. Ich
> darf dir während der Aufgaben kaum helfen; am Ende kannst du alles fragen. Die App ist ein
> Buchungssystem für Besprechungsräume am MCI. Stell dir vor, du arbeitest als Lehrende am MCI.

## Aufgaben (einzeln vorlesen oder als Kärtchen geben)

Pro Aufgabe notieren: geschafft ohne Hilfe / mit Hilfe / nicht geschafft, Zeit, Umwege, Zitate.

| Nr. | Aufgabe (so vorlesen) | Erfolgreich, wenn |
|---|---|---|
| 1 | „Melde dich mit den Daten auf dem Kärtchen an. Du sitzt gerade im Gebäude MCI I.“ | angemeldet, Standort „im Netz von MCI I“ gewählt |
| 2 | „Du brauchst jetzt gleich einen Raum für 6 Personen mit Beamer im MCI I. Finde einen.“ | Filter (Plätze, Ausstattung, Gebäude) benutzt oder passenden Raum in der Liste gefunden |
| 3 | „Buche ihn ab sofort für 30 Minuten.“ | Buchung bestätigt |
| 4 | „Wie kommst du in den Raum hinein? Zeig mir, wo das steht.“ | PIN bzw. Hinweis zum Zugang gefunden (Bestätigung oder „Meine Buchungen“) |
| 5 | „Für morgen von 10 bis 11 Uhr brauchst du den Raum I-1.04. Buche ihn.“ | Konflikt erkannt und eine Alternative gebucht (oder bewusst abgebrochen) |
| 6 | „Du hältst jeden Dienstag von 14 bis 15 Uhr eine Sprechstunde, bis Weihnachten. Reserviere dafür einen Raum.“ | Serie „Jede Woche“ angelegt |
| 7 | „Deine Buchung von vorhin beginnt jetzt. Zeig, dass du da bist.“ (erst, wenn der Beginn erreicht ist) | eingecheckt |
| 8 | „Das Meeting ist früher aus. Gib den Raum frei.“ | ausgecheckt |
| 9 | „Die Buchung morgen brauchst du doch nicht. Mach sie rückgängig.“ | storniert |
| 10 | „Du willst deine Buchungen in deinem Kalender (Outlook/Google) sehen. Wie geht das?“ | „Zum Kalender hinzufügen“ oder Kalender-Abo gefunden |

Optional, wenn Zeit bleibt (Rolle Student, `sara@demo.mci.local`): „Finde einen Raum für eine
Lerngruppe heute Nachmittag.“ Beobachten: Fällt auf, dass Studierende nur freigegebene Räume sehen?

## Fragebogen (direkt nach den Aufgaben)

Die Testperson füllt die 10 SUS-Aussagen allein aus (`sus-fragebogen.md`, ausdrucken oder
als Formular). Danach drei offene Fragen mündlich:

1. Was hat dich am meisten gestört oder verwirrt?
2. Was hat dir gefallen?
3. Würdest du die App statt einer E-Mail an die Raumverwaltung benutzen? Warum (nicht)?

## Auswertung

- SUS pro Person: ungerade Aussagen (1, 3, 5, 7, 9) Antwort − 1, gerade (2, 4, 6, 8, 10)
  5 − Antwort, Summe × 2,5 → 0 bis 100. Mittelwert über alle Personen. Einordnung: ab 68
  überdurchschnittlich, ab etwa 80 gut. Tabelle in `auswertung.md`.
- Erfolgsquote pro Aufgabe (ohne Hilfe / mit Hilfe / nicht geschafft) und Median der Zeit.
- Probleme nach Schwere: **kritisch** (Aufgabe nicht geschafft), **mittel** (nur mit Umweg oder
  Hilfe), **gering** (Zögern, Kommentar). Jedes kritische oder mittlere Problem bekommt eine
  Story in Linear oder eine bewusste Entscheidung „so lassen, weil …“.
- Ehrlich bleiben: 3–5 Personen geben Hinweise, keine Statistik. So auch in Präsentation und
  Bericht formulieren.
