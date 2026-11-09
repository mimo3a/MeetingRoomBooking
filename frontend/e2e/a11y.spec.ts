import { expect, test, type Page } from '@playwright/test';
import { bookRoom, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { pinClockToNextWeekday, weekdayAt } from './support/clock';
import { rowNamed } from './support/names';
import { bookingRoom, seedRoom, seedUsers } from './support/seed';

/**
 * axe-core auf allen Hauptseiten (WCAG 2.0 bis 2.2, A und AA), am Desktop (1280 px), die Raumliste
 * auch am Tablet (768 px) und die meisten Seiten am Handy (375 px). Jeder Verstoß lässt den Test
 * scheitern. Geprüft wird der sichtbare Zustand, den man vor sich hat: Listen aufgeklappt, Sheets
 * offen und zur Ruhe gekommen. Als Mitarbeiterin steht die Uhr auf einem Werktag um 09:50, damit
 * die Raumseite immer gleich aussieht und „Jetzt buchen“ den Dialog öffnet (support/clock.ts).
 */
test.describe('Barrierefreiheit (axe, WCAG 2.2 AA)', () => {
  test('Anmeldung', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
    await expectNoAxeViolations(page, 'Anmeldung');

    // Fehlerzustand: Meldungen am Feld
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByText('Gib deine E-Mail-Adresse ein.')).toBeVisible();
    await expectNoAxeViolations(page, 'Anmeldung mit Fehlern');
  });

  test.describe('als Mitarbeiterin', () => {
    test.beforeEach(async ({ page }) => {
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.user);
    });

    test('Räume: Liste', async ({ page }) => {
      await page.goto('/');
      // Zu Beginn sind alle Gebäude offen, mit Tagesleisten
      await expect(page.getByRole('link', { name: bookingRoom.name, exact: true })).toBeVisible();
      await expect(page.getByRole('group', { name: 'Belegung' }).first()).toBeVisible();
      await expectNoAxeViolations(page, 'Räume, Liste');
    });

    test('Räume: Belegung als Zeitplan und als Liste', async ({ page }) => {
      await page.goto('/?ansicht=belegung');
      const grid = page.getByRole('grid');
      await expect(grid).toBeVisible();
      await expectNoAxeViolations(page, 'Räume, Belegung als Zeitplan');

      await page
        .getByRole('group', { name: 'Darstellung' })
        .getByRole('button', { name: 'Liste' })
        .click();
      await expect(page.getByRole('button', { name: /^Buchen ab / }).first()).toBeVisible();
      await expectNoAxeViolations(page, 'Räume, Belegung als Liste');
    });

    test('Raumseite mit Buchungsdialog', async ({ page }) => {
      await openRoomPage(page);
      await expectNoAxeViolations(page, 'Raumseite');

      await page.getByRole('button', { name: 'Jetzt buchen' }).click();
      await waitUntilStill(page.getByRole('dialog', { name: 'Raum buchen' }));
      await expectNoAxeViolations(page, 'Raumseite, Buchungsdialog offen');
    });

    test('Seite nicht gefunden', async ({ page }) => {
      await page.goto('/gibt-es-nicht');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' }),
      ).toBeVisible();
      await expectNoAxeViolations(page, 'Seite nicht gefunden');
    });
  });

  // Ohne angehaltene Uhr (die braucht nur die Öffnungszeit der Raumseiten): Mit `setFixedTime` blieb
  // die Einblendung des Dialogs unter Last bei Deckkraft 0 stehen (motion), `waitUntilStill` lief ab
  test.describe('als Mitarbeiterin, Uhr läuft', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, seedUsers.user);
    });

    test('Meine Buchungen: Reiter, Zeilen und Rückfrage zum Stornieren', async ({ page }) => {
      await page.goto('/buchungen');
      await expect(page.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeVisible();
      await expect(page.getByRole('tab', { name: /^Aktuell \d/ })).toBeVisible();
      await expectNoAxeViolations(page, 'Meine Buchungen');
      await checkMyBookings(page, 16, '');
    });
  });

  test.describe('als Admin', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, seedUsers.admin);
    });

    test('Verwaltung: Gebäude & Räume mit offenem Raumformular', async ({ page }) => {
      await openRoomForm(page);
    });

    test('Verwaltung: Alle Buchungen mit Rückfrage zum Stornieren', async ({ page }) => {
      await checkAdminBookings(page);
    });

    test('Verwaltung: Tags', async ({ page }) => {
      await page.goto('/verwaltung/tags');
      await expect(page.getByRole('heading', { name: 'Alle Tags' })).toBeVisible();
      await expect(page.getByText('Whiteboard', { exact: true })).toBeVisible();
      await expectNoAxeViolations(page, 'Verwaltung, Tags');
    });

    test('Statistik', async ({ page }) => {
      await page.goto('/statistik');
      await expect(page.getByRole('heading', { level: 1, name: 'Statistik' })).toBeVisible();
      // Geprüft wird die geladene Auswertung, nicht der Ladezustand (Tabellen: statistics.spec.ts)
      await expect(page.getByRole('heading', { level: 2, name: 'Kennzahlen' })).toBeVisible();
      await expectNoAxeViolations(page, 'Statistik');
    });
  });

  test.describe('als Studentin', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, seedUsers.student);
    });

    test('Kein Zugriff auf die Verwaltung', async ({ page }) => {
      await page.goto('/verwaltung');
      await expect(page.getByRole('heading', { level: 1, name: 'Kein Zugriff' })).toBeVisible();
      await expectNoAxeViolations(page, 'Kein Zugriff');
    });
  });

  test.describe('am Tablet (768 px)', () => {
    test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

    test('Räume in einer Spalte, Filter im Sheet', async ({ page }) => {
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.user);
      await page.goto('/');
      // Am Tablet eine Spalte: Liste und Zeitplan bekommen die volle Breite
      await expect(page.getByRole('button', { name: 'Filter', exact: true })).toBeVisible();
      await expect(page.getByRole('complementary', { name: 'Filter' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: bookingRoom.name, exact: true })).toBeVisible();
      await expectNoAxeViolations(page, 'Räume am Tablet');
    });
  });

  test.describe('am Handy (375 px)', () => {
    test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

    test('Anmeldung', async ({ page }) => {
      await page.goto('/login');
      await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
      await expectNoAxeViolations(page, 'Anmeldung am Handy');
    });

    test.describe('als Mitarbeiterin', () => {
      test.beforeEach(async ({ page }) => {
        await pinClockToNextWeekday(page);
        await signIn(page, seedUsers.user);
      });

      test('Räume mit Filter-Sheet', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByRole('link', { name: bookingRoom.name, exact: true })).toBeVisible();
        await expectNoAxeViolations(page, 'Räume am Handy');

        await page.getByRole('button', { name: 'Filter', exact: true }).click();
        await waitUntilStill(page.getByRole('dialog', { name: 'Filter' }));
        await expectNoAxeViolations(page, 'Räume am Handy, Filter offen');
      });

      test('Raumseite mit Buchungsdialog', async ({ page }) => {
        await openRoomPage(page);
        await expectNoAxeViolations(page, 'Raumseite am Handy');

        await page.getByRole('button', { name: 'Jetzt buchen' }).click();
        await waitUntilStill(page.getByRole('dialog', { name: 'Raum buchen' }));
        await expectNoAxeViolations(page, 'Raumseite am Handy, Buchungsdialog offen');
      });
    });

    // Uhr läuft, wie oben am Desktop
    test('Meine Buchungen', async ({ page }) => {
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen');
      // Am Handy steht der Titel im Header, die Hauptüberschrift nur für Screenreader
      await expect(page.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeAttached();
      // Die Tab-Leiste unten ersetzt am Handy die Hauptnavigation
      await expect(page.getByRole('navigation', { name: 'Bereiche' })).toBeVisible();
      await expectNoAxeViolations(page, 'Meine Buchungen am Handy');
      await checkMyBookings(page, 14, ' am Handy');
    });

    test('Verwaltung mit offenem Raumformular', async ({ page }) => {
      await signIn(page, seedUsers.admin);
      await openRoomForm(page, ' am Handy');
    });

    test('Verwaltung: Alle Buchungen', async ({ page }) => {
      await signIn(page, seedUsers.admin);
      await checkAdminBookings(page, ' am Handy');
    });
  });
});

