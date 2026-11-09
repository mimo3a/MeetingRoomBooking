import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bookRoom, roomIdFor, type ApiMyBooking } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { weekdayAt } from './support/clock';
import { seedRoom, seedUsers } from './support/seed';

/**
 * Kalenderexport (INT-41) als Mitarbeiterin (Lena): eine kommende Buchung als `.ics`-Datei aus
 * „Meine Buchungen“ (Inhalt geprüft, kein Boxcode) und das Kalender-Abo mit Link erstellen,
 * kopieren, abrufen ohne Anmeldung, ersetzen und beenden, mit axe in jedem Zustand. Die Tests
 * laufen nacheinander, weil das Abo pro Person einmal da ist; sie nutzen einen Raum mit
 * Schlüsselbox, den kein anderer Test bucht, spät am Abend.
 */
test.describe.configure({ mode: 'serial' });

/** Schlüsselbox mit Code im Seed: der Code darf in keiner Datei stehen. */
const keyboxRoom = seedRoom('IV-1.02 Besprechung');

/** `JJJJMMTT` in Wien. */
function viennaDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' })
    .format(date)
    .replace(/-/g, '');
}

async function cancel(page: Page, booking: ApiMyBooking): Promise<void> {
  const token = await apiToken(page.request, seedUsers.user);
  await page.request.delete(`/api/v1/bookings/${booking.id}`, { headers: authHeaders(token) });
}

/**
 * axe von oben: Die Regel target-size zählt einen Link, der beim Scrollen halb unter dem festen
 * Header liegt, als zu klein. Wohin die Seite scrollt, hängt am Fokus (er springt in den Abschnitt
 * unter der Liste) und an der Zahl der Buchungen, die parallele Tests gerade anlegen.
 */
async function expectNoAxeViolationsFromTop(page: Page, where: string): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoAxeViolations(page, where);
}

/** `BookingCalendar.UID_DOMAIN`: hängt nicht an der Adresse der App. */
const UID_DOMAIN = 'raumbuchung.mci.edu';

/** Wie eine Kalender-App: ohne Anmeldung, ohne `Origin` und `Referer`, nur mit dem Link. */
async function fetchLikeACalendarApp(url: string): Promise<{ status: number; text: string }> {
  const response = await fetch(url, { redirect: 'manual' });
  return { status: response.status, text: await response.text() };
}

/** Werte einer Eigenschaft im entfalteten Kalender, z. B. alle `URL:`. */
function values(calendar: string, name: string): string[] {
  return calendar
    .replace(/\r\n /g, '')
    .split('\r\n')
    .filter((line) => line.startsWith(`${name}:`))
    .map((line) => line.slice(name.length + 1));
}

/**
 * Abstand von der Unterkante von „Link kopieren“ bis zum Hinweis „Wer den Link kennt …“ darunter.
 * Der Hinweis ist das äußerste Element, dessen Text mit diesem Satz beginnt.
 */
async function gapBelowCopyButton(page: Page): Promise<number> {
  return page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === 'Link kopieren',
    )!;
    const sentence = [...document.querySelectorAll('section *')].find((element) =>
      element.textContent?.trim().startsWith('Wer den Link kennt'),
    )!;
    let notice: Element = sentence;
    while (notice.parentElement?.textContent?.trim().startsWith('Wer den Link kennt')) {
      notice = notice.parentElement;
    }
    return notice.getBoundingClientRect().top - button.getBoundingClientRect().bottom;
  });
}

/** Ein Abo von früheren Läufen gegen eine bleibende Datenbank beenden. */
async function noFeed(page: Page): Promise<void> {
  const token = await apiToken(page.request, seedUsers.user);
  const response = await page.request.delete('/api/v1/me/calendar-feed', {
    headers: authHeaders(token),
  });
  expect(response.status(), 'Abo vorab beenden').toBe(204);
}

/** Der Code der Box, wie ihn die Zeile in „Meine Buchungen“ zeigt. */
async function boxCodeShown(row: Locator): Promise<string> {
  const text = (await row.textContent()) ?? '';
  const code = /Code der Schlüsselbox\s*(\d{4})/.exec(text)?.[1];
  expect(code, 'Boxcode steht in der Zeile').toBeDefined();
  return code!;
}

