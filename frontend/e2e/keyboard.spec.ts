import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiToken, authHeaders, signIn } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { expectFocusVisible, focusedName } from './support/focus';
import { bookingRoom, seedRoom, seedUsers } from './support/seed';

/**
 * Bedienung nur mit der Tastatur (INT-46, WCAG 2.1.1, 2.4.3, 2.4.7, 2.4.11): die Wege, die im
 * Durchgang wichtig waren und dort Mängel hatten. Jeder Schritt läuft über Tab, Enter, Leertaste,
 * Pfeiltasten und Escape; geklickt wird nicht.
 */

/** Drückt Tab (bzw. Umschalt+Tab), bis `isTarget` für das fokussierte Element stimmt. */
async function tabUntil(
  page: Page,
  isTarget: () => Promise<boolean>,
  { key = 'Tab', max = 80 }: { key?: 'Tab' | 'Shift+Tab'; max?: number } = {},
): Promise<void> {
  for (let step = 0; step < max; step++) {
    await page.keyboard.press(key);
    if (await isTarget()) return;
  }
  throw new Error(`Nach ${max}× ${key} nicht am Ziel, Fokus auf ${await focusedName(page)}`);
}

const isFocused = (locator: Locator) => () =>
  locator.evaluate((element) => element === document.activeElement);