/**
 * Verwaltung mit aufgeklapptem MCI I, dann das Formular eines Raums: beide Zustände mit axe.
 * `suffix` unterscheidet die Berichte je Bildschirmbreite.
 */
async function openRoomForm(page: Page, suffix = ''): Promise<void> {
  await page.goto('/verwaltung');
  const building = page.getByRole('button', { name: rowNamed(bookingRoom.building) });
  await building.click();
  await expect(building).toHaveAttribute('aria-expanded', 'true');
  await expectNoAxeViolations(page, `Verwaltung, Gebäude & Räume${suffix}`);

  await page.getByRole('button', { name: rowNamed(bookingRoom.name) }).click();
  await waitUntilStill(page.getByRole('dialog', { name: 'Raum bearbeiten' }));
  await expectNoAxeViolations(page, `Verwaltung, Raumformular offen${suffix}`);
}

/** Raumseite des Buchungsraums, fertig geladen: Status, Buchen-Bereich und Wochenplan stehen. */
async function openRoomPage(page: Page): Promise<void> {
  const id = await roomIdFor(page.request, seedUsers.user, bookingRoom.name);
  await page.goto(`/raeume/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: bookingRoom.name })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jetzt buchen' })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await expect(page.getByRole('grid')).toBeVisible();
}

/** Raum für die Buchung, die die Prüfung von „Meine Buchungen“ zum Stornieren anlegt. */
const a11yRoom = seedRoom('IV-0.04 Lernnische');

/**
 * „Meine Buchungen“ mit einer eigenen kommenden Buchung (über die API, in drei Werktagen um `hour`,
 * je Breite eine andere Stunde, weil die Tests parallel laufen): Reiter „Kommend“ und „Vergangen“,
 * dann die Rückfrage zum Stornieren offen. Abgebrochen wird mit Escape; danach storniert der Test
 * die Buchung über die API, damit keine Reste bleiben.
 */
async function checkMyBookings(page: Page, hour: number, suffix: string): Promise<void> {
  const roomId = await roomIdFor(page.request, seedUsers.user, a11yRoom.name);
  const booking = await bookRoom(
    page.request,
    seedUsers.user,
    roomId,
    weekdayAt(3, hour),
    weekdayAt(3, hour + 1),
  );
  try {
    await page.goto('/buchungen?ansicht=kommend');
    const cancel = page
      .getByRole('tabpanel')
      .getByRole('listitem')
      .filter({ hasText: a11yRoom.name })
      .getByRole('button', { name: /stornieren$/ })
      .first();
    await expect(cancel).toBeVisible();
    await expectNoAxeViolations(page, `Meine Buchungen, Kommend${suffix}`);

    await cancel.click();
    await waitUntilStill(page.getByRole('alertdialog', { name: 'Buchung stornieren?' }));
    await expectNoAxeViolations(page, `Meine Buchungen, Stornieren?${suffix}`);
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: /^Vergangen/ }).click();
    await expect(page.getByRole('tab', { name: /^Vergangen/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expectNoAxeViolations(page, `Meine Buchungen, Vergangen${suffix}`);
  } finally {
    const token = await apiToken(page.request, seedUsers.user);
    await page.request.delete(`/api/v1/bookings/${booking.id}`, { headers: authHeaders(token) });
  }
}

/** „Alle Buchungen“ der Verwaltung: Filter und Liste, dann die Rückfrage zum Stornieren offen. */
async function checkAdminBookings(page: Page, suffix = ''): Promise<void> {
  await page.goto('/verwaltung/buchungen');
  await expect(page.getByRole('heading', { level: 1, name: 'Alle Buchungen' })).toBeAttached();
  const cancel = page
    .getByRole('region', { name: 'Buchungen' })
    .getByRole('button', { name: /stornieren$/ })
    .first();
  await expect(cancel).toBeVisible();
  await expectNoAxeViolations(page, `Verwaltung, Alle Buchungen${suffix}`);

  await cancel.click();
  await waitUntilStill(page.getByRole('alertdialog', { name: 'Buchung stornieren?' }));
  await expectNoAxeViolations(page, `Verwaltung, Alle Buchungen, Stornieren?${suffix}`);
  await page.keyboard.press('Escape');
}
