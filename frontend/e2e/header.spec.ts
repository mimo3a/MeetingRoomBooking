import { expect, test, type Page } from '@playwright/test';
import { buildingIdFor, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn, signOut } from './support/auth';
import { expectNoAxeViolations } from './support/axe';
import { pinClockToNextWeekday } from './support/clock';
import { expectFocusVisible, focusedName } from './support/focus';
import { expectAppFont } from './support/fonts';
import { bookingRoom, seedUsers, type SeedUser } from './support/seed';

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
  /** Lage des Titels im Header (nur am Handy da). */
  titleBox: { top: number; bottom: number } | null;
  /** Ob die Uhrzeit im Header zu sehen ist (am Handy ab 360 px). */
  clock: boolean;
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
    // Zwei `p` nur fürs Auge: zuerst der Titel, dann die Uhr
    const [title, clock] = header.querySelectorAll<HTMLElement>('p[aria-hidden="true"]');
    let titleLines: string[] | null = null;
    if (title && title.checkVisibility()) {
      // Zeilen aus der Lage jedes Zeichens: so zeigt sich auch ein Umbruch mitten im Wort. Jedes
      // Wort steht in einem eigenen Kasten, deshalb über alle Textknoten
      const range = document.createRange();
      const lines: { top: number; text: string }[] = [];
      const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const node = texts.currentNode as Text;
        for (let index = 0; index < node.data.length; index += 1) {
          range.setStart(node, index);
          range.setEnd(node, index + 1);
          // Das letzte Rechteck: Nach einem Trennstrich meldet Chrome für den ersten Buchstaben der
          // neuen Zeile zusätzlich die Stelle des Strichs am Ende der alten
          const rect = [...range.getClientRects()].at(-1);
          if (!rect) continue;
          const last = lines[lines.length - 1];
          if (last && Math.abs(last.top - rect.top) <= 4) last.text += node.data[index];
          else lines.push({ top: rect.top, text: node.data[index]! });
        }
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
      titleBox:
        title && title.checkVisibility()
          ? { top: title.getBoundingClientRect().top, bottom: title.getBoundingClientRect().bottom }
          : null,
      clock: Boolean(clock && clock.checkVisibility()),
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

/**
 * Öffnet eine Seite und wartet, bis Header, Hauptüberschrift und die Schrift der App stehen (mit
 * der Systemschrift ist der Titel breiter: bei 360 px „Buchun|gen“).
 */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  await expect(page.getByRole('banner').getByRole('link', { name: /^Konto/ })).toBeVisible();
  await expectAppFont(page);
}

/** Am Handy bei Standardschrift steht der Titel in derselben Zeile wie Glocke und Konto. */
function expectTitleBesideAccount(layout: HeaderLayout, where: string) {
  const account = layout.controls.find((control) => control.name === 'Konto')!;
  expect(layout.titleBox, `Titel im Header (${where})`).not.toBeNull();
  expect(layout.titleBox!.top, `Titel neben dem Konto, nicht darunter (${where})`).toBeLessThan(
    account.bottom,
  );
  expect(layout.titleBox!.bottom, `Titel neben dem Konto (${where})`).toBeGreaterThan(account.top);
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
          expectTitleBesideAccount(layout, where);
          expect(layout.clock, `Uhr im Header auf ${where}`).toBe(width >= 360);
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

// Die Schwellen am Handy sind Container Queries auf den Header (in rem): Titel in eigener Zeile erst
// unter 19,25 rem, Uhr ab 22,5 rem. Bei Standardschrift heißt das: Titel immer neben Glocke und
// Konto, Uhr genau ab 360 px. Geprüft an den Breiten um die Schwellen, mit den längsten Titeln
test('Handy bei Standardschrift: Titel neben Glocke und Konto, Uhr genau ab 360 px', async ({
  page,
}) => {
  test.slow();
  await signIn(page, seedUsers.admin);
  for (const width of [320, 340, 359, 360, 375, 390, 414, 767]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/buchungen', '/verwaltung']) {
      await open(page, path);
      const where = `${path} bei ${width} px`;
      const layout = await headerLayout(page);
      expect(layout.overflow, `seitliches Scrollen auf ${where}`).toBe(0);
      expect(layout.titleLines, `Titel einzeilig auf ${where}`).toHaveLength(1);
      expectTitleBesideAccount(layout, where);
      expect(layout.clock, `Uhr im Header auf ${where}`).toBe(width >= 360);
    }
  }
});

