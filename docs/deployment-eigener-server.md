# Testinstanz auf einem eigenen Server mit nginx (INT-100)

So läuft die öffentliche Testinstanz `https://mci-book.mg-srv-tst.de` (seit 27.11.2026): auf einem
eigenen Linux-Server, auf dem nginx schon Port 80/443 bedient und certbot die Zertifikate holt. Für
einen Server ohne nginx gibt es die Variante mit Caddy in [deployment-oracle.md](deployment-oracle.md).

**Zugang:** Nur die Person, der der Server gehört, hat SSH. Das Team und Testpersonen benutzen nur die
Website; Updates spielt die Serverbesitzerin oder der Serverbesitzer ein.

**Bewusst so entschieden:** Demo-Daten und Demo-Passwörter (`demo1234`, siehe README) bleiben, damit
sich alle schnell anmelden können. Nur Testdaten eintragen.

## Aufbau

```
Internet ──https──▶ nginx des Servers (443, Zertifikat von certbot)
                       │  nur für mci-book.mg-srv-tst.de
                       ▼
                127.0.0.1:8090  ──▶  Frontend-Container (nginx)  ──/api──▶  Backend  ──▶  PostgreSQL
```

- Nur das Frontend hört, und nur auf `127.0.0.1` (`deploy/nginx/compose.nginx.yml`). Postgres, Backend
  und Mailhog sind nur im Compose-Netz erreichbar.
- Andere Seiten auf demselben nginx bleiben unberührt: eigene Datei unter
  `/etc/nginx/sites-available/`, ohne `upstream`-Namen (`deploy/nginx/site.conf.example`).
- DNS: A-Eintrag `mci-book` → IP des Servers in Cloudflare, **Nur DNS** (graue Wolke). Das Zertifikat
  holt certbot direkt; mit Cloudflare-Proxy müsste SSL/TLS auf „Full (strict)“ stehen.

## Einrichten (einmal, als root auf dem Server)

Voraussetzungen: Docker mit Compose 2.24.4 oder neuer, nginx, certbot mit nginx-Plugin, Firewall
offen für 80 und 443.

1. **Code** nach `/opt/meetingroombooking` (zum Beispiel `git clone` mit einem Gitea-Token, oder vom
   Laptop: `git archive --format=tar HEAD | ssh root@SERVER 'tar -x -C /opt/meetingroombooking'`).
2. **`.env`** im Ordner anlegen, mit zufälligen Geheimnissen (Block wie in
   [deployment-oracle.md](deployment-oracle.md), Schritt 9), dazu:
   `DOMAIN=mci-book.mg-srv-tst.de`, `APP_LOCAL_PORT=8090` (ein freier Port auf dem Server),
   `VAPID_SUBJECT=https://mci-book.mg-srv-tst.de`, `SPRING_PROFILES_ACTIVE=dev`, `DEMO_TEST_DATA=true` (vier
   Wochen Verlauf, zwei Wochen voraus, Serien, weitere Testpersonen; INT-103). Danach
   `chmod 600 .env`. **`APP_ENCRYPTION_KEY` nie mehr ändern.**
3. **Starten:**

   ```bash
   cd /opt/meetingroombooking
   docker compose -p meetingroombooking -f docker-compose.yml -f deploy/nginx/compose.nginx.yml up -d --build
   ```

4. **nginx-Seite:**

   ```bash
   sed "s/DOMAIN/mci-book.mg-srv-tst.de/g" deploy/nginx/site.conf.example > /etc/nginx/sites-available/mci-book
   ln -s /etc/nginx/sites-available/mci-book /etc/nginx/sites-enabled/mci-book
   nginx -t && systemctl reload nginx
   ```

5. **Zertifikat** (sobald der DNS-Eintrag gilt):

   ```bash
   certbot --nginx -d mci-book.mg-srv-tst.de --non-interactive --redirect
   ```

   Die Erneuerung übernimmt der `certbot.timer`.

## Im Betrieb

Abkürzung für die folgenden Befehle (einmal in `~/.bashrc` eintragen):

```bash
alias mrb='docker compose -p meetingroombooking -f docker-compose.yml -f deploy/nginx/compose.nginx.yml'
```

- **Neue Version** (Code wie in Schritt 1 neu kopieren, `.env` bleibt):

  ```bash
  cd /opt/meetingroombooking && mrb up -d --build
  ```

  Danach im Browser einmal neu laden (Service Worker).
- **Demo-Daten zurücksetzen** (löscht alle Buchungen und Änderungen): `mrb down -v && mrb up -d`
  (mit `DEMO_TEST_DATA=true` entstehen die Testdaten dabei neu, rund um den Tag des Starts)
- **Logs:** `mrb logs -f backend`
- **Stoppen nach dem Projekt:** `mrb down -v`, nginx-Seite entfernen
  (`rm /etc/nginx/sites-enabled/mci-book && systemctl reload nginx`), DNS-Eintrag löschen.