test.describe('Kalenderexport', () => {
  test('kommende Buchung als Kalenderdatei: Raum, Ort, Wiener Zeit, Zutritt ohne Code', async ({
    page,
  }) => {
    const start = weekdayAt(5, 20);
    const roomId = await roomIdFor(page.request, seedUsers.user, keyboxRoom.name);
    const booking = await bookRoom(page.request, seedUsers.user, roomId, start, weekdayAt(5, 21));
    try {
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen?ansicht=kommend');
      const row = page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ hasText: keyboxRoom.name })
        .filter({ hasText: '20:00 bis 21:00' });
      await expect(row).toContainText('Code der Schlüsselbox');
      const code = await boxCodeShown(row);

      const button = row.getByRole('button', { name: /^Zum Kalender hinzufügen: IV-1\.02/ });
      await expect(button).toHaveText('Zum Kalender hinzufügen');
      const downloading = page.waitForEvent('download');
      await button.click();
      const download = await downloading;
      const day = viennaDay(start);

      expect(download.suggestedFilename()).toBe(
        `raumbuchung-${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}-IV-1.02-Besprechung.ics`,
      );
      // Ob der Browser speichert, weiß die Seite nicht; sie sagt nur, dass die Datei da ist
      await expect(
        row.getByText(
          'Kalenderdatei geladen. Öffne sie aus deinen Downloads, um den Termin in deinen Kalender zu übernehmen.',
        ),
      ).toBeVisible();

      const bytes = await readFile((await download.path())!);
      const text = bytes.toString('utf8');
      // RFC 5545: CRLF, höchstens 75 Oktette je Zeile, Pflichtangaben, Wiener Zeit mit Zone
      expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
      expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
      expect(text).not.toMatch(/[^\r]\n/);
      for (const line of text.split('\r\n')) {
        expect(Buffer.byteLength(line, 'utf8'), line).toBeLessThanOrEqual(75);
      }
      const unfolded = text.replace(/\r\n /g, '');
      expect(unfolded).toContain('METHOD:PUBLISH');
      expect(unfolded).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Vienna');
      expect(unfolded).toContain(`UID:buchung-${booking.id}@${UID_DOMAIN}\r\n`);
      expect(unfolded).toContain(`DTSTART;TZID=Europe/Vienna:${day}T200000`);
      expect(unfolded).toContain(`DTEND;TZID=Europe/Vienna:${day}T210000`);
      expect(unfolded).toContain('STATUS:CONFIRMED');
      expect(unfolded).toContain('SUMMARY:Raumbuchung IV-1.02 Besprechung');
      expect(unfolded).toMatch(/LOCATION:IV-1\.02 Besprechung\\, 1\. Obergeschoss\\, MCI IV/);
      expect(unfolded).toContain(
        'Den Code der Box siehst du in der App unter „Meine Buchungen“\\, er steht aus Sicherheitsgründen nicht im Kalender.',
      );
      expect(unfolded).toContain('Check-in: von 20:00 bis 20:05 in der App');
      // Der Link zurück zeigt auf die App (dieselbe Adresse wie das Abo), nie auf die API dahinter
      const app = new URL(page.url()).origin;
      expect(values(text, 'URL')).toEqual([`${app}/buchungen`]);
      // Der Code aus der Zeile steht nirgends in der Datei
      expect(text).not.toContain(code);
    } finally {
      await cancel(page, booking);
    }
  });

  test('Kalender-Abo: Link erstellen, kopieren, ohne Anmeldung abrufen, ersetzen und beenden', async ({
    page,
    context,
  }) => {
    await noFeed(page);
    const roomId = await roomIdFor(page.request, seedUsers.user, keyboxRoom.name);
    const booking = await bookRoom(
      page.request,
      seedUsers.user,
      roomId,
      weekdayAt(6, 20),
      weekdayAt(6, 21),
    );
    try {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen');
      const section = page.getByRole('region', { name: 'Kalender-Abo' });
      const create = section.getByRole('button', { name: 'Link erstellen' });
      await expect(create).toBeVisible();
      await expectNoAxeViolationsFromTop(page, 'Meine Buchungen, Kalender-Abo ohne Link');

      // Per Tastatur: Fokus auf „Link erstellen“, Enter; danach steht der Fokus im Feld mit dem Link
      await create.focus();
      await page.keyboard.press('Enter');
      const field = section.getByRole('textbox', { name: 'Dein Kalender-Link' });
      await expect(field).toBeFocused();
      const first = await field.inputValue();
      expect(first).toMatch(/\/api\/v1\/bookings\/me\.ics\?token=[A-Za-z0-9_-]{43}$/);
      await expect(section.getByRole('link', { name: 'In Kalender-App öffnen' })).toHaveAttribute(
        'href',
        first.replace(/^https?:/, 'webcal:'),
      );
      await expectNoAxeViolationsFromTop(page, 'Meine Buchungen, Kalender-Abo mit neuem Link');

      // Unter den Schaltflächen derselbe Abstand wie überall im Abschnitt, solange die Meldung
      // zum Kopieren leer ist (vorher zählte die leere Region als eigener Platz: doppelter Abstand)
      expect(
        await gapBelowCopyButton(page),
        'Abstand unter „Link kopieren“ in px',
      ).toBeLessThanOrEqual(16.5);
      await section.getByRole('button', { name: 'Link kopieren' }).click();
      await expect(
        section.getByText('Link kopiert. Füge ihn jetzt in deinem Kalender ein.'),
      ).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first);

      // Abrufen wie eine Kalender-App: ohne Anmeldung, nur mit dem Link
      const feed = await page.request.get(first);
      expect(feed.status(), 'Abo abrufen').toBe(200);
      expect(feed.headers()['content-type']).toMatch(/^text\/calendar;\s*charset=utf-8$/i);
      const calendar = (await feed.text()).replace(/\r\n /g, '');
      expect(calendar).toContain('X-WR-CALNAME:MCI Raumbuchung');
      expect(calendar).toContain(`UID:buchung-${booking.id}@${UID_DOMAIN}\r\n`);
      expect(calendar).not.toMatch(/Code der Schlüsselbox\s*\d/);
      // Ohne Origin und Referer (so fragt eine Kalender-App): jeder Link im Termin zeigt auf die
      // App unter der Adresse des Abos, nicht auf die API dahinter
      const appOrigin = new URL(first).origin;
      const asApp = await fetchLikeACalendarApp(first);
      expect(asApp.status, 'Abo wie eine Kalender-App').toBe(200);
      expect(new Set(values(asApp.text, 'URL'))).toEqual(new Set([`${appOrigin}/buchungen`]));
      expect(asApp.text.replace(/\r\n /g, '')).toContain(
        `Zutritt\\, Check-in und Stornieren in der App: ${appOrigin}/buchungen`,
      );
      // HEAD wie GET, ohne Anmeldung (manche Clients fragen so erst nach)
      const head = await page.request.head(first);
      expect(head.status(), 'HEAD auf das Abo').toBe(200);
      expect(head.headers()['content-type']).toMatch(/^text\/calendar/i);

      // Nach dem Neuladen: kein Link mehr, aber der Stand mit dem Abruf
      await page.reload();
      await expect(section).toContainText('Kalender-Abo aktiv.');
      await expect(section).toContainText('Zuletzt von einer Kalender-App abgerufen heute um');
      await expect(section.getByRole('textbox')).toHaveCount(0);

      // Neuer Link nur nach Rückfrage; danach gilt der alte nicht mehr
      const renew = section.getByRole('button', { name: 'Neuen Link erstellen' });
      await renew.click();
      const renewDialog = page.getByRole('alertdialog', { name: 'Neuen Link erstellen?' });
      await waitUntilStill(renewDialog);
      await expect(renewDialog.getByRole('button', { name: 'Behalten' })).toBeFocused();
      // Beide Schaltflächen liegen im Dialog (ab `sm:` nebeneinander; „Alten Link behalten“ ragte
      // bei 1280 px 22 px links hinaus)
      await expectButtonsInside(renewDialog);
      await expectNoAxeViolations(page, 'Meine Buchungen, Neuen Link erstellen?');
      await renewDialog.getByRole('button', { name: 'Neuen Link erstellen' }).click();
      await expect(renewDialog).toBeHidden();
      await expect(field).toBeFocused();
      const second = await field.inputValue();
      expect(second).not.toBe(first);
      expect((await page.request.get(first)).status(), 'alter Link').toBe(404);
      expect((await page.request.get(second)).status(), 'neuer Link').toBe(200);

      // Abo beenden: der Link gilt nicht mehr, „Link erstellen“ ist wieder da und hat den Fokus
      await section.getByRole('button', { name: 'Abo beenden' }).click();
      const revokeDialog = page.getByRole('alertdialog', { name: 'Kalender-Abo beenden?' });
      await waitUntilStill(revokeDialog);
      await expect(revokeDialog.getByRole('button', { name: 'Behalten' })).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(revokeDialog).toBeHidden();
      await expect(create).toBeFocused();
      expect((await page.request.get(second)).status(), 'beendeter Link').toBe(404);
      await expectNoAxeViolationsFromTop(page, 'Meine Buchungen, Kalender-Abo beendet');
    } finally {
      await noFeed(page);
      await cancel(page, booking);
    }
  });

  test('am Handy (320 px) scrollt mit dem Link nichts seitlich, auch mit großer Schrift', async ({
    page,
  }) => {
    await noFeed(page);
    const roomId = await roomIdFor(page.request, seedUsers.user, keyboxRoom.name);
    const booking = await bookRoom(
      page.request,
      seedUsers.user,
      roomId,
      weekdayAt(7, 20),
      weekdayAt(7, 21),
    );
    try {
      await page.setViewportSize({ width: 320, height: 720 });
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen?ansicht=kommend');
      const section = page.getByRole('region', { name: 'Kalender-Abo' });
      await section.getByRole('button', { name: 'Link erstellen' }).click();
      await expect(section.getByRole('textbox', { name: 'Dein Kalender-Link' })).toBeFocused();
      await expect(
        page.getByRole('button', { name: /^Zum Kalender hinzufügen: IV-1\.02/ }).first(),
      ).toBeVisible();

      const overflow = () =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
      expect(await overflow(), 'seitliches Scrollen in px').toBeLessThanOrEqual(0);
      await expectNoAxeViolationsFromTop(page, 'Meine Buchungen, Kalender-Abo am Handy');

      // Größere Standardschrift im Browser (150 % „Sehr groß“, 200 %): lange Beschriftungen wie
      // „Zum Kalender hinzufügen“ brechen um, statt die Seite breiter zu machen
      for (const size of ['150%', '200%']) {
        await page.evaluate((value) => {
          document.documentElement.style.fontSize = value;
        }, size);
        expect(
          await overflow(),
          `seitliches Scrollen in px bei ${size} Schrift`,
        ).toBeLessThanOrEqual(0);
      }
    } finally {
      await noFeed(page);
      await cancel(page, booking);
    }
  });
});

/** Jede Schaltfläche im Dialog liegt ganz in seinem Rahmen (nichts ragt seitlich hinaus). */
async function expectButtonsInside(dialog: Locator): Promise<void> {
  const frame = await dialog.boundingBox();
  expect(frame, 'Rahmen des Dialogs').not.toBeNull();
  for (const button of await dialog.getByRole('button').all()) {
    const box = await button.boundingBox();
    const name = (await button.textContent())?.trim() ?? '';
    expect(box, name).not.toBeNull();
    expect(box!.x, `${name}: links im Dialog`).toBeGreaterThanOrEqual(frame!.x - 0.5);
    expect(box!.x + box!.width, `${name}: rechts im Dialog`).toBeLessThanOrEqual(
      frame!.x + frame!.width + 0.5,
    );
  }
}
