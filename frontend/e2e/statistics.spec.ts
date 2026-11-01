import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support/auth';
import { expectNoAxeViolations } from './support/axe';
import { seedUsers } from './support/seed';

/**
 * Statistik für Admins (INT-40) gegen `GET /api/v1/admin/stats` (INT-39): öffnen, Zeitraum wählen,
 * jedes Diagramm auf seine Tabelle umschalten, CSV herunterladen, axe in beiden Darstellungen und
 * am Handy ohne seitliches Scrollen der Seite. Die Zahlen hängen vom Tag ab (Semester bis heute);
 * geprüft werden deshalb Aufbau und Beschriftungen, nicht einzelne Werte. Die Uhr bleibt echt:
 * Der Server rechnet „bis jetzt“ mit seiner Uhr, die Seite schickt ihren heutigen Tag.
 */

const SECTIONS = ['Auslastung pro Raum', 'Buchungen über die Zeit', 'Stoßzeiten'] as const;

async function openStatistics(page: Page, path = '/statistik') {
  await signIn(page, seedUsers.admin);
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: 'Statistik' })).toBeAttached();
  await expect(page.getByRole('heading', { level: 2, name: 'Kennzahlen' })).toBeVisible();
}

function section(page: Page, name: string) {
  return page.getByRole('region', { name, exact: true });
}

async function showTable(page: Page, name: string) {
  await page
    .getByRole('group', { name: `Darstellung ${name}` })
    .getByRole('button', { name: 'Tabelle' })
    .click();
  const table = section(page, name).getByRole('table');
  await expect(table).toBeVisible();
  return table;
}

