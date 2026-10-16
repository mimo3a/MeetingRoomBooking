import { expect, test, type Page } from '@playwright/test';
import { roomIdFor } from './support/api';
import { signIn, signInWithForm } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { bookingRoom, flowRoom, seedRoom, seedUsers } from './support/seed';

/**
 * Hauptfluss „Login → Raum suchen → buchen → einchecken → auschecken“ als Mitarbeiterin (Lena).
 * Suchen und den Buchungsdialog gibt es; Buchen, Einchecken und Auschecken haben noch kein Backend.
 * Diese Schritte stehen unten als `test.fixme` mit dem, was ihnen fehlt, und werden eingeschaltet,
 * sobald die Stories fertig sind (`.fixme` entfernen).
 */
test.describe('Raum suchen und buchen', () => {
  test('Anmelden, mit Filtern suchen, Raumseite öffnen, Buchungsdialog ist vorausgefüllt', async ({
    page,
  }) => {
    const { isoDay } = await pinClockToNextWeekday(page);
    await signInWithForm(page, seedUsers.user);

    // Suchen: Filter in der Seitenspalte (ab 768 px), jede Änderung gilt sofort. Wie ein Mensch
    // wartet der Test nach jedem Filter, bis die Liste ihn zeigt (dass schnelle Änderungen sich
    // nicht überschreiben, prüft RoomsPage.test.tsx, Bug INT-59)
    const filters = page.getByRole('complementary', { name: 'Filter' });
    const main = page.getByRole('main');
    const listed = (name: string) => main.getByRole('link', { name, exact: true });
    // Ohne Whiteboard im selben Gebäude bzw. in einem anderen Gebäude (Seed)
    const noWhiteboard = seedRoom('I-1.10 Fokus').name;
    const otherBuilding = seedRoom('II-0.03 Lernraum').name;

    await filters
      .getByLabel('Gebäude', { exact: true })
      .selectOption({ label: bookingRoom.building });
    // Mit Filter ist die Liste aufgeklappt: Räume des Gebäudes stehen da, andere nicht
    await expect(listed(noWhiteboard)).toBeVisible();
    await expect(listed(otherBuilding)).toHaveCount(0);

    await filters.getByLabel('Datum', { exact: true }).fill(isoDay);
    await expect(filters.getByText('Ohne Datum gilt heute.')).toHaveCount(0);
    await filters.getByLabel('Von', { exact: true }).fill('10:00');
    // „Bis“ wird beim Setzen von „Von“ mit einer Stunde vorbelegt
    await expect(filters.getByLabel('Bis', { exact: true })).toHaveValue('11:00');
    await expect(main.getByRole('status')).toHaveText(/ frei am .+ von 10:00 bis 11:00$/);

    // Ausstattung als Chip: das Kästchen selbst ist unsichtbar, geklickt wird die Beschriftung
    await filters.getByText('Whiteboard', { exact: true }).click();
    await expect(filters.getByRole('checkbox', { name: 'Whiteboard', exact: true })).toBeChecked();
    await expect(listed(noWhiteboard)).toHaveCount(0);
    await expect(listed(bookingRoom.name)).toBeVisible();

    await filters.getByLabel('Sitzplätze mindestens', { exact: true }).fill('12');
    await expect(main.getByRole('status')).toHaveText(/^1 Raum frei am .+ von 10:00 bis 11:00$/);
    await expect(main.getByRole('heading', { level: 4 })).toHaveText([bookingRoom.name]);

    // Alle Filter stehen in der Adresse: die Suche lässt sich als Link teilen
    const params = new URL(page.url()).searchParams;
    expect(params.get('gebaeude')).toMatch(/^\d+$/);
    expect(params.get('datum')).toBe(isoDay);
    expect(params.get('von')).toBe('10:00');
    expect(params.get('bis')).toBe('11:00');
    expect(params.get('plaetze')).toBe('12');
    expect(params.get('tags')).toMatch(/^\d+$/);

    // Raumseite
    await page.getByRole('link', { name: bookingRoom.name, exact: true }).click();
    await expect(page).toHaveURL(/\/raeume\/\d+$/);
    await expect(page.getByRole('heading', { level: 1, name: bookingRoom.name })).toBeVisible();

    // „Jetzt buchen“: ab der nächsten Viertelstunde (09:50 → 10:00) eine Stunde
    const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
    await expect(bookNow).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText('Vorschlag: 10:00 bis 11:00.', { exact: false })).toBeVisible();
    await bookNow.click();
    await expectBookingSheet(page, '10:00', '11:00');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Raum buchen' })).toBeHidden();
    await expect(bookNow).toBeFocused();

    // „Zeit wählen“: Fokus auf den Wochenplan, dort eine freie Zeit aus der Liste wählen
    await page.getByRole('button', { name: 'Zeit wählen' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Woche' })).toBeFocused();
    await page
      .getByRole('group', { name: 'Darstellung' })
      .getByRole('button', { name: 'Liste' })
      .click();
    // Je Tag eine Zeile; heute ist ab 10:00 frei (09:50 ist schon angebrochen), die anderen Tage
    // beginnen mit der Öffnung oder sind vorbei
    const freeFromTen = page.getByRole('button', { name: /^Buchen ab 10:00, / });
    await freeFromTen.click();
    await expectBookingSheet(page, '10:00', '11:00');
    await page
      .getByRole('dialog', { name: 'Raum buchen' })
      .getByRole('button', { name: 'Abbrechen' })
      .click();
    await expect(freeFromTen).toBeFocused();
  });
});

/**
 * Buchen, Einchecken und Auschecken bauen aufeinander auf (dieselbe Buchung) und laufen deshalb
 * nacheinander, in einem eigenen Raum (`flowRoom`): Die anderen Tests (auch a11y.spec.ts) laufen
 * parallel und brauchen „Jetzt buchen“ in `bookingRoom`. Die drei warten auf das Backend;
 * `.fixme` entfernen, sobald die genannten Stories da sind. Beim Einschalten klären:
 * - Die Uhr bleibt hier echt: Einchecken geht nur, wenn die Buchung auf dem Server begonnen hat,
 *   und „Jetzt buchen“ nur in der Öffnungszeit (abends, nachts, sonntags wäre der Ablauf rot).
 * - Lena hat im Seed schon zwei künftige Buchungen, `booking.max-parallel-per-user` ist 2. Zählt
 *   INT-24 alle künftigen Buchungen statt nur überlappender, braucht der Ablauf ein anderes Konto.
 */
test.describe.serial('Buchen, Einchecken, Auschecken', () => {
  test.fixme(
    'Buchen: Bestätigung, Buchung steht unter „Meine Buchungen“',
    {
      annotation: {
        type: 'fehlt',
        description:
          'Buchungs-API POST /bookings (INT-24) und Absenden im Buchungsdialog (INT-27); bis dahin ist „Buchen“ im Dialog aus. Ob eine Spontanbuchung ab jetzt beginnen darf, entscheidet INT-24/INT-27.',
      },
    },
    async ({ page }) => {
      await signIn(page, seedUsers.user);
      await openFlowRoom(page);
      await page.getByRole('button', { name: 'Jetzt buchen' }).click();
      const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
      await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();
      await expect(page.getByText('Buchung bestätigt')).toBeVisible();
      await page.getByRole('link', { name: 'Meine Buchungen' }).click();
      await expect(page.getByRole('main')).toContainText(flowRoom.name);
    },
  );

  test.fixme(
    'Einchecken: Raum ist danach belegt',
    {
      annotation: {
        type: 'fehlt',
        description:
          'Check-in-Endpoint (INT-31), Check-in-Button mit Countdown (INT-32), Liste „Meine Buchungen“ (INT-26/INT-28).',
      },
    },
    async ({ page }) => {
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen');
      const booking = page.getByRole('main').getByRole('listitem').filter({
        hasText: flowRoom.name,
      });
      await booking.getByRole('button', { name: 'Einchecken' }).click();
      await expect(booking).toContainText('Belegt');
    },
  );

  test.fixme(
    'Auschecken: Raum ist danach wieder frei',
    {
      annotation: {
        type: 'fehlt',
        description:
          'Vorzeitiges Auschecken (Backend INT-26, Oberfläche INT-32); setzt den Check-in aus dem Test davor voraus.',
      },
    },
    async ({ page }) => {
      await signIn(page, seedUsers.user);
      await page.goto('/buchungen');
      const booking = page.getByRole('main').getByRole('listitem').filter({
        hasText: flowRoom.name,
      });
      await booking.getByRole('button', { name: 'Auschecken' }).click();
      await openFlowRoom(page);
      await expect(page.getByRole('main')).toContainText('Frei');
    },
  );
});

/** Raumseite des Raums für den Buchungsablauf; die Seite ist schon angemeldet (`signIn`). */
async function openFlowRoom(page: Page): Promise<void> {
  const id = await roomIdFor(page.request, seedUsers.user, flowRoom.name);
  await page.goto(`/raeume/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: flowRoom.name })).toBeVisible();
}

async function expectBookingSheet(page: Page, from: string, to: string): Promise<void> {
  const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(bookingRoom.name);
  await expect(sheet.getByLabel('Von', { exact: true })).toHaveValue(from);
  await expect(sheet.getByLabel('Bis', { exact: true })).toHaveValue(to);
  await expect(sheet.getByText('Deine Auswahl')).toBeVisible();
  // Absenden geht erst mit der Buchungs-API (INT-24/INT-27)
  await expect(sheet.getByRole('button', { name: 'Buchen', exact: true })).toBeDisabled();
}
