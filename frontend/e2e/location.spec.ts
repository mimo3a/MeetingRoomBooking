import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { buildingIdFor, myBookings, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn, signInWithForm } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { pinClockToNextWeekday } from './support/clock';
import { bookingRoom, seedUsers, studentRoom, type SeedUser } from './support/seed';

/**
 * Standort beim Start (INT-29, Netzwerk-Regel als Simulation): Nach dem Anmelden fragt die App
 * „Wo bist du gerade?“, als Simulation gekennzeichnet; die Wahl gilt für den Tab, über den Header
 * jederzeit änderbar, und jede Anfrage trägt sie als Header `X-Simulated-Location`. Ohne Wahl gilt
 * „nicht im MCI-Netz“ mit 60 Minuten Vorlauf.
 *
 * Die Uhr im Browser steht auf dem nächsten Werktag um 09:50 (wie in den übrigen Tests). Gebucht
 * wird nur im ersten Test, als Sara in `studentRoom` (I-1.10 Fokus, im Seed ohne Buchungen und in
 * keinem anderen Test gebucht); Lena bucht in den anderen Tests zur selben Zeit, ihr Limit von zwei
 * gleichzeitigen Buchungen bliebe sonst nicht verlässlich frei. Am Ende storniert der Test die
 * Buchung wieder.
 */

/** Storniert die aktiven Buchungen einer Person in einem Raum (Aufräumen, auch Reste alter Läufe). */
async function cancelActiveBookings(request: APIRequestContext, user: SeedUser, roomId: number) {
  const token = await apiToken(request, user);
  const now = Date.now();
  for (const booking of await myBookings(request, user)) {
    const active =
      booking.status === 'CHECKED_IN' ||
      (booking.status === 'RESERVED' && Date.parse(booking.checkinDeadline) > now);
    if (booking.roomId === roomId && active) {
      await request.delete(`/api/v1/bookings/${booking.id}`, { headers: authHeaders(token) });
    }
  }
}

function locationButton(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: /^Standort \(Simulation\)/ });
}

