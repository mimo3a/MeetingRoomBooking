import { expect, test } from '@playwright/test';
import { roomIdFor } from './support/api';
import { signIn } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { bookingRoom, seedUsers } from './support/seed';

/**
 * Windows-Kontrastmodus, im Browser emuliert (`forced-colors: active`, dunkles Systemdesign).
 * Der Browser ersetzt dort Farben durch Systemfarben und lässt Schatten weg. Geprüft wird, was im
 * Durchgang (INT-46) auffiel (Bug INT-71): Strichellinien über jeder Viertelstunde des Rasters und
 * ein Sheet ohne Rand; dazu der gewählte Tag-Chip (INT-76). Ein echtes Windows-Kontrastdesign
 * ersetzt das nicht.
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

  test('Raumliste: gewählter Tag-Chip bleibt lesbar', async ({ page }) => {
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.user);
    await page.goto('/');
    const chip = page
      .getByRole('complementary', { name: 'Filter' })
      .getByRole('checkbox', { name: 'Whiteboard', exact: true });
    await chip.check();
    await expect(chip).toBeChecked();

    // Gewählt steht der Chip in den Auswahlfarben des Systems. Passt der Browser ihn selbst an,
    // legt er hinter den Text eine Fläche in `Canvas`: `HighlightText` darauf war unsichtbar
    // (schwarz auf schwarz). Der Chip nimmt deshalb die Anpassung zurück wie der `ToggleButton`
    const style = await chip.evaluate((input) => {
      const label = getComputedStyle(input.closest('label')!);
      return {
        adjust: label.forcedColorAdjust,
        color: label.color,
        background: label.backgroundColor,
      };
    });
    expect(style.adjust, 'keine Fläche des Browsers hinter dem Text').toBe('none');
    expect(style.color, 'Schrift hebt sich von der Fläche ab').not.toBe(style.background);
  });

  test('Statistik: Schrift und Balken der Diagramme in Systemfarben, Stufen der Stoßzeiten bleiben', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    await page.goto('/statistik');
    const bars = page.getByRole('region', { name: 'Auslastung pro Raum', exact: true });
    await expect(bars.locator('.recharts-bar-rectangle').first()).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Buchungen über die Zeit', exact: true })
        .locator('.recharts-line-curve')
        .first(),
    ).toBeVisible();

    // SVG färbt der Browser nicht um: Raumnamen, Werte und Linie in `ink` stünden dunkel auf dem
    // schwarzen Grund des Systems. Sie nehmen die Schriftfarbe des Systems wie der Text daneben
    const colors = await page.evaluate(() => {
      const fill = (selector: string) => getComputedStyle(document.querySelector(selector)!).fill;
      return {
        text: getComputedStyle(document.querySelector('h1')!).color,
        // Recharts 3 zeichnet die Beschriftungen in eigenen Ebenen, nicht unter `.recharts-yAxis`
        roomName: fill('.recharts-yAxis-tick-labels text'),
        value: fill('.recharts-label-list text'),
        bar: fill('.recharts-bar-rectangle path'),
        lines: [...document.querySelectorAll('.recharts-line-curve')].map(
          (path) => getComputedStyle(path).stroke,
        ),
        // Hohler Punkt der laufenden Woche: Rand in der Schriftfarbe, innen die Farbe der Seite
        partialDot: getComputedStyle(document.querySelector('.stats-partial-dot')!).stroke,
      };
    });
    expect(colors.roomName, 'Raumname an der Achse').toBe(colors.text);
    expect(colors.value, 'Wert am Balken').toBe(colors.text);
    expect(colors.bar, 'Balken').toBe(colors.text);
    expect(colors.lines, 'Linien der Zeitreihe (ganz und gestrichelt)').toEqual([
      colors.text,
      colors.text,
    ]);
    expect(colors.partialDot, 'Punkt der laufenden Woche').toBe(colors.text);

    // Die Stufen der Heatmap behalten ihre Flächen (sonst alle in der Farbe der Seite); die Zahl
    // steht in der geprüften Farbe ihrer Stufe
    const grid = page.getByRole('table', { name: /^Stoßzeiten:/ });
    const levels = await grid.locator('td').evaluateAll((cells) =>
      cells
        .filter((cell) => /\bheat-[1-4]\b/.test(cell.className))
        .map((cell) => ({
          adjust: getComputedStyle(cell).forcedColorAdjust,
          background: getComputedStyle(cell).backgroundColor,
        })),
    );
    expect(levels.length, 'Zellen mit Belegung').toBeGreaterThan(0);
    expect(levels.every((level) => level.adjust === 'none')).toBe(true);
    expect(new Set(levels.map((level) => level.background)).size).toBeGreaterThan(1);
  });

  test('Meine Buchungen: der gewählte Reiter trägt seinen Balken', async ({ page }) => {
    await signIn(page, seedUsers.user);
    await page.goto('/buchungen?ansicht=vergangen');
    const tab = page.getByRole('tab', { name: /^Vergangen/ });
    await expect(tab).toHaveAttribute('aria-selected', 'true');

    // Der Balken ist der Rahmen eines ::before (wie in der Unternavigation): Rahmen bleiben im
    // Kontrastmodus, eine Hintergrundfarbe verschwände
    const bar = await tab.evaluate((element) => {
      const style = getComputedStyle(element, '::before');
      return { style: style.borderBottomStyle, width: parseFloat(style.borderBottomWidth) };
    });
    expect(bar.style).toBe('solid');
    expect(bar.width).toBeGreaterThanOrEqual(3);
    // Die anderen Reiter haben keinen (Preflight setzt `border: 0 solid`, also Breite 0)
    const other = await page
      .getByRole('tab', { name: /^Kommend/ })
      .evaluate((element) => parseFloat(getComputedStyle(element, '::before').borderBottomWidth));
    expect(other).toBe(0);
  });
});
