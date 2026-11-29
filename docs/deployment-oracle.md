# Öffentliche Testinstanz auf Oracle Cloud (INT-100)

Ziel: Die App läuft unter `https://<eure-testdomain>` für alle, die sie ausprobieren sollen (Team,
Testpersonen aus INT-47, Auftraggeber), auch am Handy als installierte App. Kosten: 0 €.

**Was dabei läuft:** eine virtuelle Maschine (VM) bei Oracle im kostenlosen „Always Free“-Kontingent
(ARM-Prozessor, 4 Kerne, 24 GB RAM). Darauf dasselbe `docker compose` wie lokal, davor Caddy. Caddy
holt das HTTPS-Zertifikat für die Domain automatisch und erneuert es selbst. HTTPS ist Pflicht: Ohne
HTTPS lässt sich die App nicht installieren, und es gibt keine Erinnerungen per Push.

**Bewusst so entschieden (26.11.):** Die Demo-Daten und Demo-Passwörter (`demo1234`, siehe README)
bleiben, damit sich alle schnell anmelden können. Deshalb nur Testdaten eintragen, nie echte
Personendaten. Jede Person kann auch als Admin Dinge ändern; zurücksetzen siehe Schritt 13.

**Vorher:** INT-98 (Prüfung des Push-Endpoints) muss auf `main` sein, bevor die Instanz öffentlich
ist.

Was du brauchst:

- eine Kreditkarte (Oracle prüft sie bei der Anmeldung, bucht aber nichts ab),
- Zugang zur DNS-Verwaltung der Testdomain,
- einen Gitea-Zugang (git.mci4me.at),
- ein Terminal am Mac.

Dauer: etwa 45 Minuten, davon rund 10 Minuten Warten auf den ersten Build.

Die Namen der Knöpfe in der Oracle-Konsole können je nach Sprache und Version leicht abweichen.
Unten steht jeweils der englische Name, die Konsole ist meist englisch.

---

## 1. Oracle-Konto anlegen

1. <https://signup.cloud.oracle.com> öffnen, Land und Namen eintragen, E-Mail bestätigen.
2. **Home Region** wählen, zum Beispiel *Germany Central (Frankfurt)* oder *Switzerland North
   (Zurich)*. **Sie lässt sich später nicht ändern**, und die kostenlose ARM-VM gibt es nur dort.
   Frankfurt ist oft voll (siehe Schritt 3); Zürich ist eine gute Alternative.
3. Adresse und Kreditkarte eintragen. Es gibt eine kurze Prüfbuchung, die zurückgebucht wird.
4. Nach ein paar Minuten ist das Konto bereit. Es bleibt im kostenlosen Modus, solange du nicht auf
   „Upgrade to Pay As You Go“ klickst. **Das nicht tun.**

## 2. SSH-Schlüssel am Mac erzeugen

