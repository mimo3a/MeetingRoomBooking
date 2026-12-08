# ADR-015: E2E-Tests gegen Docker Compose, CI-Vorlage in docs/ci/e2e.yml

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“;
  der CI-Workflow aus `docs/ci/e2e.yml` ist nicht aktiv)
- **Datum:** 15.10.2026
- **Story:** INT-45 (E2E-Tests), INT-9 (CI-Pipeline)
- **Entschieden von:** Vorschlag aus Julians Sitzung („gegen Docker Compose“ verlangt INT-45)

## Kontext

CLAUDE.md sieht Playwright-E2E-Tests mit axe-core vor und eine CI im Gitea-Repo bzw. per GitHub
Actions auf dem Spiegel. Linear INT-45 verlangt: „Läuft in der CI gegen Docker Compose“, Testdaten
über den Seed. Die CI selbst (INT-9) ist offen und niemandem zugewiesen. Der Spiegel nach GitHub
pusht mit `GH_PUSH_TOKEN`; GitHub nimmt Workflow-Dateien von einem Token nur mit Scope `workflow`
an, und ob das Token ihn hat, ist unbekannt. Auf Julians Rechner lief Docker in dieser Woche nicht.

## Entscheidung

- Die E2E-Tests laufen gegen den **ganzen Stack aus Docker Compose** (Profil `dev`, Demo-Daten aus
  `DemoDataSeeder`); lokal mit dem installierten Chrome, in der CI mit dem Chromium von Playwright.
- Die CI-Datei liegt als **Vorlage** unter `docs/ci/e2e.yml` (nur `workflow_dispatch`), nicht unter
  `.github/workflows/`, damit der Spiegel-Push nicht scheitert. Aktivieren mit INT-9: Scope klären,
  Datei verschieben, Auslöser festlegen.

## Alternativen

| Alternative                             | Warum nicht                                                                                                     |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Gegen Vite und einen Ersatz für die API | Schnell und ohne Docker (so liefen die Tests bisher, Ersatz nicht im Repo), prüft aber das echte Backend nicht. |
| Datei gleich unter `.github/workflows/` | Ohne Scope `workflow` scheitert der Spiegel-Push des Branches (TASKS.md, INT-45).                               |
| Ort und Auslöser jetzt festlegen        | Gitea Actions oder GitHub-Spiegel, bei jedem PR oder nach dem Merge: Entscheidung des Teams (INT-9).            |

## Konsequenzen

- **Positiv:** Die Tests prüfen das echte System mit nginx, Flyway und Seed; lokal und in der CI
  derselbe Befehl (`npm run e2e`); jeder axe-Verstoß lässt den Lauf scheitern.
- **Negativ:** Noch **nie gegen Compose gelaufen**, auch der Workflow nie; das Kriterium ist
  eingerichtet, aber nicht nachgewiesen. Ein Lauf braucht Zeit (bis zu 10 Minuten Warten auf den
  Stack, Zeitlimit 40 Minuten). Die Tests hängen an den Namen im Seed (`e2e/support/seed.ts`); der
  Admin-Test hinterlässt je Lauf einen deaktivierten Raum. `workflow_dispatch` bietet GitHub erst
  an, wenn die Datei auf `main` liegt.
- **Umgesetzt (Branch, nicht auf main):** `frontend/playwright.config.ts`, `frontend/e2e/`,
  `docs/ci/e2e.yml`, README-Abschnitt „E2E-Tests (Playwright mit axe-core)“. Lokal gegen den
  API-Ersatz zuletzt 38 grün, 3 `fixme` (Buchen, Einchecken, Auschecken, bis es die APIs gibt).
- **Offen:** INT-9 entscheiden; erster Lauf gegen Compose, lokal und in der CI.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [CLAUDE.md](../../CLAUDE.md) „Tech-Stack“; [SESSIONS.md](../../SESSIONS.md) 2026-10-15 · Julian ·
  INT-45 (beide Einträge), 2026-10-16 · Julian · INT-46; [TASKS.md](../../TASKS.md) INT-5, INT-9,
  INT-45; Linear [INT-45](https://linear.app/integratives-gesamtprojekt/issue/INT-45), INT-9