test.describe('Standort beim Start', () => {
  test('Pop-up nach dem Anmelden, Wahl „MCI I“, „Jetzt buchen“ mit der Gehzeit bucht', async ({
    page,
  }) => {
    const student = seedUsers.student;
    const roomId = await roomIdFor(page.request, student, studentRoom.name);
    await cancelActiveBookings(page.request, student, roomId);
    const mciOne = await buildingIdFor(page.request, student, studentRoom.building);

    try {
      await pinClockToNextWeekday(page);
      await signInWithForm(page, student, { location: 'ask' });

      // Gleich nach dem Anmelden: die Frage, als Simulation gekennzeichnet, ohne Wahl „nicht im
      // MCI-Netz“ vorgewählt, je Gebäude eine Wahl mit der Folge für den Vorlauf
      const dialog = page.getByRole('dialog', { name: 'Standort' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('group', { name: 'Wo bist du gerade?' })).toBeVisible();
      await expect(dialog.getByText('Simulation', { exact: true })).toBeVisible();
      await expect(dialog).toContainText(
        'Im Betrieb erkennt das MCI-Intranet den Standort selbst.',
      );
      await expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
      const inBuilding = dialog.getByRole('radio', {
        name: `Im MCI-Netz von ${studentRoom.building}`,
        exact: true,
      });
      await expect(inBuilding).toBeVisible();
      await waitUntilStill(dialog);
      await expectNoAxeViolations(page, 'Standort-Dialog nach dem Anmelden');

      await inBuilding.check();
      await dialog.getByRole('button', { name: 'Übernehmen' }).click();
      await expect(dialog).toBeHidden();
      await expect(locationButton(page)).toHaveAccessibleName(
        `Standort (Simulation): Im MCI-Netz von ${studentRoom.building}, ändern`,
      );
      await expect(locationButton(page)).toContainText(studentRoom.building);

      // Neue Seite (lädt die App neu): kein Pop-up mehr, der Raum rechnet mit der Gehzeit
      await page.goto(`/raeume/${roomId}`);
      await expect(page.getByRole('heading', { level: 1, name: studentRoom.name })).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      // 09:50 plus 4 Min Gehzeit (und eine Minute Luft): ab 10:00
      await expect(
        page.getByText(
          `Vorschlag: 10:00 bis 11:00. Im Netz von ${studentRoom.building} (Simulation) reicht die Gehzeit als Vorlauf.`,
          { exact: false },
        ),
      ).toBeVisible();
      await expect(
        page.getByText(
          `Im Netz von ${studentRoom.building} (Simulation): buchbar ab 10:00, Gehzeit 4 Min.`,
        ),
      ).toBeVisible();

      await page.getByRole('button', { name: 'Jetzt buchen' }).click();
      const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
      await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('10:00');
      await expect(sheet.getByText(`Im MCI-Netz von ${studentRoom.building}`)).toBeVisible();
      const posted = page.waitForRequest(
        (request) => request.method() === 'POST' && request.url().endsWith('/api/v1/bookings'),
      );
      await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();
      expect((await posted).headers()['x-simulated-location']).toBe(`building:${mciOne}`);
      await expect(page.getByRole('dialog', { name: 'Buchung bestätigt' })).toContainText(
        '10:00 bis 11:00',
      );
    } finally {
      await cancelActiveBookings(page.request, student, roomId);
    }
  });

  test('„Nicht im MCI-Netz“: frühestens 60 Minuten später, im Plan gekennzeichnet; Ändern über den Header', async ({
    page,
  }) => {
    await pinClockToNextWeekday(page);
    await signInWithForm(page, seedUsers.user, { location: 'ask' });

    // Schließen ohne Wahl: „nicht im MCI-Netz“
    const dialog = page.getByRole('dialog', { name: 'Standort' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(locationButton(page)).toHaveAccessibleName(
      'Standort (Simulation): Nicht im MCI-Netz, ändern',
    );

    const roomId = await roomIdFor(page.request, seedUsers.user, bookingRoom.name);
    await page.goto(`/raeume/${roomId}`);
    await expect(page.getByRole('heading', { level: 1, name: bookingRoom.name })).toBeVisible();
    // Im selben Tab fragt die App nicht noch einmal
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // 09:50 plus 60 Minuten (und eine Minute Luft): ab 11:00
    await expect(
      page.getByText(
        'Vorschlag: 11:00 bis 12:00. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten.',
        { exact: false },
      ),
    ).toBeVisible();
    await expect(
      page.getByText('Nicht im MCI-Netz: buchbar ab 11:00, 60 Minuten Vorlauf.'),
    ).toBeVisible();
    // Im Wochenplan: die freie Zeit vor 11:00 ist „erst ab 11:00 buchbar“ und öffnet nichts
    const tooSoon = page.getByRole('gridcell', {
      name: '10:00 bis 10:15, frei, erst ab 11:00 buchbar',
    });
    await expect(tooSoon).toHaveAttribute('aria-disabled', 'true');
    // Enter (Tastatur) und ein Klick (Playwright klickt `aria-disabled` nur mit `force`)
    await tooSoon.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByText('10:00 ist frei, aber erst ab 11:00 buchbar. Wähle eine Zeit ab 11:00.'),
    ).toBeVisible();
    await page
      .getByRole('gridcell', { name: '10:30 bis 10:45, frei, erst ab 11:00 buchbar' })
      .click({
        force: true,
      });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByText('10:30 ist frei, aber erst ab 11:00 buchbar.', { exact: false }),
    ).toBeVisible();

    // Neu laden: weiter kein Pop-up
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: bookingRoom.name })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Über den Header ändern: Fokus zurück auf die Schaltfläche, die Seite rechnet neu
    await locationButton(page).click();
    await expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
    await dialog
      .getByRole('radio', { name: `Im MCI-Netz von ${bookingRoom.building}`, exact: true })
      .check();
    await dialog.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(dialog).toBeHidden();
    await expect(locationButton(page)).toBeFocused();
    await expect(
      page.getByText(
        `Vorschlag: 10:00 bis 11:00. Im Netz von ${bookingRoom.building} (Simulation) reicht die Gehzeit als Vorlauf.`,
        { exact: false },
      ),
    ).toBeVisible();
  });

  test('Header der Admins bei 1024 px: Standort als Zeichen, Name ungekürzt, nichts scrollt seitlich', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await signIn(page, seedUsers.admin);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeVisible();
    await expect(locationButton(page)).toBeVisible();
    // Name der angemeldeten Person (mit `title`), seit dem Standort im Header bei 1024 px gekürzt;
    // seit INT-14 steht er im Link zum Konto
    const name = page.getByRole('banner').locator('a[href="/konto"][title] span.truncate').first();
    await expect(name).toBeVisible();
    const widths = await name.evaluate((element) => [element.scrollWidth, element.clientWidth]);
    expect(widths[0], 'Name passt ungekürzt').toBeLessThanOrEqual(widths[1]!);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

  test.describe('am Handy', () => {
    test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

    // Am Handy steht der Standort nicht im Header (INT-14, sonst bräche der Titel im Wort um): Die
    // Frage nach dem Anmelden kommt trotzdem, danach steht der Fokus auf dem Inhalt (nie auf
    // `body`), die Live-Region im Header sagt die Wahl, geändert wird sie auf der Seite „Konto“
    test('Pop-up mit axe bei 375 px, danach Fokus auf dem Inhalt; ändern über „Konto“', async ({
      page,
    }) => {
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.user, { location: 'ask' });
      await page.goto('/');

      const dialog = page.getByRole('dialog', { name: 'Standort' });
      await expect(dialog).toBeVisible();
      const inBuilding = dialog.getByRole('radio', {
        name: `Im MCI-Netz von ${bookingRoom.building}`,
        exact: true,
      });
      await expect(inBuilding).toBeVisible();
      await waitUntilStill(dialog);
      await expectNoAxeViolations(page, 'Standort-Dialog bei 375 px');
      // Nichts scrollt seitlich
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);

      await inBuilding.check();
      await dialog.getByRole('button', { name: 'Übernehmen' }).click();
      await expect(dialog).toBeHidden();
      // Die Schaltfläche im Header ist ausgeblendet; der Fokus steht auf dem Inhalt, der zu sehen ist
      await expect(locationButton(page)).toBeHidden();
      await expect(page.locator('#main')).toBeFocused();
      expect(
        await page.evaluate(() => {
          const active = document.activeElement;
          return active !== document.body && !!active?.checkVisibility();
        }),
        'Fokus auf einem sichtbaren Element',
      ).toBe(true);
      await expect(
        page.getByRole('banner').getByRole('status').filter({ hasText: 'Standort übernommen' }),
      ).toHaveText(`Standort übernommen: Im MCI-Netz von ${bookingRoom.building} (Simulation).`);

      // Ändern über die Seite „Konto“: dieselbe Wahl in Worten, „Standort ändern“ öffnet denselben
      // Dialog, danach steht der Fokus wieder auf der Schaltfläche
      await page.getByRole('banner').getByRole('link', { name: 'Konto', exact: true }).click();
      const section = page.getByRole('region', { name: 'Standort (Simulation)' });
      await expect(section).toContainText(`Im MCI-Netz von ${bookingRoom.building}`);
      const change = section.getByRole('button', { name: 'Standort ändern' });
      const box = (await change.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      await change.click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' }).check();
      await dialog.getByRole('button', { name: 'Übernehmen' }).click();
      await expect(dialog).toBeHidden();
      await expect(change).toBeFocused();
      await expect(section).toContainText('Nicht im MCI-Netz');
      await expect(section.getByRole('status')).toHaveText(
        'Standort übernommen: Nicht im MCI-Netz (Simulation).',
      );
    });

    test('320 px: die mit den Pfeiltasten gewählte letzte Wahl steht samt Hinweis über der Fußzeile', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.user, { location: 'ask' });
      await page.goto('/');

      const dialog = page.getByRole('dialog', { name: 'Standort' });
      const radios = dialog.getByRole('radio');
      await expect(dialog.getByRole('radio', { name: /^Im MCI-Netz von / }).first()).toBeVisible();
      await waitUntilStill(dialog);
      const count = await radios.count();
      // Der Fokus steht beim Öffnen auf „Schließen“; Tab in die Gruppe, dann bis zur letzten Wahl
      await page.keyboard.press('Tab');
      await expect(radios.first()).toBeFocused();
      for (let index = 1; index < count; index += 1) await page.keyboard.press('ArrowDown');
      await expect(radios.last()).toBeFocused();
      await expect(radios.last()).toBeChecked();

      // Die ganze Zeile (Beschriftung, Hinweis, Fokusrahmen) liegt über der Fußzeile, nicht darunter
      // (wie Bug INT-67 beim Ankreuzfeld, WCAG 2.4.11)
      const [row, footer] = await page.evaluate(() => {
        const label = document.activeElement?.closest('label')?.getBoundingClientRect();
        const apply = [...document.querySelectorAll('[role="dialog"] button')].find(
          (button) => button.textContent === 'Übernehmen',
        );
        return [label?.bottom ?? Infinity, apply?.parentElement?.getBoundingClientRect().top ?? 0];
      });
      expect(row, 'Unterkante der gewählten Zeile über der Fußzeile').toBeLessThanOrEqual(footer);
    });

    test('400 % Zoom (320 × 256 px): Wahlen und Schaltflächen sind mit der Tastatur im Bild', async ({
      page,
    }) => {
      // 1280 × 1024 px bei 400 % Zoom (docs/design/README.md, „Prüfen“)
      await page.setViewportSize({ width: 320, height: 256 });
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.user, { location: 'ask' });
      await page.goto('/');

      const dialog = page.getByRole('dialog', { name: 'Standort' });
      await expect(dialog.getByRole('radio', { name: /^Im MCI-Netz von / }).first()).toBeAttached();
      await waitUntilStill(dialog);
      // Das ganze Sheet scrollt: Jedes Ziel der Tastatur kommt ins Bild, auch die Fußzeile
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeFocused();
      await expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeInViewport();
      await page.keyboard.press('Tab');
      const cancel = dialog.getByRole('button', { name: 'Abbrechen' });
      await expect(cancel).toBeFocused();
      await expect(cancel).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Tab');
      const apply = dialog.getByRole('button', { name: 'Übernehmen' });
      await expect(apply).toBeFocused();
      await expect(apply).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    });
  });
});
