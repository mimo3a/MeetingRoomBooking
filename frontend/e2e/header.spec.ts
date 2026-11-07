import { expect, test, type Page } from '@playwright/test';
import { buildingIdFor } from './support/api';
import { signIn, signOut } from './support/auth';
import { expectNoAxeViolations } from './support/axe';
import { expectFocusVisible } from './support/focus';
import { seedUsers, type SeedUser } from './support/seed';

/*
 * Gemeinsamer Header (INT-14 mit INT-29 und INT-34): rechts Standort, Glocke und Konto, am Handy
 * Uhr (ab 360 px), Glocke und Konto neben dem Titel; „Abmelden“ steht auf der Seite „Konto“. Vorher
 * (alle vier Teile im Header) brach der Titel am Handy mitten im Wort um („Buch|unge|n“), bei
 * 768 px lief „Abmelden“ aus dem Bild, bei 1024 px war „Admin Demo“ auf 0 px gekürzt.
 *
 * Gemessen wird für beide Rollen (Admins mit vier Einträgen in der Navigation, Mitarbeitende mit
 * zwei) auf den Breiten, an denen der Header umschaltet, die Kriterien aus TASKS.md (INT-14):
 * nichts scrollt seitlich, der Titel am Handy steht in einer Zeile, jedes Bedienelement liegt ganz
 * im Bild, ab 1024 px ist der Name ungekürzt.
 */

const WIDTHS = [320, 375, 768, 1024, 1280];

const ROUTES: Record<'admin' | 'user', string[]> = {
  admin: ['/', '/buchungen', '/verwaltung', '/konto'],
  user: ['/', '/buchungen', '/konto'],
};

interface HeaderLayout {
  overflow: number;
  /** Zeilen des Titels im Header (nur am Handy da) und ob er mitten im Wort umbricht. */
  titleLines: string[] | null;
  /** Sichtbare Bedienelemente im Header, in der Reihenfolge des Dokuments. */
  controls: { name: string; left: number; right: number; top: number; bottom: number }[];
  /** Rechter Rand des Inhalts im Header (ohne Seitenrand). */
  frameRight: number;
  /** Name im Link zum Konto (ab 1024 px): ganz zu sehen? */
  nameFits: boolean | null;
  logout: boolean;
}

async function headerLayout(page: Page): Promise<HeaderLayout> {
  return page.evaluate(() => {
    const header = document.querySelector('header')!;
    const title = header.querySelector<HTMLElement>('p[aria-hidden="true"]');
    let titleLines: string[] | null = null;
    if (title && title.checkVisibility()) {
      // Zeilen aus der Lage jedes Zeichens: so zeigt sich auch ein Umbruch mitten im Wort
      const range = document.createRange();
      const lines: { top: number; text: string }[] = [];
      const node = title.firstChild!;
      for (let index = 0; index < (node.textContent ?? '').length; index += 1) {
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const rect = range.getClientRects()[0];
        if (!rect) continue;
        const last = lines[lines.length - 1];
        if (last && Math.abs(last.top - rect.top) <= 4) last.text += node.textContent![index];
        else lines.push({ top: rect.top, text: node.textContent![index]! });
      }
      titleLines = lines.map((line) => line.text);
    }
    const controls = [...header.querySelectorAll<HTMLElement>('a, button')]
      .filter((element) => element.checkVisibility() && element.getAttribute('href') !== '#main')
      .map((element) => {
        const rect = element.getBoundingClientRect();
        // Der Link zum Konto trägt je nach Breite „Konto“ oder „Konto: Name“ (sr-only)
        const name = element.matches('a[href="/konto"]')
          ? 'Konto'
          : (element.getAttribute('aria-label') ?? element.textContent ?? '').trim();
        return { name, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      });
    const nameSpan = header.querySelector<HTMLElement>('a[href="/konto"] span.truncate');
    const row = header.querySelector<HTMLElement>('.header-row')!;
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      titleLines,
      controls,
      frameRight:
        row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight),
      nameFits:
        nameSpan && nameSpan.checkVisibility()
          ? nameSpan.clientWidth > 0 && nameSpan.scrollWidth <= nameSpan.clientWidth
          : null,
      logout: [...header.querySelectorAll('a, button')].some((element) =>
        /Abmelden/.test(element.getAttribute('aria-label') ?? element.textContent ?? ''),
      ),
    };
  });
}