Damit meldest du dich später an der VM an. Im Terminal am Mac:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/oracle_raumbuchung -C raumbuchung
```

Die Frage nach einer Passphrase kannst du mit Enter überspringen oder eine setzen. Den öffentlichen
Schlüssel brauchst du gleich; so zeigst du ihn an und kopierst ihn:

```bash
cat ~/.ssh/oracle_raumbuchung.pub | pbcopy
```

## 3. VM anlegen

In der Oracle-Konsole: Menü ☰ oben links → **Compute** → **Instances** → **Create instance**.

1. **Name:** `raumbuchung`.
2. **Image and shape** → **Edit**:
   - **Change image** → *Canonical Ubuntu* → Version **24.04** (nicht „Minimal“) → *Select image*.
   - **Change shape** → *Ampere* → **VM.Standard.A1.Flex** → **4 OCPUs** und **24 GB** Speicher →
     *Select shape*. Daneben steht „Always Free-eligible“.
3. **Networking:** *Create new virtual cloud network* und *Create new public subnet* lassen.
   **Assign a public IPv4 address** muss an sein.
4. **Add SSH keys** → *Paste public keys* → den Schlüssel aus Schritt 2 einfügen (Cmd+V).
5. **Boot volume:** Standard lassen (rund 47 GB; bis 200 GB sind kostenlos).
6. **Create**.

Nach 1 bis 2 Minuten steht die VM auf *Running*. Auf der Seite der Instanz steht unter **Instance
access** die **Public IP address**. Notiere sie, unten heißt sie `IP`.

**Fehler „Out of capacity for shape VM.Standard.A1.Flex“:** Die Region hat gerade keine freien
ARM-Rechner. Du kannst bei *Placement* eine andere *Availability domain* wählen, es mit 2 OCPUs und
12 GB versuchen (reicht auch) oder es ein paar Stunden später noch einmal probieren.

## 4. Ports 80 und 443 in Oracle freigeben

Oracle lässt von außen zuerst nur SSH (Port 22) durch.

1. Auf der Seite der Instanz unter **Primary VNIC** auf den Link bei **Subnet** klicken.
2. Links **Security Lists** → **Default Security List for …** öffnen.
3. **Add Ingress Rules**, zwei Regeln:
   - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port Range `80`
   - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port Range `443`
4. **Add Ingress Rules** bestätigen.

Postgres, Backend und Mailpit bekommen keine Freigabe; sie sind ohnehin nur intern erreichbar.

## 5. An der VM anmelden

```bash
ssh -i ~/.ssh/oracle_raumbuchung ubuntu@IP
```

`IP` durch die Adresse aus Schritt 3 ersetzen. Die Frage „Are you sure you want to continue
connecting?“ mit `yes` beantworten. Alle folgenden Befehle bis Schritt 11 laufen **auf der VM**.

## 6. Firewall der VM öffnen

Ubuntu-Images von Oracle haben eine eigene Firewall (iptables), die außer SSH alles blockiert. Die
Security List aus Schritt 4 reicht deshalb allein nicht.

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## 7. System aktualisieren und Docker installieren

```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit
```

Das Skript kommt von Docker selbst. Nach `exit` bist du wieder am Mac. Melde dich wie in Schritt 5
neu an, damit die Gruppe `docker` gilt, und prüfe:

```bash
docker compose version
```

Es muss mindestens Version 2.24.4 sein (für `!reset` in `deploy/oracle/compose.oracle.yml`).

## 8. Code holen

Für Gitea brauchst du ein Zugangstoken statt deines Passworts: in Gitea oben rechts auf dein Bild →
**Einstellungen** → **Anwendungen** → **Neuen Token erzeugen**, Name `oracle`, Berechtigung
*repository: Lesen*. Den Token einmal kopieren.

```bash
git clone https://git.mci4me.at/wj5336/MeetingRoomBooking.git
cd MeetingRoomBooking
```

Bei *Username* deinen Gitea-Namen eingeben, bei *Password* den Token.

## 9. Geheimnisse und Domain in `.env` eintragen

Die Datei `.env` liegt nur auf der VM und kommt nie ins Repo. Der folgende Block erzeugt alle
Geheimnisse zufällig. **Ersetze vorher `raum.example.org` durch deine Testdomain** und
`dein.name@example.org` durch eine E-Mail-Adresse des Teams (die Push-Dienste verlangen eine
Kontaktadresse).

```bash
cp .env.example .env
set_env() {
  if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi
}
set_env DOMAIN raum.example.org
set_env VAPID_SUBJECT mailto:dein.name@example.org
set_env SPRING_PROFILES_ACTIVE dev
set_env POSTGRES_PASSWORD "$(openssl rand -hex 24)"
set_env JWT_SECRET "$(openssl rand -hex 48)"
set_env APP_ENCRYPTION_KEY "$(openssl rand -base64 32)"
VAPID=$(docker run --rm node:22-alpine npx -y web-push generate-vapid-keys --json)
set_env VAPID_PUBLIC_KEY "$(echo "$VAPID" | python3 -c 'import json,sys; print(json.load(sys.stdin)["publicKey"])')"
set_env VAPID_PRIVATE_KEY "$(echo "$VAPID" | python3 -c 'import json,sys; print(json.load(sys.stdin)["privateKey"])')"
grep -E '^(DOMAIN|VAPID_SUBJECT|SPRING_PROFILES_ACTIVE)=' .env
```

Die letzte Zeile zeigt Domain, Kontaktadresse und Profil zur Kontrolle (die Geheimnisse nicht).

- `SPRING_PROFILES_ACTIVE=dev` legt beim ersten Start die Demo-Daten an (Gebäude, Räume, Testkonten).
- **`APP_ENCRYPTION_KEY` danach nie ändern:** Mit einem anderen Schlüssel sind gespeicherte PINs und
  Boxcodes nicht mehr lesbar.
- Sicherung: Den Inhalt von `.env` (`cat .env`) in einen Passwort-Manager kopieren, nicht in den
  Chat und nicht ins Repo.

## 10. Domain auf die VM zeigen lassen

In der DNS-Verwaltung deiner Testdomain (beim Anbieter, bei dem die Domain liegt) einen
**A-Eintrag** anlegen:

| Typ | Name | Wert | TTL |
|---|---|---|---|
| A | `raum` (für `raum.example.org`) oder `@` (für die Domain selbst) | `IP` aus Schritt 3 | 300 |

Prüfen, ob der Eintrag schon gilt (das kann ein paar Minuten dauern):

```bash
getent hosts raum.example.org
```

Erst weitermachen, wenn hier die `IP` steht. Sonst bekommt Caddy noch kein Zertifikat (es versucht es
aber später von selbst erneut).

## 11. Starten

Im Ordner `MeetingRoomBooking` auf der VM:

```bash
echo "alias dc='docker compose -f docker-compose.yml -f deploy/oracle/compose.oracle.yml'" >> ~/.bashrc
source ~/.bashrc
dc up -d --build
```

Der erste Build dauert rund 5 bis 10 Minuten. Danach:

```bash
dc ps
dc logs caddy | grep -i certificate
```

Bei `dc ps` sollen `backend`, `frontend` und `postgres` *healthy* sein. Bei Caddy soll „certificate
obtained successfully“ erscheinen.

## 12. Testen

1. `https://raum.example.org` im Browser öffnen: Schloss-Symbol, keine Warnung.
2. Anmelden mit `lena@demo.mci.local` / `demo1234` (Admin: `admin@demo.mci.local`).
3. Einen Raum buchen, einchecken, stornieren.
4. Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“ → App öffnen → Glocke →
   „Erinnerungen aktivieren“. Erinnerungen kommen am iPhone nur in der installierten App.
