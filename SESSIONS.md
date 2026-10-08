# SESSIONS.md – Protokoll aller Arbeitssitzungen

Jede Arbeitssitzung am Projekt bekommt hier einen Eintrag, egal ob mit oder ohne KI. Das Protokoll
dient drei Zwecken: Die nächste Person (oder KI) weiß sofort, wo es weitergeht; Entscheidungen
bleiben nachvollziehbar; und für das Portfolio ist belegt, wer was mit welcher Unterstützung
gemacht hat.

## Regeln

- **Neue Einträge immer ganz unten anhängen**, ältere nie ändern oder löschen.
- Ein Eintrag pro Sitzung und Person. Arbeiten zwei Personen gemeinsam, schreibt eine den Eintrag
  und nennt beide.
- Konkret bleiben: Dateien, Endpoints, Befehle, Fehlermeldungen. Keine Passwörter, Tokens oder
  persönlichen Daten.
- **KI-Nutzung ehrlich angeben**: welches Werkzeug, wofür, was übernommen und was selbst geändert
  wurde. „Keine“ ist eine gültige Angabe.
- Eine KI schreibt den Eintrag am Ende der Sitzung selbst, die Person liest ihn vor dem Commit
  gegen und korrigiert ihn bei Bedarf.
- Was nicht ausgeführt oder getestet wurde, steht ausdrücklich als „nicht getestet“ da.
- Die Datei ist in `.gitattributes` mit `merge=union` markiert. Hängen zwei Personen gleichzeitig
  Einträge an, behält Git beim Zusammenführen beide, ohne Konflikt.

## Vorlage (kopieren und unten anhängen)

```
---

## JJJJ-MM-TT · Name · INT-xx (Kurztitel)

**Dauer:** ca. x h · **Branch:** name/int-xx-titel · **Commits/PR:** abc1234, PR #n
**KI:** Werkzeug (z. B. Claude Code, Cursor, Copilot, ChatGPT) oder „keine“

**Ziel:** Was sollte in dieser Sitzung erreicht werden?

**Gemacht:**
- …

**Entscheidungen:**
- … (wenn relevant auch in CLAUDE.md eingetragen: ja/nein)

**Probleme / Erkenntnisse:**
- …

**KI-Einsatz:**
- Wofür: … (z. B. Gerüst der Klasse X generiert, Fehlermeldung erklärt, Tests vorgeschlagen)
- Selbst geprüft/angepasst: …

**Getestet:** was wie geprüft wurde, oder „nicht getestet: …“

**Nächste Schritte:**
- …
```

---

# Einträge

---

## 2026-10-03 · Maksym · Projektvorbereitung (keine Story)

**Dauer:** ca. 4 h · **Branch:** – · **Commits/PR:** –
**KI:** Claude (Chat, claude.ai)

**Ziel:** Marktanalyse, Funktionsumfang und Tech-Stack-Vorschlag für die Abstimmung im Team.

**Gemacht:**
- Marktanalyse von Raumbuchungssystemen (Skedda, Robin, Joan, LibCal, MRBS, Outlook u. a.) inkl.
  Nutzerfeedback, als PDF `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`.
- Review von Josefs CLAUDE.md und Aktivitätsdiagramm, Diskussion im Discord.

**Entscheidungen:**
- Team einigt sich auf: Spring Boot + JPA/Hibernate (Vorschlag Alex), React/TypeScript, PostgreSQL,
  drei Zugangsarten DIGITAL/KEYBOX/OPEN, Check-in per App bzw. Türsystem, keine neue Hardware,
  Netzwerk-Regel als Pop-up-Simulation, Timeline als grafische Ansicht, echte Web-Push-Nachrichten.
  In CLAUDE.md eingetragen: ja.

**KI-Einsatz:**
- Wofür: Recherche und Zusammenfassung der Mitbewerber, Strukturierung des PDFs, Formulierung von
  Nachrichten an das Team, Kostenabschätzung Türhardware.
- Selbst geprüft/angepasst: Stakeholder-Sicht (MCI, Rentabilität) und Raumtyp-Idee eingebracht,
  Netzwerk-Regel mit Josef abgestimmt.

**Getestet:** nicht zutreffend (keine Codeänderung).

**Nächste Schritte:**
- CLAUDE.md mit allen Entscheidungen aktualisieren, Projektorganisation in Linear aufsetzen.

---

## 2026-10-04 · Maksym · INT-5 (Repo und Infrastruktur), Projektorganisation

