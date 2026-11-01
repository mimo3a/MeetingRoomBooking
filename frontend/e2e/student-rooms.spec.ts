import { expect, test } from '@playwright/test';
import { adminRooms, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { seedRooms, seedUsers, staffOnlyRoom, studentRoom } from './support/seed';

/**
 * Rollenmodell (CLAUDE.md): Studierende sehen nur Räume mit Student-Flag, alle anderen sind
 * ausgeblendet. Das Backend filtert Suche, Raum und Timelines für die Rolle STUDENT
 * (`FacilityController`, `RoomService.getVisible`, `TimelineService`); hier wird geprüft, dass
 * davon in der Oberfläche nichts durchsickert.
 */
test.describe('Studierende sehen nur freigegebene Räume', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, seedUsers.student);
  });

  test('Raumliste: nur Räume mit Student-Flag', async ({ page, request }) => {
    await page.goto('/');
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: studentRoom.name, exact: true })).toBeVisible();
    const shown = await main.getByRole('heading', { level: 3 }).allTextContents();

    // Erwartung aus dem Seed: jeder freigegebene Raum steht da, kein gesperrter
    for (const room of seedRooms) {
      if (room.studentBookable) expect(shown, room.name).toContain(room.name);
      else expect(shown, room.name).not.toContain(room.name);
    }
    // Und allgemein (auch für Räume, die nicht aus dem Seed stammen): jeder angezeigte Raum ist
    // laut Verwaltung aktiv und für Studierende freigegeben
    const all = await adminRooms(request, seedUsers.admin);
    for (const name of shown) {
      expect(
        all.some((room) => room.name === name && room.active && room.studentBookable),
        `„${name}“ ist für Studierende freigegeben`,
      ).toBe(true);
    }
  });

  test('Belegung: gesperrte Räume fehlen auch im Zeitplan des Gebäudes', async ({ page }) => {
    // Sonntags ist das Gebäude zu und die Belegung zeigt keine Räume: Werktag wie in den anderen Tests
    await pinClockToNextWeekday(page);
    await page.goto('/?ansicht=belegung');
    await page
      .getByRole('group', { name: 'Gebäude der Belegung' })
      .getByRole('button', { name: staffOnlyRoom.building, exact: true })
      .click();
    await page
      .getByRole('group', { name: 'Darstellung' })
      .getByRole('button', { name: 'Liste' })
      .click();
    const main = page.getByRole('main');
    // Liste: je Raum eine Überschrift mit Code und Name
    await expect(main.getByRole('heading', { level: 3, name: studentRoom.name })).toBeVisible();
    await expect(main.getByRole('heading', { level: 3, name: staffOnlyRoom.name })).toHaveCount(0);
  });

  test('Raumseite: ein gesperrter Raum ist auch über den direkten Link nicht zu sehen', async ({
    page,
    request,
  }) => {
    // Die ID kennt nur, wer den Raum sehen darf; hier über die Raumsuche einer Mitarbeiterin
    const id = await roomIdFor(request, seedUsers.user, staffOnlyRoom.name);
    await page.goto(`/raeume/${id}`);
    await expect(page.getByRole('heading', { name: 'Diesen Raum gibt es nicht' })).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText(staffOnlyRoom.name);

    // Gegenprobe: ein freigegebener Raum öffnet sich
    const allowed = await roomIdFor(request, seedUsers.student, studentRoom.name);
    await page.goto(`/raeume/${allowed}`);
    await expect(page.getByRole('heading', { level: 1, name: studentRoom.name })).toBeVisible();
  });

  test('Verwaltung: in der Oberfläche und in der API gesperrt', async ({ page, request }) => {
    await page.goto('/verwaltung');
    await expect(page.getByRole('heading', { level: 1, name: 'Kein Zugriff' })).toBeVisible();

    // Die Raumliste der Verwaltung enthielte alle Räume, auch die gesperrten
    const token = await apiToken(request, seedUsers.student);
    const response = await request.get('/api/v1/admin/rooms', { headers: authHeaders(token) });
    expect(response.status(), 'GET /admin/rooms als Studentin').toBe(403);
  });
});