/** Heute und `days` Tage davor als Kalendertage in Wien (`JJJJ-MM-TT`). */
function viennaDays(days: number): { from: string; to: string } {
  const day = (instant: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(instant);
  const to = day(new Date());
  const [year, month, date] = to.split('-').map(Number);
  const from = new Date(Date.UTC(year!, month! - 1, date! - days)).toISOString().slice(0, 10);
  return { from, to };
}

/** Seite breiter als das Fenster? (WCAG 1.4.10: bis 320 px nichts seitlich scrollen) */
function pageScrollsSideways(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

test.describe('Statistik', () => {
  test('Admin öffnet die Statistik, schaltet auf Tabellen und lädt die CSV herunter', async ({
    page,
  }) => {
    await openStatistics(page);

    // Kennzahlen und alle Abschnitte mit Diagramm als Bild mit Namen
    const kpis = section(page, 'Kennzahlen');
    for (const term of ['Auslastung', 'Gebucht', 'Buchungen', 'Ø Dauer', 'Ghost-Rate']) {
      await expect(kpis.getByText(term, { exact: true })).toBeVisible();
    }
    await expect(
      section(page, 'Auslastung pro Raum').getByRole('img', { name: /^Balkendiagramm/ }),
    ).toBeVisible();
    await expect(
      section(page, 'Buchungen über die Zeit').getByRole('img', { name: /^Liniendiagramm/ }),
    ).toBeVisible();
    await expect(
      section(page, 'Stoßzeiten').getByRole('table', { name: /^Stoßzeiten:/ }),
    ).toBeVisible();
    // Recharts hat wirklich gezeichnet: Balken und Linie im SVG
    await expect(
      section(page, 'Auslastung pro Raum').locator('.recharts-bar-rectangle').first(),
    ).toBeVisible();
    // Zwei Linien: die ganzen Wochen und gestrichelt die laufende (der Zeitraum reicht bis jetzt)
    await expect(
      section(page, 'Buchungen über die Zeit').locator('.recharts-line-curve'),
    ).toHaveCount(2);
    await expect(section(page, 'Buchungen über die Zeit')).toContainText(
      'Die letzte Woche läuft noch; gezählt sind dort nur Buchungen bis jetzt.',
    );
    await expect(page.getByRole('table', { name: /^Top 5/ })).toBeVisible();
    await expect(page.getByRole('table', { name: /^Flop 5/ })).toBeVisible();
    await expectNoAxeViolations(page, 'Statistik, Diagramme');

    // Jedes Diagramm hat eine Tabelle mit Beschriftung und Kopfzeile
    const rooms = await showTable(page, 'Auslastung pro Raum');
    await expect(rooms.locator('caption')).toContainText('Prozent der Öffnungszeit');
    await expect(rooms.getByRole('columnheader', { name: 'Auslastung' })).toBeVisible();
    expect(await rooms.getByRole('row').count()).toBeGreaterThan(1);
    const series = await showTable(page, 'Buchungen über die Zeit');
    await expect(series.getByRole('columnheader', { name: 'Gebuchte Stunden' })).toBeVisible();
    await showTable(page, 'Stoßzeiten');
    await expectNoAxeViolations(page, 'Statistik, Tabellen');

    // CSV mit dem Token des Admins: Name vom Server, BOM und Kopfzeile wie für Excel
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV herunterladen' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(
      /^statistik_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/,
    );
    const content = await readFile((await file.path())!);
    expect([...content.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(content.subarray(3).toString('utf8')).toMatch(/^Statistik Meetingräume\r\nVon;/);
    await expect(page.getByText('CSV heruntergeladen')).toBeVisible();
  });

  test('Schnellwahl, Zeiteinheit und Gebäude stehen in der Adresse und gelten nach Neu laden', async ({
    page,
  }) => {
    await openStatistics(page);

    await page.getByRole('button', { name: 'Dieser Monat' }).click();
    await page
      .getByRole('group', { name: 'Zeiteinheit' })
      .getByRole('button', { name: 'Woche' })
      .click();
    await page.getByLabel('Gebäude').selectOption({ label: 'MCI II' });
    await expect(page).toHaveURL(/zeitraum=monat/);
    await expect(page).toHaveURL(/einheit=woche/);
    await expect(page).toHaveURL(/gebaeude=\d+/);
    await expect(page.getByText(/· MCI II$/)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Dieser Monat' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByLabel('Gebäude')).toHaveValue(/\d+/);
    await expect(page.getByRole('heading', { level: 2, name: 'Kennzahlen' })).toBeVisible();

    await page.getByRole('button', { name: 'Auswahl zurücksetzen' }).click();
    await expect(page).toHaveURL(/\/statistik$/);
  });

  test('am Handy stehen die Diagramme untereinander, und die Seite scrollt nicht seitlich', async ({
    page,
  }) => {
    // 60 Tage je Tag: so viele Punkte, dass die Zeitreihe am Handy in ihrem Kasten scrollt
    const { from, to } = viennaDays(59);
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await openStatistics(page, `/statistik?zeitraum=eigener&von=${from}&bis=${to}&einheit=tag`);

      const boxes = [];
      for (const name of SECTIONS) {
        const box = await section(page, name).boundingBox();
        expect(box, name).not.toBeNull();
        boxes.push(box!);
      }
      // Untereinander, jeder Abschnitt so breit wie die Seite ohne Rand
      for (let index = 1; index < boxes.length; index++) {
        expect(boxes[index]!.y).toBeGreaterThan(boxes[index - 1]!.y + boxes[index - 1]!.height - 1);
      }
      for (const box of boxes) expect(box.width).toBeLessThanOrEqual(width - 32 + 1);
      expect(await pageScrollsSideways(page), `seitliches Scrollen bei ${width} px`).toBe(false);

      // Die Zeitreihe je Tag ist breiter als das Handy und scrollt in ihrem Kasten (mit Tab-Stopp)
      const scroller = page.getByRole('region', { name: 'Diagramm Buchungen über die Zeit' });
      await expect(scroller).toHaveAttribute('tabindex', '0');

      for (const name of SECTIONS) await showTable(page, name);
      expect(await pageScrollsSideways(page), `seitliches Scrollen bei ${width} px, Tabellen`).toBe(
        false,
      );
      await expectNoAxeViolations(page, `Statistik am Handy (${width} px), Tabellen`);
    }
  });
});