/** Was am Titel im Header am Handy bei großer Schrift nicht passieren darf. */
interface TitleProblems {
  /** Wörter, die mitten im Wort umbrechen (nicht an einem weichen Trennstrich). */
  broken: string[];
  /** Wörter, die an einer Silbe umbrechen, obwohl sie allein in die Zeile passten. */
  earlyHyphen: string[];
  /** Titel abgeschnitten oder außerhalb des Bildes. */
  cut: boolean;
}

async function titleProblems(page: Page): Promise<TitleProblems> {
  return page.evaluate(() => {
    const title = document.querySelector<HTMLElement>('header p[aria-hidden="true"]')!;
    const found: TitleProblems = { broken: [], earlyHyphen: [], cut: false };
    const box = title.getBoundingClientRect();
    found.cut =
      title.scrollWidth > title.clientWidth + 1 ||
      box.left < -0.5 ||
      box.right > document.documentElement.clientWidth + 0.5;
    // Wörter aus allen Textknoten (nicht aus den Kästen, die der Header je Wort setzt: die prüft
    // der Test ja); weiche Trennstriche gehören zum Wort
    const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const node = texts.currentNode as Text;
      for (const match of node.data.matchAll(/\S+/g)) {
        const shown = match[0].replaceAll('\u00AD', '');
        let previous = -1;
        let previousTop = 0;
        let hyphenated = false;
        for (let index = match.index; index < match.index + match[0].length; index += 1) {
          const range = document.createRange();
          range.setStart(node, index);
          range.setEnd(node, index + 1);
          // Das letzte Rechteck (wie in headerLayout: nach einem Trennstrich auch die alte Zeile)
          const rect = [...range.getClientRects()].at(-1);
          if (!rect || node.data[index] === '\u00AD') continue;
          if (previous >= 0 && Math.abs(rect.top - previousTop) > 4) {
            // Umbruch zwischen zwei Buchstaben: nur an einem weichen Trennstrich
            if (node.data.slice(previous + 1, index).includes('\u00AD')) hyphenated = true;
            else found.broken.push(`${shown} vor „${node.data[index]}“`);
          }
          previous = index;
          previousTop = rect.top;
        }
        if (hyphenated) {
          // An einer Silbe nur, wenn das Wort allein nicht in die Zeile passt
          const probe = document.createElement('span');
          probe.textContent = shown;
          probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
          title.append(probe);
          const needed = probe.getBoundingClientRect().width;
          probe.remove();
          if (needed <= title.clientWidth + 0.5) {
            found.earlyHyphen.push(`${shown} (${Math.round(needed)} von ${title.clientWidth} px)`);
          }
        }
      }
    }
    return found;
  });
}

/*
 * Titel im Header am Handy bei vergrößerter Schrift (INT-14, Nacharbeit 08.11. morgens): Auf jeder
 * Seite, die Admins und Mitarbeitende erreichen, bricht er bei 320 bis 414 px und 100 bis 200 %
 * Schrift (der Seite und des Browsers) nur zwischen Wörtern oder an einer Silbe mit Strich um
 * (`components/headerTitle.ts`), an einer Silbe nur, wenn das Wort allein nicht in die Zeile passt,
 * und nichts ist abgeschnitten. INT-46 maß vor dem neuen Header ab 110 % „Verwaltun|g“.
 */
