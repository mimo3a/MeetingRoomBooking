import { expect, test } from '@playwright/test';
import { signIn } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { seedUsers } from './support/seed';

test.describe('Belegung am Handy (375 px)', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test('die Beschriftung eines Blocks rutscht beim Scrollen nicht unter die Zeilenköpfe', async ({
    page,
  }) => {
    // Uhr auf 09:50; das Raster scrollt zu Beginn so, dass „jetzt“ vorn steht. Eine Buchung von
    // 08:00 bis 12:00 im ersten Raum beginnt also links unter den Zeilenköpfen. Sie kommt aus der
    // Antwort des Servers, ergänzt im Test: es geht um die Darstellung, nicht um den Seed
    const { now } = await pinClockToNextWeekday(page);
    const minutes = 60_000;
    const booking = {
      id: null,
      start: new Date(now.getTime() - 110 * minutes).toISOString(),
      end: new Date(now.getTime() + 130 * minutes).toISOString(),
      status: 'CHECKED_IN',
      mine: false,
    };
    await page.route('**/api/v1/buildings/*/timeline*', async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { rooms: { bookings: unknown[] }[] };
      body.rooms[0]!.bookings = [booking];
      await route.fulfill({ response, json: body });
    });
    await signIn(page, seedUsers.user);
    await page.goto('/?ansicht=belegung');

    const grid = page.getByRole('grid');
    await expect(grid).toBeVisible();
    const row = grid.getByRole('row').nth(1);
    const header = row.getByRole('rowheader');
    const block = row.locator('[data-kind="occupied"]');
    const label = block.locator('> span').first();
    await expect(label).toContainText('Belegt');

    const [headerBox, blockBox, labelBox] = await Promise.all([
      header.boundingBox(),
      block.boundingBox(),
      label.boundingBox(),
    ]);
    expect(headerBox && blockBox && labelBox).toBeTruthy();
    const headerRight = headerBox!.x + headerBox!.width;
    // Der Fall, um den es geht: der Block fängt unter den Zeilenköpfen an
    expect(blockBox!.x, 'Block beginnt links unter den Zeilenköpfen').toBeLessThan(headerRight);
    // Die Beschriftung steht rechts daneben, sichtbar
    expect(labelBox!.x, 'Beschriftung neben den Zeilenköpfen').toBeGreaterThanOrEqual(
      headerRight - 1,
    );
  });
});