/** Öffnet eine Seite und wartet, bis Header und Hauptüberschrift stehen. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  await expect(page.getByRole('banner').getByRole('link', { name: /^Konto/ })).toBeVisible();
}

for (const who of ['admin', 'user'] as const) {
  test(`Header (${who}) bei ${WIDTHS.join(', ')} px: nichts scrollt, Titel einzeilig, alles im Bild`, async ({
    page,
  }) => {
    test.slow();
    await signIn(page, seedUsers[who]);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ROUTES[who]) {
        await open(page, path);
        const where = `${path} bei ${width} px`;
        const layout = await headerLayout(page);

        expect(layout.overflow, `seitliches Scrollen auf ${where}`).toBe(0);
        expect(layout.logout, `„Abmelden“ im Header auf ${where}`).toBe(false);
        for (const control of layout.controls) {
          expect(control.left, `${control.name} links im Bild (${where})`).toBeGreaterThanOrEqual(
            -0.5,
          );
          expect(control.right, `${control.name} rechts im Bild (${where})`).toBeLessThanOrEqual(
            width + 0.5,
          );
          // Auch nicht im Seitenrand; am Handy rückt nur das Konto 8 px hinein (wie früher „Abmelden“)
          expect(control.right, `${control.name} im Seitenrahmen (${where})`).toBeLessThanOrEqual(
            layout.frameRight + (width < 768 ? 8.5 : 0.5),
          );
        }
        // Rechts im Header: am Handy Glocke und Konto, ab 768 px davor der Standort
        const right = layout.controls
          .map((control) => control.name)
          .filter((name) => /^(Standort|Benachrichtigungen|Konto)/.test(name))
          .map((name) => name.split(/[ :]/)[0]);
        expect(right, `Reihenfolge rechts (${where})`).toEqual(
          width < 768
            ? ['Benachrichtigungen', 'Konto']
            : ['Standort', 'Benachrichtigungen', 'Konto'],
        );
        if (width < 768) {
          expect(layout.titleLines, `Titel im Header auf ${where}`).toHaveLength(1);
        } else {
          expect(layout.titleLines, `kein Titel im Header auf ${where}`).toBeNull();
        }
        if (width >= 1024) expect(layout.nameFits, `Name ungekürzt (${where})`).toBe(true);
      }
    }
  });
}

test('Header bei 320 px mit 150 und 200 % Schrift: Titel in eigener Zeile, nichts scrollt', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page, seedUsers.admin);
  for (const path of ['/buchungen', '/konto']) {
    for (const percent of [150, 200]) {
      await open(page, path);
      // Wie eine vergrößerte Schrift der Seite (rem); die Schwellen im Header messen in rem
      await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
      const where = `${path} bei ${percent} %`;
      await expect
        .poll(async () => (await headerLayout(page)).overflow, { message: where })
        .toBe(0);
      const layout = await headerLayout(page);
      for (const control of layout.controls) {
        expect(control.right, `${control.name} im Bild (${where})`).toBeLessThanOrEqual(320.5);
      }
      // Kein Buchstabe pro Zeile: Der Titel steht unter Marke, Glocke und Konto in voller Breite
      expect(layout.titleLines, `Titel (${where})`).toHaveLength(1);
      const account = layout.controls.find((control) => control.name === 'Konto')!;
      // Der Titel ist das erste `p` nur fürs Auge im Header (das zweite ist die Uhr)
      const title = page.locator('header p[aria-hidden="true"]').first();
      expect((await title.boundingBox())!.y, `Titel unter dem Konto (${where})`).toBeGreaterThan(
        account.bottom - 1,
      );
    }
  }
});

test.describe('Tastatur und Fokus im Header', () => {
  /** Tab vom Seitenanfang bis zum Inhalt: die Namen der Halte im Header, jeder mit Fokusrahmen. */
  async function tabThroughHeader(page: Page): Promise<string[]> {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const stops: string[] = [];
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        const style = getComputedStyle(element);
        return {
          name: element.matches('a[href="/konto"]')
            ? 'Konto'
            : (element.getAttribute('aria-label') ?? element.textContent ?? '').trim(),
          inHeader: Boolean(element.closest('header')),
          skip: element.getAttribute('href') === '#main',
          ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
        };
      });
      if (!stop.inHeader && !stop.skip) break;
      await expectFocusVisible(page);
      expect(stop.ring, `Fokusrahmen an „${stop.name}“`).toBe(true);
      stops.push(stop.skip ? 'Zum Inhalt springen' : stop.name.split(/[ :]/)[0]!);
    }
    return stops;
  }

  test('Desktop (Admin): Skip-Link, Marke, Navigation, Standort, Glocke, Konto', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    await open(page, '/');
    expect(await tabThroughHeader(page)).toEqual([
      'Zum Inhalt springen',
      'MCI',
      'Räume',
      'Meine',
      'Verwaltung',
      'Statistik',
      'Standort',
      'Benachrichtigungen',
      'Konto',
    ]);
  });

  test('Handy (375 px): Skip-Link, Marke, Glocke, Konto', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signIn(page, seedUsers.user);
    await open(page, '/');
    expect(await tabThroughHeader(page)).toEqual([
      'Zum Inhalt springen',
      'MCI',
      'Benachrichtigungen',
      'Konto',
    ]);
  });
});

