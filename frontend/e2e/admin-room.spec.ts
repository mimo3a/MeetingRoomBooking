import { expect, test, type Page } from '@playwright/test';
import { adminRooms, deactivateRoom } from './support/api';
import { signIn } from './support/auth';
import { rowNamed } from './support/names';
import { seedRooms, seedUsers } from './support/seed';

/** Eindeutiger Name je Lauf: das Backend lehnt doppelte Namen im selben Stockwerk ab (409). */
const roomName = `E2E-${Date.now().toString(36)} Testraum`;
const building = 'MCI I';
const floor = 'Erdgeschoss';

test.describe('Verwaltung', () => {
  // Fällt der Test vor dem Deaktivieren aus, räumt die API auf: der Seed bleibt für die anderen
  // Tests und die Demo, wie er war (gelöscht wird nie, deaktivierte Räume sieht nur der Admin)
  test.afterEach(async ({ request }) => {
    const leftovers = (await adminRooms(request, seedUsers.admin)).filter(
      (room) => room.name === roomName && room.active,
    );
    for (const room of leftovers) await deactivateRoom(request, seedUsers.admin, room.id);
  });

  test('Admin legt einen Raum an, er steht in der Raumliste, danach deaktiviert er ihn', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung');
    await expect(page.getByRole('heading', { level: 1, name: 'Verwaltung' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Gebäude & Räume' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Anlegen über „Raum anlegen“ am Stockwerk: das Stockwerk ist dann schon gewählt
    await openBuilding(page);
    await page.getByRole('button', { name: `Raum anlegen in ${building}, ${floor}` }).click();
    const sheet = page.getByRole('dialog', { name: 'Raum anlegen' });
    await expect(sheet).toBeVisible();
    await sheet.getByLabel('Name', { exact: true }).fill(roomName);
    await expect(sheet.getByLabel('Stockwerk', { exact: true })).toHaveValue(/\d+/);
    await sheet.getByLabel('Plätze', { exact: true }).fill('4');
    await sheet.getByRole('radio', { name: 'Offen' }).check();
    // Nicht für Studierende: student-rooms.spec.ts läuft parallel und gleicht die Liste der
    // Studentin mit der Verwaltung ab; ein freigegebener Raum, der dazwischen deaktiviert wird,
    // ließe den Abgleich scheitern
    await expect(
      sheet.getByRole('checkbox', { name: 'Für Studierende buchbar' }),
    ).not.toBeChecked();
    await sheet.getByRole('button', { name: 'Speichern' }).click();

    await expect(sheet).toBeHidden();
    await expect(page.getByText(`Raum „${roomName}“ angelegt`)).toBeVisible();
    const row = roomRow(page);
    await expect(row).toBeFocused();
    await expect(row).toHaveAccessibleName(`${roomName}, 4 Plätze, Offen, bearbeiten`);

    // Neu in der Raumliste (Gebäudefilter)
    await showRoomList(page);
    await expect(roomLink(page)).toBeVisible();

    // Deaktivieren (DELETE setzt active=false; ein neuer Raum hat keine Buchungen)
    await page.goto('/verwaltung');
    await openBuilding(page);
    await roomRow(page).click();
    const edit = page.getByRole('dialog', { name: 'Raum bearbeiten' });
    await expect(edit.getByLabel('Name', { exact: true })).toHaveValue(roomName);
    await edit.getByRole('button', { name: 'Raum deaktivieren' }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByText(`Raum „${roomName}“ deaktiviert`)).toBeVisible();
    await expect(roomRow(page)).toHaveAccessibleName(
      `${roomName}, deaktiviert, 4 Plätze, Offen, bearbeiten`,
    );

    // Deaktiviert steht er in der Raumliste nicht mehr. Erst kann die Liste aus dem Cache kommen
    // (mit dem Raum); die Prüfung wartet, bis die neue Antwort da ist.
    await showRoomList(page);
    await expect(roomLink(page)).toHaveCount(0);
  });
});

async function openBuilding(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: rowNamed(building) });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}

function roomRow(page: Page) {
  return page.getByRole('button', { name: rowNamed(roomName) });
}

/**
 * Raumliste mit Filter auf das Gebäude (mit Filter ist alles aufgeklappt). Wartet, bis die
 * gefilterte Liste steht: ein Seed-Raum des Gebäudes ist zu sehen, einer aus einem anderen nicht.
 */
async function showRoomList(page: Page): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('link', { name: 'Räume' })
    .click();
  const filters = page.getByRole('complementary', { name: 'Filter' });
  await filters.getByLabel('Gebäude', { exact: true }).selectOption({ label: building });
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: seedRoomOf(building), exact: true })).toBeVisible();
  await expect(main.getByRole('link', { name: seedRoomOf('MCI II'), exact: true })).toHaveCount(0);
}

function roomLink(page: Page) {
  return page.getByRole('main').getByRole('link', { name: roomName, exact: true });
}

function seedRoomOf(buildingName: string): string {
  const room = seedRooms.find((candidate) => candidate.building === buildingName);
  if (!room) throw new Error(`Kein Seed-Raum im ${buildingName}`);
  return room.name;
}
