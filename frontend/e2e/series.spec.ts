import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { bookRoom, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { pinClockToNextWeekday, viennaDayAt, viennaIsoDay } from './support/clock';
import { expectFocusVisible, focusedName } from './support/focus';
import { seedRoom, seedUsers } from './support/seed';

/**
 * Serienbuchungen (INT-94; Vertrag in docs/serienbuchungen.md): „Wiederholen“ im Buchungsdialog,
 * Terminliste mit Zeichen und Wort je Termin, Buchen der freien Termine, Ergebnis mit Live-Region,
 * Schild „Serie“ unter „Meine Buchungen“ und Stornieren „Diesen und alle folgenden“; Studierende
 * sehen „Wiederholen“ nicht. Jeder Schritt mit axe.
 *
 * Alle Tests nutzen IV-1.02 Besprechung (Schlüsselbox, im Seed ohne Buchungen, kein anderer Test
 * bucht ihn), jeder zu einer eigenen Uhrzeit, weil die Tests parallel laufen. Die Uhr im Browser
 * steht auf dem nächsten Werktag um 09:50 (`pinClockToNextWeekday`); der Server rechnet mit seiner
 * echten Uhr, für ihn liegt jeder Termin in der Zukunft. Die Tests stornieren ihre Serien und
 * Buchungen am Ende über die API, damit ein zweiter Lauf gegen dasselbe Backend wieder freie Zeit
 * findet.
 */

const seriesRoom = seedRoom('IV-1.02 Besprechung');
/** Raum für Studierende, den außer einer Prüfung der Raumliste kein Test braucht. */
const studentRoom = seedRoom('IV-1.06 Projektraum');

/** Drückt Tab (bzw. Umschalt+Tab), bis `target` den Fokus hat; jeder Schritt mit sichtbarem Fokus. */
async function tabTo(page: Page, target: Locator, key: 'Tab' | 'Shift+Tab' = 'Tab') {
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press(key);
    if (await target.evaluate((element) => element === document.activeElement)) {
      await expectFocusVisible(page);
      return;
    }
  }
  throw new Error(`Nach 40× ${key} nicht am Ziel, Fokus auf ${await focusedName(page)}`);
}

/** Wiener Wochentag und kurzer Tag wie in der App („montags“, „Mo., 16. Nov.“). */
function words(date: Date, reference: Date) {
  const zone = { timeZone: 'Europe/Vienna' } as const;
  const weekday = new Intl.DateTimeFormat('de-AT', { ...zone, weekday: 'long' }).format(date);
  const year = (value: Date) =>
    new Intl.DateTimeFormat('de-AT', { ...zone, year: 'numeric' }).format(value);
  const day = new Intl.DateTimeFormat('de-AT', {
    ...zone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(year(date) === year(reference) ? {} : { year: 'numeric' }),
  }).format(date);
  return { adverb: `${weekday.toLowerCase()}s`, day };
}

/** Storniert eine Serie über die API (alle aktiven Termine); Aufräumen am Ende eines Tests. */
async function cancelSeriesViaApi(request: APIRequestContext, id: number | undefined) {
  if (id === undefined) return;
  const token = await apiToken(request, seedUsers.user);
  await request.delete(`/api/v1/booking-series/${id}`, { headers: authHeaders(token) });
}

/** Öffnet den Buchungsdialog des Raums über „Jetzt buchen“, nur mit der Tastatur. */
async function openBookingDialog(page: Page, roomId: number): Promise<Locator> {
  await page.goto(`/raeume/${roomId}`);
  const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
  await expect(bookNow).toBeVisible();
  await bookNow.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
  await expect(sheet.getByRole('button', { name: 'Standort ändern' })).toBeVisible();
  return sheet;
}