test.describe('Bedienung ohne Maus', () => {
  test('Raum finden: Skip-Link, Filter, Zurücksetzen, Raumzeile, Jetzt buchen, Zeit wählen, Escape', async ({
    page,
  }) => {
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.user);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeAttached();
    const filters = page.getByRole('complementary', { name: 'Filter' });
    const buildingFilter = filters.getByLabel('Gebäude', { exact: true });

    // Skip-Link: erster Tab-Stopp, Enter springt in den Inhalt, der nächste Tab ins erste Filterfeld
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(buildingFilter).toBeFocused();

    // Gebäude mit Pfeil wählen; „Filter zurücksetzen“ erscheint im Kopf der Spalte. Danach
    // verschwindet es, der Fokus steht wieder im ersten Feld statt auf body (Bug INT-69).
    // Erst wenn die Gebäude geladen sind: Vorher gibt es nur „Alle Gebäude“, und der Pfeil wählt
    // nichts (unter Last schon vorgekommen)
    await expect(
      buildingFilter.getByRole('option', { name: bookingRoom.building, exact: true }),
    ).toBeAttached();
    await page.keyboard.press('ArrowDown');
    await expect(page).toHaveURL(/gebaeude=\d+/);
    await page.keyboard.press('Shift+Tab');
    await expect(filters.getByRole('button', { name: 'Filter zurücksetzen' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).not.toHaveURL(/gebaeude=/);
    await expect(buildingFilter).toBeFocused();

    // Suchen: Gebäude, mindestens 12 Plätze, Whiteboard (Leertaste auf dem Kästchen)
    await buildingFilter.selectOption({ label: bookingRoom.building });
    const seats = filters.getByLabel('Sitzplätze mindestens', { exact: true });
    await tabUntil(page, isFocused(seats));
    await page.keyboard.type('12');
    const whiteboard = filters.getByRole('checkbox', { name: 'Whiteboard', exact: true });
    await tabUntil(page, isFocused(whiteboard));
    await page.keyboard.press('Space');
    await expect(whiteboard).toBeChecked();
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      /von 1 Raum ist jetzt frei$/,
    );

    // Raumzeile: Tab bis zum Link, Enter öffnet die Raumseite
    const card = page.getByRole('link', { name: bookingRoom.name, exact: true });
    await tabUntil(page, isFocused(card));
    await expectFocusVisible(page);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: bookingRoom.name })).toBeVisible();

    // „Jetzt buchen“: Enter öffnet den Dialog, der Fokus liegt darin; Escape schließt, zurück auf
    // die Schaltfläche
    const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
    await tabUntil(page, isFocused(bookNow));
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    await expect(sheet).toBeVisible();
    expect(await sheet.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(bookNow).toBeFocused();

    // „Zeit wählen“: Fokus auf die Überschrift des Plans, Tab ins Raster, Enter wählt die freie
    // Viertelstunde, Escape führt zurück in die Zelle. Ohne Wahl des Standorts gilt „nicht im
    // MCI-Netz“ (INT-29): Uhr 09:50 plus 60 Minuten Vorlauf → ab 11:00 buchbar
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Zeit wählen' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: 'Woche' })).toBeFocused();
    // Das Raster ist ein einziger Tab-Stopp: die erste buchbare Viertelstunde von heute
    const cell = page.locator('[role="gridcell"][tabindex="0"]');
    await tabUntil(page, isFocused(cell));
    await expect(cell).toHaveAccessibleName('11:00 bis 11:15, frei');
    // Davor ist frei, aber erst ab 11:00 buchbar: Enter öffnet nichts, sondern sagt es
    await page.keyboard.press('ArrowLeft');
    await expect(cell).toHaveAccessibleName('10:45 bis 11:00, frei, erst ab 11:00 buchbar');
    await page.keyboard.press('Enter');
    await expect(sheet).toBeHidden();
    await expect(
      page.getByText('10:45 ist frei, aber erst ab 11:00 buchbar.', { exact: false }),
    ).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(cell).toHaveAccessibleName('11:00 bis 11:15, frei');
    await page.keyboard.press('Enter');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('11:00');
    await expect(sheet.getByLabel('Ende', { exact: true })).toHaveValue('12:00');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(cell).toBeFocused();
  });

  test('Filter: schnell getippte Werte bleiben stehen', async ({ page }) => {
    await signIn(page, seedUsers.user);
    await page.goto('/');
    const seats = page
      .getByRole('complementary', { name: 'Filter' })
      .getByLabel('Sitzplätze mindestens', { exact: true });
    await tabUntil(page, isFocused(seats));
    // Tasten ohne Pause wie beim schnellen Tippen; vorher blieb von „12“ nur „2“ (Bug INT-68)
    await page.keyboard.type('12');
    await expect(seats).toHaveValue('12');
    await expect(page).toHaveURL(/plaetze=12(&|$)/);
  });

  test('Raumformular: jedes Feld bleibt mit Fokus sichtbar, Escape führt zurück zur Zeile', async ({
    page,
  }) => {
    const room = seedRoom('I-0.12 Besprechung');
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung');
    const building = page.getByRole('button', { name: new RegExp(`^${room.building},`) });
    await tabUntil(page, isFocused(building));
    await page.keyboard.press('Enter');
    await expect(building).toHaveAttribute('aria-expanded', 'true');

    const row = page.getByRole('button', { name: new RegExp(`^${room.name},`) });
    await tabUntil(page, isFocused(row));
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Raum bearbeiten' });
    await expect(sheet).toBeVisible();

    // Einmal rundherum: Name … Kästchen … Speichern, Schließen. Die Kästchen lagen vorher beim
    // Fokus unter der Fußzeile des Sheets oder unter dem Fensterrand (Bug INT-67)
    const seen = new Set<string>();
    for (let step = 0; step < 40; step++) {
      await page.keyboard.press('Tab');
      const name = await focusedName(page);
      if (seen.has(name)) break;
      seen.add(name);
      expect(
        await sheet.evaluate((dialog) => dialog.contains(document.activeElement)),
        `Fokus bleibt im Sheet (${name})`,
      ).toBe(true);
      await expectFocusVisible(page);
    }
    expect(seen.size, 'Felder im Raumformular').toBeGreaterThan(15);
    expect([...seen].join(' | ')).toContain('Für Studierende buchbar');

    // Ohne Änderung schließt Escape sofort, der Fokus steht wieder auf der Zeile
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(row).toBeFocused();
  });
});