test.describe('Seite „Konto“', () => {
  test('„Abmelden“ meldet ab: Sitzung und Standort weg, „Zurück“ führt nicht wieder hinein', async ({
    page,
  }) => {
    await signIn(page, seedUsers.user);
    await open(page, '/buchungen');

    await signOut(page);

    const stored = await page.evaluate(() => ({
      token: sessionStorage.getItem('mrb.token'),
      network: sessionStorage.getItem('mrb.network'),
    }));
    expect(stored).toEqual({ token: null, network: null });
    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toHaveCount(0);
  });

  test('Standort: Wahl in Worten, „Standort ändern“ ändert Header, Seite und die nächste Anfrage', async ({
    page,
  }) => {
    const user: SeedUser = seedUsers.user;
    const mciOne = await buildingIdFor(page.request, user, 'MCI I');
    await signIn(page, user);
    await open(page, '/konto');
    const section = page.getByRole('region', { name: 'Standort (Simulation)' });
    const headerLocation = page
      .getByRole('banner')
      .getByRole('button', { name: /^Standort \(Simulation\)/ });
    await expect(section).toContainText('Nicht im MCI-Netz');
    await expect(section).toContainText('frühestens 60 Minuten im Voraus');
    await expect(section).toContainText('im Betrieb erkennt ihn das MCI-Intranet');
    await expect(headerLocation).toContainText('Nicht im MCI-Netz');

    const change = section.getByRole('button', { name: 'Standort ändern' });
    await change.click();
    const dialog = page.getByRole('dialog', { name: 'Standort' });
    await dialog.getByRole('radio', { name: 'Im MCI-Netz von MCI I', exact: true }).check();
    await dialog.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(dialog).toBeHidden();
    await expect(change).toBeFocused();

    await expect(section).toContainText('Im MCI-Netz von MCI I');
    await expect(headerLocation).toHaveAccessibleName(
      'Standort (Simulation): Im MCI-Netz von MCI I, ändern',
    );
    await expect(headerLocation).toContainText('MCI I');
    // Die nächste Anfrage an die API trägt die neue Wahl
    const next = page.waitForRequest((request) => request.url().includes('/api/v1/rooms'));
    await page.getByRole('banner').getByRole('link', { name: 'Räume' }).click();
    expect((await next).headers()['x-simulated-location']).toBe(`building:${mciOne}`);
  });

  for (const width of [1280, 320]) {
    test(`axe bei ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await signIn(page, seedUsers.admin);
      await open(page, '/konto');
      await expect(page.getByRole('button', { name: 'Standort ändern' })).toBeVisible();
      await expectNoAxeViolations(page, `Konto bei ${width} px`);
    });
  }
});