test.describe('Serienbuchung', () => {
  test('Lena bucht vier Wochen mit der Tastatur: Terminliste, Ergebnis, Schild unter „Meine Buchungen“', async ({
    page,
  }) => {
    const { now, isoDay } = await pinClockToNextWeekday(page);
    const roomId = await roomIdFor(page.request, seedUsers.user, seriesRoom.name);
    // Vier Dienstage (bzw. der Wochentag von morgen) um 20:00; den dritten bucht vorher die
    // Verwaltung über die API, die Seite weiß davon noch nichts
    const starts = [0, 7, 14, 21].map((days) => viennaDayAt(isoDay, days, 20));
    const blocked = await bookRoom(
      page.request,
      seedUsers.admin,
      roomId,
      starts[2]!,
      viennaDayAt(isoDay, 14, 21),
    );
    let seriesId: number | undefined;
    try {
      await signIn(page, seedUsers.user);
      const sheet = await openBookingDialog(page, roomId);

      // Tag, Beginn und Ende in die Felder (das Format der Zeitfelder hängt an der Sprache des
      // Browsers), alles Weitere mit Tab, Leertaste und Enter
      await sheet.getByLabel('Datum', { exact: true }).fill(isoDay);
      await sheet.getByLabel('Beginn', { exact: true }).fill('20:00');
      await sheet.getByLabel('Ende', { exact: true }).fill('21:00');
      await sheet.getByLabel('Ende', { exact: true }).focus();
      const weekly = sheet.getByRole('button', { name: 'Jede Woche' });
      await tabTo(page, weekly);
      await page.keyboard.press('Space');
      await expect(weekly).toHaveAttribute('aria-pressed', 'true');
      const until = sheet.getByLabel('Bis', { exact: true });
      await tabTo(page, until);
      await until.fill(viennaIsoDay(starts[3]!));

      // Die Liste: vier Termine, je mit Zeichen und Wort, der dritte belegt mit Grund und Vorschlag
      const list = sheet.getByRole('list', { name: 'Termine' });
      const items = list.getByRole('listitem');
      await expect(items).toHaveCount(4);
      await expect(sheet.getByText('4 Termine: 3 frei, 1 belegt.')).toBeVisible();
      for (const index of [0, 1, 3]) await expect(items.nth(index)).toContainText('Frei');
      await expect(items.nth(2)).toContainText('Belegt');
      await expect(items.nth(2)).toContainText('Der Raum ist in diesem Zeitraum bereits gebucht.');
      await expect(items.nth(2)).toContainText('Stattdessen frei:');
      await expect(items.nth(0).locator('svg[data-glyph="ring"]')).toHaveCount(1);
      await expect(items.nth(2).locator('svg[data-glyph="full"]')).toHaveCount(1);
      // Die Live-Region des Formulars sagt die Zahlen einmal an
      await expect(sheet.getByRole('status').first()).toHaveText(
        'Vorschau der Serie: 4 Termine, 3 frei, 1 belegt.',
      );
      await waitUntilStill(sheet);
      await expectNoAxeViolations(page, 'Buchungsdialog mit Terminliste der Serie');

      // Weiter mit Tab bis zur Hauptaktion; sie nennt die Zahl der freien Termine
      const book = sheet.getByRole('button', { name: '3 Termine buchen' });
      await tabTo(page, book);
      const created = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          response.url().endsWith('/api/v1/booking-series'),
      );
      await page.keyboard.press('Enter');
      const response = await created;
      expect(response.status()).toBe(201);
      seriesId = ((await response.json()) as { series: { id: number } }).series.id;

      const done = page.getByRole('dialog', { name: 'Serie gebucht' });
      await expect(done.getByText('3 Termine gebucht')).toBeVisible();
      const skippedDay = words(starts[2]!, now).day;
      await expect(done.getByRole('region', { name: 'Nicht gebucht' })).toContainText(
        `${skippedDay}: Der Raum ist in diesem Zeitraum bereits gebucht.`,
      );
      await expect(done.getByRole('button', { name: 'Fertig' })).toBeFocused();
      const { adverb } = words(starts[0]!, now);
      const ending = skippedDay.endsWith('.') ? '' : '.';
      await expect(done.getByRole('status')).toHaveText(
        `Serie gebucht: 3 Termine in ${seriesRoom.name}, ${adverb} 20:00 bis 21:00. Nicht gebucht: 1 Termin, ${skippedDay}${ending}`,
      );
      await waitUntilStill(done);
      await expectNoAxeViolations(page, 'Ergebnis der Serie');

      // „Zu meinen Buchungen“ führt in den Reiter „Kommend“: jeder Termin mit Schild „Serie“
      await page.keyboard.press('Shift+Tab');
      await expect(done.getByRole('link', { name: 'Zu meinen Buchungen' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('tab', { name: /^Kommend/ })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      const rows = page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ hasText: seriesRoom.name })
        .filter({ hasText: '20:00 bis 21:00' });
      await expect(rows).toHaveCount(3);
      await expect(rows.first()).toContainText('Serie');
      await expect(rows.first()).toContainText('jede Woche, Termin 1 von 4');
      await expect(rows.nth(1)).toContainText('Termin 2 von 4');
      await expect(rows.nth(2)).toContainText('Termin 4 von 4');
      // „hinter-einander“ mit weichem Trennstrich (U+00AD), damit es bei 320 px und 200 % nicht
      // mitten im Wort umbricht
      await expect(
        page.getByText(
          /^Bei Serien gilt: Checkst du an zwei Terminen hinter\u00ADeinander nicht ein/,
        ),
      ).toBeVisible();
      await expectNoAxeViolations(page, 'Meine Buchungen mit Serie');
    } finally {
      await cancelSeriesViaApi(page.request, seriesId);
      const admin = await apiToken(page.request, seedUsers.admin);
      await page.request.delete(`/api/v1/bookings/${blocked.id}`, {
        headers: authHeaders(admin),
      });
    }
  });

  test('Studierende sehen „Wiederholen“ nicht, und die API lehnt ihre Serie ab', async ({
    page,
  }) => {
    const { isoDay } = await pinClockToNextWeekday(page);
    const roomId = await roomIdFor(page.request, seedUsers.student, studentRoom.name);
    await signIn(page, seedUsers.student);
    const sheet = await openBookingDialog(page, roomId);
    await expect(sheet.getByRole('group', { name: 'Dauer' })).toBeVisible();
    await expect(sheet.getByRole('group', { name: 'Wiederholen' })).toHaveCount(0);
    await expect(sheet.getByText('Wiederholen')).toHaveCount(0);
    await expect(sheet.getByRole('button', { name: 'Buchen', exact: true })).toBeVisible();

    // Auch an der Oberfläche vorbei gibt es keine Serie (Rolle aus der Datenbank)
    const token = await apiToken(page.request, seedUsers.student);
    const response = await page.request.post('/api/v1/booking-series/preview', {
      headers: authHeaders(token),
      data: {
        roomId,
        start: viennaDayAt(isoDay, 0, 12).toISOString(),
        end: viennaDayAt(isoDay, 0, 13).toISOString(),
        rhythm: 'WEEKLY',
        until: viennaIsoDay(viennaDayAt(isoDay, 14, 12)),
      },
    });
    expect(response.status()).toBe(403);
    expect(((await response.json()) as { detail: string }).detail).toBe(
      'Serienbuchungen sind für Studierende nicht möglich.',
    );
  });

  test('Scheitert die Terminliste, hilft „Erneut prüfen“ mit der Tastatur weiter', async ({
    page,
  }) => {
    const { isoDay } = await pinClockToNextWeekday(page);
    const roomId = await roomIdFor(page.request, seedUsers.user, seriesRoom.name);
    // Die Vorschau scheitert, bis `fail` aus ist; gebucht wird nichts
    let fail = true;
    await page.route('**/api/v1/booking-series/preview', (route) =>
      fail
        ? route.fulfill({
            status: 503,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              type: 'about:blank',
              title: 'Service Unavailable',
              status: 503,
            }),
          })
        : route.continue(),
    );
    await signIn(page, seedUsers.user);
    const sheet = await openBookingDialog(page, roomId);
    await sheet.getByLabel('Datum', { exact: true }).fill(isoDay);
    await sheet.getByLabel('Beginn', { exact: true }).fill('16:00');
    await sheet.getByLabel('Ende', { exact: true }).fill('16:30');
    await sheet.getByRole('button', { name: 'Jede Woche' }).click();
    await sheet.getByLabel('Bis', { exact: true }).fill(viennaIsoDay(viennaDayAt(isoDay, 14, 16)));

    const retry = sheet.getByRole('button', { name: 'Erneut prüfen' });
    await expect(retry).toBeVisible();
    // Eine höfliche Live-Region für alles, keine Warnung mit `role="alert"`
    await expect(sheet.getByRole('alert')).toHaveCount(0);
    await expect(sheet.getByRole('status').first()).toHaveText(
      /^Die Termine lassen sich gerade nicht prüfen\./,
    );
    await waitUntilStill(sheet);
    await expectNoAxeViolations(page, 'Buchungsdialog, Terminliste gescheitert');

    // Mit der Tastatur: der Fokus landet auf „Termine“, nicht am Anfang des Dialogs
    fail = false;
    await retry.focus();
    await page.keyboard.press('Enter');
    await expect(sheet.getByRole('list', { name: 'Termine' }).getByRole('listitem')).toHaveCount(3);
    await expect(sheet.getByRole('heading', { level: 3, name: 'Termine' })).toBeFocused();
    await expect(sheet.getByRole('status').first()).toHaveText(/^Vorschau der Serie: 3 Termine/);
  });

  test('„Diesen und alle folgenden“ storniert zwei von drei Terminen, nur mit der Tastatur', async ({
    page,
  }) => {
    const { isoDay } = await pinClockToNextWeekday(page);
    const roomId = await roomIdFor(page.request, seedUsers.user, seriesRoom.name);
    const token = await apiToken(page.request, seedUsers.user);
    // Drei Wochen, je 21:00 bis 22:00, ab dem Werktag der Uhr (über die API)
    const created = await page.request.post('/api/v1/booking-series', {
      headers: authHeaders(token),
      data: {
        roomId,
        start: viennaDayAt(isoDay, 0, 21).toISOString(),
        end: viennaDayAt(isoDay, 0, 22).toISOString(),
        rhythm: 'WEEKLY',
        until: viennaIsoDay(viennaDayAt(isoDay, 14, 21)),
      },
    });
    expect(created.status(), 'Serie über die API').toBe(201);
    const { series } = (await created.json()) as {
      series: { id: number; occurrences: { bookingId: number | null }[] };
    };
    expect(series.occurrences.every((occurrence) => occurrence.bookingId !== null)).toBe(true);
    try {
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen?ansicht=kommend');
      const rows = page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ hasText: seriesRoom.name })
        .filter({ hasText: '21:00 bis 22:00' });
      await expect(rows).toHaveCount(3);
      const second = rows.filter({ hasText: 'Termin 2 von 3' });
      const cancel = second.getByRole('button', { name: /stornieren$/ });
      await cancel.focus();
      await page.keyboard.press('Enter');

      const dialog = page.getByRole('alertdialog', { name: 'Termin stornieren?' });
      await waitUntilStill(dialog);
      const one = dialog.getByRole('radio', { name: 'Nur diesen Termin' });
      const following = dialog.getByRole('radio', { name: 'Diesen und alle folgenden' });
      await expect(one).toBeFocused();
      await expect(one).toBeChecked();
      await expect(following).toHaveAccessibleDescription(/^2 Termine, der letzte am /);
      await expectNoAxeViolations(page, 'Stornieren eines Serientermins');

      // Pfeil nach unten wählt die zweite Wahl, Tab führt über „Behalten“ zu „Stornieren“
      await page.keyboard.press('ArrowDown');
      await expect(following).toBeChecked();
      await tabTo(page, dialog.getByRole('button', { name: 'Stornieren' }));
      const deleted = page.waitForRequest(
        (request) =>
          request.method() === 'DELETE' &&
          request.url().includes(`/api/v1/booking-series/${series.id}?from=`),
      );
      await page.keyboard.press('Enter');
      await deleted;

      await expect(page.getByText('2 Termine storniert')).toBeVisible();
      await expect(dialog).toBeHidden();
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText('Termin 1 von 3');

      // Auf dem Server: der erste aktiv, die beiden folgenden storniert, die Serie läuft weiter
      const read = await page.request.get(`/api/v1/booking-series/${series.id}`, {
        headers: authHeaders(token),
      });
      const after = (await read.json()) as {
        status: string;
        occurrences: { status: string | null }[];
      };
      expect(after.occurrences.map((occurrence) => occurrence.status)).toEqual([
        'RESERVED',
        'CANCELLED',
        'CANCELLED',
      ]);
      expect(after.status).toBe('ACTIVE');
    } finally {
      await cancelSeriesViaApi(page.request, series.id);
    }
  });

  for (const percent of [100, 150, 200]) {
    test(`Terminliste bei 320 px und ${percent} % Schrift ohne seitliches Scrollen`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 720 });
      const { isoDay } = await pinClockToNextWeekday(page);
      const roomId = await roomIdFor(page.request, seedUsers.user, seriesRoom.name);
      // Schriftgröße wie in den Einstellungen des Browsers: alle Größen der App sind in rem
      await page.addInitScript((size) => {
        document.addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.fontSize = `${size}%`;
        });
      }, percent);
      await signIn(page, seedUsers.user);
      const sheet = await openBookingDialog(page, roomId);
      // Nur ansehen, nicht buchen: eine eigene Uhrzeit je Schriftgröße, eine Woche später
      const hour = { 100: 17, 150: 18, 200: 19 }[percent]!;
      await sheet.getByLabel('Beginn', { exact: true }).fill(`${hour}:00`);
      await sheet.getByLabel('Ende', { exact: true }).fill(`${hour}:30`);
      await sheet.getByRole('button', { name: 'Alle 2 Wochen' }).click();
      await sheet
        .getByLabel('Bis', { exact: true })
        .fill(viennaIsoDay(viennaDayAt(isoDay, 28, 12)));
      const items = sheet.getByRole('list', { name: 'Termine' }).getByRole('listitem');
      await expect(items).toHaveCount(3);
      await items.last().scrollIntoViewIfNeeded();
      await waitUntilStill(sheet);

      // Nichts im Dialog ragt über den rechten Rand, und die Seite scrollt im Dialog nicht seitlich
      const overflow = await sheet.evaluate((dialog) => {
        const width = document.documentElement.clientWidth;
        return [...dialog.querySelectorAll('*')]
          .filter((element) => element.getBoundingClientRect().right > width + 0.5)
          .map(
            (element) => `${element.tagName.toLowerCase()} „${element.textContent?.slice(0, 30)}“`,
          );
      });
      expect(overflow, 'Elemente rechts außerhalb von 320 px').toEqual([]);
      if (percent === 100) {
        // Am Handy: Tag und Zeit in einer Zeile, der Status darunter
        const first = items.first();
        const day = await first.getByText(/^\w{2}\., \d+\. /).boundingBox();
        const time = await first.getByText(`${hour}:00 bis ${hour}:30`).boundingBox();
        const status = await first.getByText(/^(Frei|Belegt|Nicht möglich)$/).boundingBox();
        expect(Math.abs(day!.y - time!.y)).toBeLessThan(8);
        expect(status!.y).toBeGreaterThan(time!.y + time!.height - 2);
        await expectNoAxeViolations(page, 'Terminliste bei 320 px');
      }
    });
  }
});
