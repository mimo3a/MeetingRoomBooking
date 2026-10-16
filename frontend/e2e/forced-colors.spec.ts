import { expect, test } from '@playwright/test';
import { roomIdFor } from './support/api';
import { signIn } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { bookingRoom, seedUsers } from './support/seed';

/**
 * Windows-Kontrastmodus, im Browser emuliert (`forced-colors: active`, dunkles Systemdesign).
 * Der Browser ersetzt dort Farben durch Systemfarben und lässt Schatten weg. Geprüft wird, was im
 * Durchgang (INT-46) auffiel (Bug INT-71): Strichellinien über jeder Viertelstunde des Rasters und
 * ein Sheet ohne Rand. Ein echtes Windows-Kontrastdesign ersetzt das nicht.
 */
test.describe('Kontrastmodus (emuliert)', () => {
  test.use({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' });

  test('Raumseite: Raster ohne Strichellinien, Buchungsdialog mit Rahmen', async ({ page }) => {
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.user);
    const id = await roomIdFor(page.request, seedUsers.user, bookingRoom.name);
    await page.goto(`/raeume/${id}`);
    await expect(page.getByRole('heading', { level: 1, name: bookingRoom.name })).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);

    // Jede Zelle hat einen durchsichtigen, gestrichelten Rahmen (Hover, Fokus); den färbte der
    // Kontrastmodus ein. Er bleibt dort ausgeblendet
    const cells = page.getByRole('gridcell');
    await expect(cells.first()).toBeAttached();
    const withDashes = await cells.evaluateAll(
      (list) => list.filter((cell) => getComputedStyle(cell, '::before').display !== 'none').length,
    );
    expect(withDashes, 'Zellen mit gestricheltem Rahmen').toBe(0);

    // Ohne Schatten trennt nur ein Rahmen das Sheet von der Seite
    await page.getByRole('button', { name: 'Jetzt buchen' }).click();
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    await expect(sheet).toBeVisible();
    const border = await sheet.evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.borderTopStyle, width: parseFloat(style.borderTopWidth) };
    });
    expect(border.style).toBe('solid');
    expect(border.width).toBeGreaterThanOrEqual(1);
  });
});