for (const who of ['admin', 'user'] as const) {
  test(`Titel im Header (${who}) bei 320 bis 414 px und bis 200 % Schrift: Umbruch nur zwischen Wörtern oder an einer Silbe`, async ({
    page,
  }) => {
    test.slow();
    await signIn(page, seedUsers[who]);
    const room = await roomIdFor(page.request, seedUsers[who], bookingRoom.name);
    const paths =
      who === 'admin'
        ? ['/', `/raeume/${room}`, '/buchungen', '/verwaltung', '/verwaltung/tags']
            .concat(['/verwaltung/buchungen', '/verwaltung/nutzer', '/statistik', '/konto'])
            .concat(['/gibt-es-nicht'])
        : ['/', `/raeume/${room}`, '/buchungen', '/konto', '/verwaltung', '/gibt-es-nicht'];
    const cdp = await page.context().newCDPSession(page);
    const frame = () =>
      page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
    for (const path of paths) {
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } });
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, path);
      // Schrift der Seite: ein eigenes `style`, dessen Inhalt je Größe wechselt
      await page.evaluate(() => {
        const style = document.createElement('style');
        style.id = 'font-scale';
        document.head.append(style);
      });
      for (const how of ['Seite', 'Browser'] as const) {
        for (const width of [320, 360, 375, 414]) {
          await page.setViewportSize({ width, height: 640 });
          // 250 % nur bei 320 px und über die Vorgabe hinaus: Erst dort passt „Verwaltung“ nicht
          // mehr in die Zeile, und die Silben greifen („Verwal-|tung“ statt „Verwalt|ung“)
          const percents = [100, 110, 125, 150, 175, 200, ...(width === 320 ? [250] : [])];
          for (const percent of percents) {
            if (how === 'Seite') {
              await page.evaluate((size) => {
                document.getElementById('font-scale')!.textContent =
                  `html { font-size: ${size}% !important; }`;
              }, percent);
            } else {
              await cdp.send('Page.setFontSizes', {
                fontSizes: { standard: Math.round((16 * percent) / 100), fixed: 13 },
              });
            }
            await frame();
            expect(
              await titleProblems(page),
              `Titel auf ${path} bei ${width} px und ${percent} % (Schrift ${how === 'Seite' ? 'der Seite' : 'des Browsers'})`,
            ).toEqual({ broken: [], earlyHyphen: [], cut: false });
          }
        }
        await page.evaluate(() => (document.getElementById('font-scale')!.textContent = ''));
        await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } });
      }
    }
  });
}