**Dauer:** ca. 5 h · **Branch:** maksymgulenko/claude-md-entscheidungen, main · **Commits/PR:** 3e62eb8 (PR #1), d6d16aa
**KI:** Claude (Chat, claude.ai), Claude Code (Workflow-Datei)

**Ziel:** Planung und Werkzeuge einrichten, damit ab Sprint 1 alle arbeiten können.

**Gemacht:**
- Linear-Workspace „Integratives Gesamtprojekt“: 10 Projekte, 50 Stories (INT-5 bis INT-54) mit
  Akzeptanzkriterien, Labels Bereich/Priorität, 11 Wochen-Cycles ab 05.10.
- CLAUDE.md mit allen Team-Entscheidungen überarbeitet, per PR #1 auf main gemergt.
- Gitea: Issues-Tab auf Linear umgeleitet.
- GitHub-Organisation `mci-meetingroombooking` mit Spiegel-Repo, Linear-GitHub-Integration und
  Webhook für „Link commits to issues“; Test-Commit „Part of INT-50“ erscheint in Linear.
- Automatischer Spiegel Gitea → GitHub per GitHub Action (alle 15 Minuten), Secrets angelegt.
- TASKS.md, SESSIONS.md, AGENTS.md und Sitzungsregeln in CLAUDE.md eingeführt.
- Anleitung für das Team als PDF (Git, GitHub, Linear).

**Entscheidungen:**
- Gitea bleibt Hauptrepo, GitHub nur Spiegel; Team braucht keinen GitHub-Account.
- Commit-Konvention „Part of INT-xx“ / „Fixes INT-xx“, Merge in Gitea als Merge-Commit (kein Squash).
- In CLAUDE.md eingetragen: ja.

**Probleme / Erkenntnisse:**
- git.mci4me.at ist Gitea, nicht GitLab; Linear unterstützt Gitea nicht direkt, Push-Spiegel ist auf
  der Instanz deaktiviert. Lösung: GitHub Action holt von Gitea.
- GitHub-Import brach mit Fehler 500 ab, Repo wurde trotzdem korrekt angelegt.
- Linear-GitHub-App war bereits an einen anderen Workspace gebunden; Lösung: eigene Organisation.
- Linear verknüpft Commits nur mit Schlüsselwort („Part of“, „Fixes“), nicht mit „INT-xx:“ allein.

**KI-Einsatz:**
- Wofür: Story-Schnitt und Akzeptanzkriterien, Anlegen der Linear-Issues über die Linear-Anbindung,
  Schritt-für-Schritt-Hilfe bei Gitea/GitHub/Linear, Workflow-Datei, Dokumentationsdateien.
- Selbst geprüft/angepasst: alle Einstellungen in Gitea, GitHub und Linear selbst vorgenommen und
  per Screenshot kontrolliert; Commit-Verknüpfung in Linear geprüft.

**Getestet:** Doppel-Push Gitea/GitHub erfolgreich; Webhook-Zustellung grün; Commit d6d16aa in
Linear bei INT-50 sichtbar. Spiegel-Workflow: erster Lauf grün (Run 37200488316, 15 s), danach GitHub-Push-URL lokal entfernt.

**Nächste Schritte:**
- Team in Linear einladen, Anleitung verschicken, Branch-Schutz für main aktivieren (Josef).
- Sprint 1 am Montag starten: INT-5 bis INT-8 parallel, danach INT-10 und INT-12.

---

## 2026-10-08 · Maksym · INT-5 (Repo-Struktur, .env.example)

**Dauer:** ca. 0,5 h · **Branch:** maksymgulenko/int-5-repo-struktur-branch-regeln-und-envexample-anlegen · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** INT-5 bis auf den Branch-Schutz abschließen, damit Sprint 1 auf einer sauberen Basis startet.

**Gemacht:**
- `master` in Gitea gelöscht, Standardbranch auf `main` umgestellt.
- `.env.example` mit allen Variablen (DB, JWT, AES, VAPID, Mail, Buchungsparameter, Frontend).
- README: Projektstruktur, Konfiguration, Arbeitsweise.
- Linear: INT-9-Titel und -Kriterium von GitLab auf Gitea/GitHub Actions korrigiert, INT-5-Kriterien
  angepasst, INT-50 auf Todo zurückgesetzt.

**Entscheidungen:**
- Login-Token per JWT (wie in INT-12 vorgesehen), Secret über `JWT_SECRET`. In CLAUDE.md eingetragen: nein (steht in Linear).

**Probleme / Erkenntnisse:**
- Analyse-PDF aus CLAUDE.md liegt nicht im Repo.

**KI-Einsatz:**
- Wofür: Projekt- und Linear-Stand analysiert, `.env.example` und README entworfen, Linear-Issues angepasst.
- Selbst geprüft/angepasst: Gitea-Einstellungen (Standardbranch) selbst vorgenommen.

**Getestet:** nicht zutreffend (keine ausführbare Codeänderung).

**Nächste Schritte:**
- Branch-Schutz für main setzen, Analyse-PDF ablegen; danach INT-7 (Spring-Boot-Skeleton).