5. Unter „Buchungen“ das Kalender-Abo ansehen: Der Link muss mit `https://raum.example.org` beginnen.
6. Von außen dürfen nur 22, 80 und 443 offen sein. Am Mac prüfen, dass Backend und Datenbank zu sind
   (beide Befehle sollen nach ein paar Sekunden mit einem Fehler abbrechen):

   ```bash
   curl -m 5 http://IP:8080/actuator/health
   nc -z -w 5 IP 5432 && echo OFFEN || echo zu
   ```

Den Link `https://raum.example.org` und die Demo-Konten aus der README könnt ihr dann an alle
weitergeben.

## 13. Im Betrieb

Neue Version von `main` einspielen (auf der VM im Ordner `MeetingRoomBooking`):

```bash
git pull
dc up -d --build
```

Danach im Browser einmal neu laden: Der Service Worker liefert sonst kurz noch die alte Version.

Demo-Daten zurücksetzen (zum Beispiel vor einem Usability-Test oder der Präsentation). **Das löscht
alle Buchungen und Änderungen**, danach legt das Backend die Demo-Daten neu an:

```bash
dc down -v
dc up -d
```

Der Befehl `-v` löscht auch das gespeicherte Zertifikat; Caddy holt beim Start ein neues. Das ist
unproblematisch, aber nicht öfter als ein paar Mal pro Woche (Let's Encrypt begrenzt das).

Logs ansehen: `dc logs -f backend` (Strg+C beendet die Anzeige, nicht die App).

Nach dem Projekt (nach dem 18.12.): In der Oracle-Konsole die Instanz **Terminate**, damit keine
öffentliche Demo mit bekannten Passwörtern liegen bleibt.

## 14. Wenn etwas nicht geht

| Problem | Ursache und Lösung |
|---|---|
| Seite lädt nicht (Zeitüberschreitung) | Schritt 4 (Security List) oder Schritt 6 (iptables) fehlt. Mit `sudo iptables -L INPUT --line-numbers` prüfen, ob 80 und 443 vor der Zeile `REJECT` stehen. |
| Zertifikatswarnung oder `dc logs caddy` zeigt Fehler | DNS zeigt noch nicht auf die VM (Schritt 10). Warten, dann `dc restart caddy`. |
| `backend` wird nicht *healthy* | `dc logs backend` ansehen. Häufig: Wert in `.env` fehlt oder ist leer (Schritt 9). |
| „Erinnerungen aktivieren“ fehlt | Die Seite ist nicht über HTTPS geöffnet, oder am iPhone nicht als installierte App. |
| VM plötzlich gestoppt | Oracle stoppt kostenlose VMs, die eine Woche fast nichts tun. In der Konsole wieder **Start**; die Daten bleiben. Danach auf der VM `dc up -d`. |
| `!reset` unbekannt | Docker Compose zu alt, Schritt 7 wiederholen. |

## Notlösung ohne Server: Cloudflare Tunnel vom Laptop

Falls die VM am Präsentationstag nicht erreichbar ist: Mit einem kostenlosen Cloudflare-Konto und
`cloudflared` am Laptop wird der lokale Stack (`docker compose up`, Port 5173) unter eurer Domain
erreichbar, solange der Laptop läuft. Dafür muss die Domain bei Cloudflare verwaltet werden. Das ist
eine eigene Einrichtung und nicht Teil dieser Anleitung.