test.describe('Große Schrift am Handy: nichts liegt unter dem höheren Header', () => {
  /*
   * Bei 150/200 % Schrift steht der Titel in eigener Zeile, der Header ist bei 320 px 139 bzw.
   * 184 px hoch statt 59 px. `scroll-padding-top` und die Toasts rechneten mit den Tokens (105 bzw.
   * 139 px): Beim Rückwärtsgehen mit der Tastatur, nach „Zeit wählen“ und bei Toasts lag einiges
   * teils oder ganz unter dem Header (WCAG 2.4.11). Jetzt misst `Layout` die Höhe (`--header-block`).
   */
  test.beforeEach(async ({ page }) => {
    // Ohne Bewegung: „Zeit wählen“ scrollt dann sofort, Toasts stehen sofort
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  /** Schrift der Seite vergrößern und warten, bis der Titel in eigener Zeile steht. */
  async function enlarge(page: Page, percent: number) {
    await page.addStyleTag({ content: `html { font-size: ${percent}% !important; }` });
    await expect
      .poll(() => headerBottom(page), { message: `Header bei ${percent} %` })
      .toBeGreaterThan(100);
  }

  /**
   * Chrome scrollt zum fokussierten Element erst im nächsten Bild: warten, bis seine Lage zwei
   * Bilder lang gleich bleibt, sonst misst der Test mitten im Sprung.
   */
  async function settled(page: Page) {
    await page.evaluate(async () => {
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      let last = Number.NaN;
      for (let tries = 0; tries < 30; tries += 1) {
        await frame();
        await frame();
        const top = document.activeElement?.getBoundingClientRect().top ?? 0;
        if (top === last) return;
        last = top;
      }
    });
  }

  function headerBottom(page: Page): Promise<number> {
    return page.evaluate(() => document.querySelector('header')!.getBoundingClientRect().bottom);
  }

  // Je Seite, woran man sieht, dass ihr Inhalt geladen ist (sonst wäre das Letzte im Inhalt ein Tab)
  const cases = [
    {
      who: 'user',
      path: '/konto',
      ready: (page: Page) => page.getByRole('button', { name: 'Passwort ändern' }),
    },
    {
      who: 'user',
      path: '/buchungen',
      ready: (page: Page) => page.getByRole('tabpanel').getByRole('listitem').first(),
    },
    {
      who: 'admin',
      path: '/verwaltung/buchungen',
      ready: (page: Page) => page.getByRole('button', { name: /^Buchung von / }).first(),
    },
  ] as const;
  for (const { who, path, ready } of cases) {
    test(`Tastatur rückwärts durch ${path} (${who}) bei 150 und 200 %: kein Halt unter dem Header`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await signIn(page, seedUsers[who]);
      for (const percent of [150, 200]) {
        await open(page, path);
        await expect(ready(page)).toBeVisible();
        await enlarge(page, percent);
        // Vom letzten Bedienelement im Inhalt rückwärts, bis der Fokus wieder im Header ist. Ans Ende
        // ohne die Taste Ende: Chrome scrollt damit weich, und der Test liefe dem Scrollen voraus
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await page.evaluate(() => {
          const all = [
            ...document.querySelectorAll<HTMLElement>(
              'main a[href], main button:not([disabled]), main input:not([type="hidden"]):not([disabled]), main select',
            ),
          ].filter((element) => element.checkVisibility());
          all[all.length - 1]!.focus();
        });
        await settled(page);
        let stops = 0;
        for (let step = 0; step < 40; step += 1) {
          await page.keyboard.press('Shift+Tab');
          await settled(page);
          const stop = await page.evaluate(() => {
            const element = document.activeElement!;
            const box = element.getBoundingClientRect();
            const tabbar = document.querySelector('nav[aria-label="Bereiche"]')!;
            // Was über der Mitte liegt (waagrecht ins Fenster geholt: die Verwaltung scrollt bei
            // 200 % seitlich, siehe TASKS.md INT-14 „Offen“; darum hier nicht expectFocusVisible)
            const x = Math.min(Math.max(box.left + box.width / 2, 1), window.innerWidth - 1);
            const onTop = document.elementFromPoint(x, (box.top + box.bottom) / 2);
            return {
              inMain: Boolean(element.closest('main')),
              top: box.top,
              bottom: box.bottom,
              headerBottom: document.querySelector('header')!.getBoundingClientRect().bottom,
              tabbarTop: tabbar.getBoundingClientRect().top,
              covered: !onTop || !(element.contains(onTop) || onTop.contains(element)),
            };
          });
          if (!stop.inMain) break;
          stops += 1;
          const where = `${path} bei ${percent} %, ${await focusedName(page)}`;
          expect(stop.covered, `Mitte verdeckt (${where})`).toBe(false);
          // Ganz frei zwischen Header und Tab-Leiste, wenn es dort Platz hat
          if (stop.bottom - stop.top <= stop.tabbarTop - stop.headerBottom) {
            expect(stop.top, `oben frei (${where})`).toBeGreaterThanOrEqual(
              stop.headerBottom - 0.5,
            );
            expect(stop.bottom, `unten frei (${where})`).toBeLessThanOrEqual(stop.tabbarTop + 0.5);
          } else {
            expect(stop.bottom, `nicht ganz verdeckt (${where})`).toBeGreaterThan(
              stop.headerBottom,
            );
          }
        }
        expect(stops, `Halte im Inhalt (${path} bei ${percent} %)`).toBeGreaterThan(2);
      }
    });
  }

  test('„Zeit wählen“ bei 150 und 200 %: die Überschrift „Woche“ steht unter dem Header', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await pinClockToNextWeekday(page);
    const user = seedUsers.user;
    const id = await roomIdFor(page.request, user, bookingRoom.name);
    await signIn(page, user);
    for (const percent of [150, 200]) {
      await open(page, `/raeume/${id}`);
      await enlarge(page, percent);
      await page.getByRole('button', { name: 'Zeit wählen' }).click();
      const week = page.getByRole('heading', { level: 2, name: 'Woche' });
      await expect(week).toBeFocused();
      const bottom = await headerBottom(page);
      expect((await week.boundingBox())!.y, `„Woche“ bei ${percent} %`).toBeGreaterThanOrEqual(
        bottom - 0.5,
      );
    }
  });

  test.describe('Toast', () => {
    // Eindeutig je Lauf; die API räumt danach auf
    const name = `E2E${Date.now().toString(36)}Kopf`;

    test.afterAll(async ({ request }) => {
      const token = await apiToken(request, seedUsers.admin);
      const response = await request.get('/api/v1/tags', { headers: authHeaders(token) });
      const tags = (await response.json()) as { id: number; name: string }[];
      for (const tag of tags.filter((entry) => entry.name === name)) {
        await request.delete(`/api/v1/admin/tags/${tag.id}`, { headers: authHeaders(token) });
      }
    });

    test('bei 375 px und 200 %: steht unter dem Header, nicht über dem Titel', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      await signIn(page, seedUsers.admin);
      await open(page, '/verwaltung/tags');
      await enlarge(page, 200);
      await page.getByLabel('Neuer Tag', { exact: true }).fill(name);
      await page.keyboard.press('Enter');
      const toast = page
        .locator('[data-sonner-toast]')
        .filter({ hasText: `Tag „${name}“ angelegt` });
      await expect(toast).toBeVisible();
      const bottom = await headerBottom(page);
      // Bis er steht; mit dem gerechneten Abstand blieb er bei 123 px, über dem Titel
      await expect
        .poll(async () => (await toast.boundingBox())!.y, { message: 'Oberkante des Toasts' })
        .toBeGreaterThanOrEqual(bottom);
    });
  });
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