test.describe('Tags ohne Maus', () => {
  // Eindeutig je Lauf; ohne Leerzeichen sortiert er hinter „Beamer“ und vor „Videokonferenz“
  const name = `E2E${Date.now().toString(36)}Flipchart`;
  const renamed = `${name}Mobil`;

  test.afterAll(async ({ request }) => {
    // Bricht der Test vor dem Löschen ab, räumt die API auf
    const token = await apiToken(request, seedUsers.admin);
    const response = await request.get('/api/v1/tags', { headers: authHeaders(token) });
    const tags = (await response.json()) as { id: number; name: string }[];
    for (const tag of tags.filter((entry) => entry.name === name || entry.name === renamed)) {
      await request.delete(`/api/v1/admin/tags/${tag.id}`, { headers: authHeaders(token) });
    }
  });

  test('anlegen, umbenennen, löschen; der Hinweis danach fängt den Fokus nicht', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/tags');
    const input = page.getByLabel('Neuer Tag', { exact: true });
    await tabUntil(page, isFocused(input));
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
    await expect(page.getByText(`Tag „${name}“ angelegt`)).toBeVisible();
    await expect(input).toBeFocused();

    // Tab bis ans Ende der Seite, solange der Hinweis steht: Er liegt nicht in der Tab-Reihenfolge.
    // Vorher lief Tab zwischen letzter Schaltfläche und Hinweis im Kreis (Bug INT-70)
    const toasts = page.locator('[data-sonner-toast]');
    await page.getByRole('main').getByRole('button').last().focus();
    await expect(toasts).not.toHaveCount(0);
    for (let step = 0; step < 4; step++) {
      await page.keyboard.press('Tab');
      const inToaster = await page.evaluate(
        () => document.activeElement?.closest('[data-sonner-toaster]') !== null,
      );
      expect(
        inToaster,
        `Tab ${step + 1} nach der letzten Schaltfläche: ${await focusedName(page)}`,
      ).toBe(false);
    }
    // Der Hinweis stand die ganze Zeit (4 s), sonst bewiese die Schleife nichts
    await expect(toasts).not.toHaveCount(0);

    // Umbenennen: Enter öffnet das Feld, Enter speichert, der Fokus steht wieder auf „Umbenennen“
    const renameButton = page.getByRole('button', { name: `${name} umbenennen` });
    await renameButton.focus();
    await page.keyboard.press('Enter');
    const field = page.getByRole('textbox', { name: `Neuer Name für „${name}“` });
    await expect(field).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.type('Mobil');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: `${renamed} umbenennen` })).toBeFocused();

    // Löschen: Rückfrage mit Fokus auf „Behalten“, Escape zurück, dann Tab auf „Löschen“
    await page.keyboard.press('Tab');
    const remove = page.getByRole('button', { name: `${renamed} löschen` });
    await expect(remove).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('alertdialog', { name: `Tag „${renamed}“ löschen?` });
    await expect(dialog.getByRole('button', { name: 'Behalten' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(remove).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('button', { name: 'Behalten' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Löschen', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Alle Tags' })).toBeFocused();
  });
});

test.describe('Bedienung ohne Maus bei 150 % Zoom', () => {
  // 150 % in einem Full-HD-Fenster mit Leisten des Browsers: rund 1280 × 560 CSS-Pixel, Layout mit
  // Filterspalte (ab 1024 px). Bei 200 % (960 px) gilt das Layout des Tablets mit Filter-Sheet.
  test.use({ viewport: { width: 1280, height: 560 }, deviceScaleFactor: 1.5 });

  test('Filterspalte: die unteren Filter bleiben mit Fokus sichtbar', async ({ page }) => {
    // Die lange Liste (alle Räume aufgeklappt) lässt die Spalte kleben; vorher lagen die unteren
    // Filter dann unter dem Fensterrand (Bug INT-67)
    await signIn(page, seedUsers.user);
    await page.goto('/?plaetze=1');
    const filters = page.getByRole('complementary', { name: 'Filter' });
    const lastRoom = page.getByRole('link', { name: 'IV-1.06 Projektraum', exact: true });
    await expect(lastRoom).toBeVisible();

    // Von der letzten Raumzeile rückwärts in die Filter
    await lastRoom.focus();
    const accessible = filters.getByRole('checkbox', { name: 'Nur barrierefreie Räume' });
    await tabUntil(page, isFocused(accessible), { key: 'Shift+Tab' });
    await expectFocusVisible(page);
    await page.keyboard.press('Space');
    await expect(accessible).toBeChecked();

    const seats = filters.getByLabel('Sitzplätze mindestens', { exact: true });
    await tabUntil(page, isFocused(seats), { key: 'Shift+Tab' });
    await expectFocusVisible(page);
  });
});
