import { expect, test } from '@playwright/test';
import { bookRoom, myBookings, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { weekdayAt } from './support/clock';
import { expectFocusVisible } from './support/focus';
import { seedRoom, seedUsers } from './support/seed';

/**
 * „Meine Buchungen“ (INT-28) mit Stornieren und Auschecken als Mitarbeiterin (Lena). Beides ändert
 * Daten und nutzt deshalb eigene Räume, die kein anderer Test braucht: Die Tests laufen parallel,
 * eine laufende Buchung machte einen Raum für die anderen „belegt“.
 */

/** Offener Raum ohne Buchungen im Seed: hier legt der Test die Buchung zum Stornieren an. */
const cancelRoom = seedRoom('IV-0.04 Lernnische');
/** Offener Raum mit nur einer vergangenen Buchung im Seed: für die eingecheckte Buchung. */
const checkoutRoom = seedRoom('III-0.05 Gruppenraum');

test.describe('Meine Buchungen', () => {
  test('Stornieren mit Rückfrage per Tastatur: danach unter „Vergangen“, auf dem Server storniert', async ({
    page,
  }) => {
    // Werktag ab übermorgen, 18:00 bis 19:00: in der Öffnungszeit, ohne Überschneidung mit Lenas
    // Buchungen aus dem Seed (Limit 2 gleichzeitig) und weit über jedem Mindestvorlauf
    const start = weekdayAt(2, 18);
    const end = weekdayAt(2, 19);
    const roomId = await roomIdFor(page.request, seedUsers.user, cancelRoom.name);
    const booking = await bookRoom(page.request, seedUsers.user, roomId, start, end);

    await signIn(page, seedUsers.user);
    await page.goto('/buchungen?ansicht=kommend');
    await expect(page.getByRole('tab', { name: /^Kommend/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const row = page
      .getByRole('tabpanel')
      .getByRole('listitem')
      .filter({ hasText: cancelRoom.name })
      .filter({ hasText: '18:00 bis 19:00' });
    await expect(row).toContainText('Raum ist offen');
    await expect(row).toContainText('Reserviert');
    const cancel = row.getByRole('button', { name: /^Buchung IV-0\.04 Lernnische .* stornieren$/ });

    // Escape bricht ab, der Fokus kehrt auf „Stornieren“ zurück
    await cancel.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('alertdialog', { name: 'Buchung stornieren?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Behalten' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(cancel).toBeFocused();
    await expectFocusVisible(page);

    // Jetzt wirklich: Enter öffnet, Tab führt von „Behalten“ zu „Stornieren“
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('button', { name: 'Behalten' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Stornieren' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByText('Buchung storniert')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(row).toHaveCount(0);
    // Die Zeile ist weg: der Fokus steht auf dem offenen Reiter
    await expect(page.getByRole('tab', { name: /^Kommend/ })).toBeFocused();

    // Vergangen: die zuletzt angelegte zuerst (frühere Läufe gegen eine bleibende Datenbank
    // hinterlassen stornierte Buchungen zur selben Zeit)
    await page.getByRole('tab', { name: /^Vergangen/ }).click();
    await expect(
      page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ hasText: cancelRoom.name })
        .filter({ hasText: '18:00 bis 19:00' })
        .first(),
    ).toContainText('Storniert');

    const after = (await myBookings(page.request, seedUsers.user)).find(
      (candidate) => candidate.id === booking.id,
    );
    expect(after?.status).toBe('CANCELLED');
  });

  test('Auschecken mit Rückfrage: Buchung abgeschlossen, Raum wieder frei', async ({ page }) => {
    const fakeApi = process.env.E2E_FAKE_API_URL;
    test.skip(
      !fakeApi,
      'Braucht eine eingecheckte Buchung. Ohne Check-in-Endpoint (INT-31) legt sie nur das Ersatz-Backend an (npm run e2e:fake, POST /__fake/bookings); gegen Compose bleibt der Ablauf in room-booking.spec.ts (fixme).',
    );

    const token = await apiToken(page.request, seedUsers.user);
    const me = await page.request.get('/api/v1/me', { headers: authHeaders(token) });
    const { id: userId } = (await me.json()) as { id: number };
    const roomId = await roomIdFor(page.request, seedUsers.user, checkoutRoom.name);
    const now = Date.now();
    const inserted = await page.request.post(`${fakeApi}/__fake/bookings`, {
      data: {
        roomId,
        userId,
        start: new Date(now - 10 * 60_000).toISOString(),
        end: new Date(now + 50 * 60_000).toISOString(),
        status: 'CHECKED_IN',
        checkedInAt: new Date(now - 8 * 60_000).toISOString(),
        checkinSource: 'APP',
      },
    });
    expect(inserted.status(), 'eingecheckte Buchung im Ersatz-Backend').toBe(201);

    await signIn(page, seedUsers.user);
    await page.goto('/buchungen?ansicht=aktuell');
    const card = page.getByRole('tabpanel').getByRole('listitem').filter({
      hasText: checkoutRoom.name,
    });
    await expect(card).toContainText('Eingecheckt');
    await expect(card).toContainText('Der Raum ist offen zugänglich.');
    // Der Name nennt den Raum (bis zu zwei Buchungen laufen gleichzeitig)
    await card
      .getByRole('button', { name: `Aus ${checkoutRoom.name} auschecken`, exact: true })
      .click();

    const dialog = page.getByRole('alertdialog', { name: 'Jetzt auschecken?' });
    await expect(dialog.getByRole('button', { name: 'Weiter nutzen' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Auschecken' }).click();
    await expect(page.getByText('Ausgecheckt', { exact: true })).toBeVisible();
    await expect(card).toHaveCount(0);

    await page.getByRole('tab', { name: /^Vergangen/ }).click();
    await expect(
      page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ hasText: checkoutRoom.name })
        .first(),
    ).toContainText('Abgeschlossen');

    // Der Raum ist sofort wieder frei (Status des Servers; die Raumseite zeigt abends „Geschlossen“)
    const room = await page.request.get(`/api/v1/rooms/${roomId}`, { headers: authHeaders(token) });
    expect(((await room.json()) as { status: string }).status).toBe('FREE');
  });
});

test.describe('Alle Buchungen (Verwaltung)', () => {
  test('Person per Tastatur wählen und wieder alle zeigen: der Fokus bleibt auf der Liste', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/buchungen');
    const list = page.getByRole('region', { name: 'Buchungen' });
    const heading = list.getByRole('heading', { level: 2, name: 'Buchungen' });
    const person = list.getByRole('button', { name: /^Nur Buchungen von / }).first();
    await expect(person).toBeVisible();
    const name = (await person.textContent())?.trim() ?? '';

    // Die Namen sind danach keine Schaltflächen mehr: Der Fokus darf nicht auf `body` fallen
    await person.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/[?&]person=\d+/);
    await expect(heading).toBeFocused();
    await expect(page.getByRole('search')).toContainText(`Nur Buchungen von ${name}`);

    const all = page.getByRole('button', { name: 'Alle Personen zeigen' });
    await all.focus();
    await page.keyboard.press('Enter');
    await expect(page).not.toHaveURL(/person=/);
    await expect(heading).toBeFocused();
    await expect(list.getByRole('button', { name: /^Nur Buchungen von / }).first()).toBeVisible();
  });
});
