# ADR-018: Kalender-Abo über einen geheimen Link statt Anmeldung

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 07.11.2026
- **Story:** INT-41 (ICS-Kalenderexport für Buchungen)
- **Entschieden von:** Vorschlag aus Julians Sitzung („Annahme der KI, im Review bestätigen“)

## Kontext

Linear INT-41 verlangt `GET /api/v1/bookings/{id}.ics` und `GET /api/v1/bookings/me.ics` „(Token-Link)“.
Eine einzelne Datei lädt die App mit dem Bearer-Token wie jede andere Anfrage. Ein Abo holt aber die
Kalender-App selbst ab, immer wieder und ohne die App: Outlook, Google und Apple Kalender können keinen
`Authorization`-Kopf schicken. Google und Outlook im Web holen das Abo zudem von ihren eigenen Servern.
Bisher ist außer Login, Health, API-Doku und der Türanzeige (ADR-014) nichts ohne Token erreichbar.

## Entscheidung

Jede Person kann sich unter „Meine Buchungen“ einen persönlichen Link erstellen
(`POST /api/v1/me/calendar-feed`), ersetzen (derselbe Aufruf) und löschen (`DELETE`); `GET` sagt nur, ob es
einen gibt. Der Link enthält einen Schlüssel aus 32 Zufallsbyte (`SecureRandom`, Base64url, 43 Zeichen):
`/api/v1/bookings/me.ics?token=…`. Gespeichert wird nur sein SHA-256-Hash in `calendar_feed` (V7, eine Zeile
pro Person); deshalb zeigt die App den Link nur einmal. Gesucht wird über den Hash (eindeutiger Index). Ein
Zeitunterschied beim Vergleich verrät dabei höchstens etwas über den Hash, nicht über den Schlüssel: Der Schutz
sind die 256 Bit Zufall, nicht ein Vergleich in konstanter Zeit (`MessageDigest.isEqual` danach prüft nur
noch einmal denselben Hash). Den Abruf merkt sich ein gezieltes `UPDATE … SET last_used_at … WHERE id = ? AND
token_hash = ?`; ist der Hash inzwischen ersetzt, ändert es nichts, und der Abruf gilt nicht. Ein Abruf schreibt
also nie den alten Hash über einen neuen Link (Prüfung 07.11.: vorher schrieb Hibernate die ganze gelesene Zeile
zurück, ein Abruf während „Neuen Link erstellen“ machte den alten Link wieder gültig). `SecurityConfig` erlaubt
ohne JWT nur `GET` und `HEAD /api/v1/bookings/me.ics`; der Schlüssel öffnet nur dieses Abo und nichts sonst. Ein
ungültiger, ersetzter oder gelöschter Schlüssel ergibt 404, ebenso ein deaktiviertes Konto: Dessen Zeile bleibt
stehen, nach dem Reaktivieren gilt der Link wieder (offene Frage unten). Kein Termin enthält PIN oder Boxcode. Die
UID der Termine (`buchung-42@raumbuchung.mci.edu`) hängt nicht an `APP_PUBLIC_URL`, damit ein Umzug der Adresse
die Termine im Abo nicht löscht und neu anlegt.

## Alternativen

| Alternative                                  | Warum nicht                                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Nur Einzeldateien, kein Abo                  | Einschätzung: Stornos und Freigaben kämen nie im Kalender an; die Datei ist ein fester Stand.                 |
| JWT im Link                                  | Gilt nur 12 Stunden (`app.jwt.expiration-minutes`) und öffnet die ganze API; Widerruf gibt es nicht.          |
| Schlüssel im Klartext speichern              | Wer die Datenbank liest, könnte jedes Abo abrufen; mit Hash geht das nicht.                                   |
| Schlüssel im Pfad statt in der Query         | Einschätzung: gleich geheim; die Query war im Kriterium vorgegeben. Beides landet in Zugriffslogs von Proxys. |
| Zugang zum Kalender des MCI (Exchange/Graph) | Ausblick laut CLAUDE.md („Outlook-/Google-Kalender-Sync“); braucht SSO und Rechte beim MCI.                   |

## Konsequenzen

- **Positiv:** Abos funktionieren in allen drei Kalendern ohne Konto beim Kalenderdienst und ohne Einstellung
  beim MCI; ein Link lässt sich jederzeit ersetzen oder löschen.
- **Negativ:** Wer den Link kennt, sieht die Buchungen der Person (Raum, Zeit, Zugangsart), bis er ersetzt
  ist. Der Schlüssel steht in der Adresse und damit in Zugriffslogs von Proxys und im Verlauf der
  Kalenderdienste (das nginx des Frontends schreibt ihn nicht ins Log). Google und Outlook im Web brauchen
  eine öffentlich erreichbare Adresse (`APP_PUBLIC_URL`). Keine Ratenbegrenzung (bei 256 Bit nicht nötig).
- **Umgesetzt:** `booking/CalendarController`, `CalendarFeedService`, `CalendarFeed`, `BookingCalendar`,
  `IcsWriter`, `config/SecurityConfig`, `db/migration/V7__calendar_feed.sql`, `frontend/nginx.conf`;
  Frontend `booking/CalendarSubscription.tsx`.
- **Offen:** Bestätigung im Team; ob das Abo bei einem Passwortwechsel (INT-14) erlöschen soll und ob ein
  deaktiviertes Konto sein Abo verliert (Zeile löschen beim Deaktivieren in INT-14) statt es nur ruhen zu lassen.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- Linear [INT-41](https://linear.app/integratives-gesamtprojekt/issue/INT-41), Akzeptanzkriterien
- [CLAUDE.md](../../CLAUDE.md), „Funktionsumfang nach Priorität“ (Should: ICS-Export), „Offene Fragen“
- [TASKS.md](../../TASKS.md), INT-41; [SESSIONS.md](../../SESSIONS.md), Eintrag 2026-11-07 · Julian
- [ADR-014](adr-014-oeffentliche-tueranzeige.md) (anderer öffentlicher Endpunkt)
- Code: `backend/src/main/java/at/mci/meetingroombooking/booking/CalendarFeedService.java`
