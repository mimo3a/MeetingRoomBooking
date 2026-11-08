import { expect, test, type Page } from '@playwright/test';
import { roomIdFor } from '../support/api';
import { signIn } from '../support/auth';
import { pinClockToNextWeekday } from '../support/clock';
import { rowNamed } from '../support/names';
import { bookingRoom, seedUsers, staffOnlyRoom, type SeedUser } from '../support/seed';
import {
  PHONE,
  alignServerClock,
  buildingIdByName,
  busiestBuilding,
  busiestRoomOfWeek,
  differencesFromSeed,
  displayAt,
  roomDay,
  roomSearch,
  shoot,
} from './support';

/**
 * Bilder für das Benutzer-Manual (INT-53): `npm run manual:screenshots` (eigene Konfiguration
 * `playwright.manual.config.ts`, läuft nicht mit den E2E-Tests). Jeder Test meldet sich mit einer
 * Rolle an, geht die Schritte aus docs/manual/ durch und legt die Bilder in docs/manual/bilder/ ab.
 *
 * Gleiche Bilder bei jedem Lauf: Die Uhr im Browser steht auf dem nächsten Werktag um 09:50 Wiener
 * Zeit (e2e/support/clock.ts), Desktop 1280 × 800, Handy 390 × 844, Faktor 1, reduzierte Bewegung.
 * Eine Datei ändert sich nur, wenn das Bild sichtbar anders ist (`shoot` in ./support.ts).
 * Was der Server liefert, ändert sich aber: Die Buchungen des Seeds liegen relativ zu „heute“.
 * Deshalb wählen die Tests für Belegung, Wochenplan und Türanzeige das Gebäude bzw. den Raum mit
 * den meisten Buchungen am angehaltenen Tag. Vorher die Demo-Daten frisch anlegen
 * (`docker compose down -v`, dann `docker compose up`), sonst stehen Räume und Tags aus den
 * E2E-Tests oder von Hand Angelegtes mit im Bild; der Lauf bricht dann gleich zu Beginn ab und nennt,
 * was vom Seed abweicht.
 *
 * Schritte, die es vor dem Feature-Freeze noch nicht gibt, stehen als `test.fixme` mit der Story
 * und dem geplanten Bild. Die Beschriftungen darin kommen aus den Linear-Stories; beim Einschalten
 * an die echte Oberfläche anpassen und die Platzhalter im Manual durch das Bild ersetzen.
 */

test.beforeAll(async ({ request }) => {
  const differences = await differencesFromSeed(request, seedUsers.admin);
  expect(
    differences,
    'Daten weichen vom Seed ab: Demo-Daten frisch anlegen (docker compose down -v)',
  ).toEqual([]);
});

/**
 * Meldet an, hält die Uhr an, gleicht Status und nächste Buchung der Räume an die angehaltene Uhr
 * an (`alignServerClock`) und liefert den angehaltenen Tag (`JJJJ-MM-TT`).
 */
async function start(page: Page, user: SeedUser = seedUsers.user): Promise<string> {
  const { now, isoDay } = await pinClockToNextWeekday(page);
  await alignServerClock(page, user, now, isoDay);
  await signIn(page, user);
  return isoDay;
}

async function openRoom(page: Page, name: string): Promise<void> {
  const id = await roomIdFor(page.request, seedUsers.user, name);
  await page.goto(`/raeume/${id}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  // Buchen-Bereich und Zeitplan haben geladen
  await expect(page.getByRole('button', { name: 'Jetzt buchen' })).toBeVisible();
  await expect(page.getByRole('grid')).toBeVisible();
}

test.describe('Manual: für alle', () => {
  test('Anmelden', async ({ page }) => {
    await pinClockToNextWeekday(page);
    await page.goto('/login');
    await page.getByLabel('E-Mail').fill(seedUsers.user.email);
    // Nur das Formular: Die Uhr links hilft beim Anmelden nicht und kostete im PDF eine halbe Seite
    await shoot(page, 'nutzer-anmelden', {
      from: page.getByRole('heading', { level: 1, name: 'Anmelden' }),
      to: page.getByRole('button', { name: 'Anmelden' }),
    });
  });

  test('Räume mit Filtern', async ({ page }) => {
    const isoDay = await start(page);
    await page.goto('/');
    const filters = page.getByRole('complementary', { name: 'Filter' });
    await filters.getByLabel('Gebäude', { exact: true }).selectOption({ label: 'MCI I' });
    await filters.getByLabel('Datum', { exact: true }).fill(isoDay);
    const filtered = roomSearch(page, (params) => params.has('building') && params.has('from'));
    await filters.getByLabel('Von', { exact: true }).fill('10:00');
    await filtered;
    await expect(page.getByRole('main').getByRole('status')).toHaveText(/ von 10:00 bis 11:00$/);
    await shoot(page, 'nutzer-raeume-filter');
  });

  test('Belegung eines Gebäudes', async ({ page }) => {
    const isoDay = await start(page);
    const building = await busiestBuilding(page.request, seedUsers.user, isoDay);
    await page.goto(`/?ansicht=belegung&gebaeude=${building.id}`);
    await expect(page.getByRole('grid')).toBeVisible();
    await shoot(page, 'nutzer-belegung');
  });

  test('Raumseite', async ({ page }) => {
    // Ein Raum, der den ganzen Tag frei ist: „Jetzt buchen“ geht
    await start(page);
    await openRoom(page, bookingRoom.name);
    await shoot(page, 'nutzer-raum');
  });

  test('Wochenplan', async ({ page }) => {
    // Der Raum mit den meisten Buchungen in der Woche, damit der Plan etwas zeigt
    const isoDay = await start(page);
    const name = await busiestRoomOfWeek(page.request, seedUsers.user, isoDay, bookingRoom.name);
    await openRoom(page, name);
    await page.getByRole('button', { name: 'Zeit wählen' }).click();
    await shoot(page, 'nutzer-raum-woche', page.getByRole('region', { name: 'Woche' }));
  });

  test.describe('am Handy', () => {
    test.use(PHONE);

    test('Räume und Filter', async ({ page }) => {
      await start(page);
      await page.goto('/');
      await expect(page.getByRole('main').getByRole('status')).toHaveText(/^\d+ Räume?$/);
      await shoot(page, 'nutzer-raeume-handy');
      await page.getByRole('button', { name: 'Filter' }).click();
      const sheet = page.getByRole('dialog', { name: 'Filter' });
      const filtered = roomSearch(page, (params) => params.has('building'));
      await sheet.getByLabel('Gebäude', { exact: true }).selectOption({ label: 'MCI I' });
      await filtered;
      await expect(sheet.getByRole('button', { name: /^\d+ Räume? anzeigen$/ })).toBeVisible();
      await shoot(page, 'nutzer-filter-handy');
    });

    test('Raum und „Jetzt buchen“', async ({ page }) => {
      await start(page);
      await openRoom(page, bookingRoom.name);
      await shoot(page, 'nutzer-raum-handy');
      await page.getByRole('button', { name: 'Jetzt buchen' }).click();
      await expect(page.getByRole('dialog', { name: 'Raum buchen' })).toBeVisible();
      await shoot(page, 'nutzer-buchen-handy');
    });
  });

  test.fixme(
    'Buchung bestätigt, mit Zugangsinfo',
    {
      annotation: {
        type: 'fehlt',
        description: 'Buchungs-API (INT-24) und Absenden im Dialog (INT-27)',
      },
    },
    async ({ page }) => {
      await start(page);
      await openRoom(page, bookingRoom.name);
      await page.getByRole('button', { name: 'Jetzt buchen' }).click();
      await page
        .getByRole('dialog', { name: 'Raum buchen' })
        .getByRole('button', { name: 'Buchen', exact: true })
        .click();
      await expect(page.getByText('Buchung bestätigt')).toBeVisible();
      await shoot(page, 'nutzer-buchung-bestaetigt');
    },
  );

  test.fixme(
    'Meine Buchungen mit Einchecken und Stornieren',
    {
      annotation: {
        type: 'fehlt',
        description: 'Meine Buchungen (INT-26, INT-28), Check-in mit Countdown (INT-31, INT-32)',
      },
    },
    async ({ page }) => {
      await start(page);
      await page.goto('/buchungen');
      await expect(page.getByRole('button', { name: /Einchecken/ }).first()).toBeVisible();
      await shoot(page, 'nutzer-meine-buchungen');
      await page
        .getByRole('button', { name: /Stornieren/ })
        .first()
        .click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await shoot(page, 'nutzer-stornieren');
    },
  );

  // Oberfläche steht seit INT-34 (Glocke im Header, Abschnitt „Erinnerungen“). Bleibt fixme, bis
  // die Bilder nach dem Feature-Freeze neu entstehen; Compose braucht dafür VAPID-Schlüssel
  // (README, „Web Push“), sonst bietet die App keine Erinnerungen an
  test.fixme(
    'Erinnerungen erlauben (Push)',
    { annotation: { type: 'fehlt', description: 'Bild nach dem Feature-Freeze (INT-33, INT-34)' } },
    async ({ page }) => {
      await start(page);
      await page.goto('/');
      await page
        .getByRole('banner')
        .getByRole('button', { name: /^Benachrichtigungen/ })
        .click();
      const dialog = page.getByRole('dialog', { name: 'Benachrichtigungen' });
      await expect(dialog.getByText('Wir erinnern dich an den Check-in')).toBeVisible();
      await shoot(page, 'nutzer-push');
    },
  );
});

test.describe('Manual: Konto (INT-14)', () => {
  test('Konto und Passwort ändern', async ({ page }) => {
    await start(page);
    await page.goto('/konto');
    const password = page.getByRole('heading', { level: 2, name: 'Passwort ändern' });
    await expect(password).toBeVisible();
    // Der Abschnitt passt nicht unter die Angaben ins Bild: oben an den Rand (unter den Header)
    await password.evaluate((heading) => heading.scrollIntoView({ block: 'start' }));
    // Nur das Formular (448 px breit), ohne Überschrift und Satz darüber: Die stehen im Text des
    // Manuals, und das Bild ist so 54 statt 65 mm hoch (Seitenbudget INT-53)
    const form = page.locator('form').filter({ has: page.getByLabel('Aktuelles Passwort') });
    await shoot(page, 'nutzer-konto', {
      from: form,
      to: page.getByRole('button', { name: 'Passwort ändern' }),
    });
  });
});

test.describe('Manual: Studierende', () => {
  test.use(PHONE);

  test('Raumliste zeigt nur freigegebene Räume', async ({ page }) => {
    await start(page, seedUsers.student);
    const id = await buildingIdByName(page.request, seedUsers.student, 'MCI I');
    await page.goto(`/?gebaeude=${id}`);
    await expect(page.getByRole('main').getByRole('heading', { level: 4 }).first()).toBeVisible();
    await shoot(page, 'studierende-raeume-handy');
  });
});

test.describe('Manual: Admin', () => {
  test('Gebäude & Räume', async ({ page }) => {
    await start(page, seedUsers.admin);
    await page.goto('/verwaltung');
    const toggle = page.getByRole('button', { name: rowNamed('MCI I') });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await shoot(page, 'admin-verwaltung');

    await page.getByRole('button', { name: 'Gebäude anlegen' }).click();
    const building = page.getByRole('dialog', { name: 'Gebäude anlegen' });
    await building.getByLabel('Name', { exact: true }).fill('MCI V');
    // Nur das Fenster: die Verwaltung dahinter ist schon im Bild davor
    await shoot(page, 'admin-gebaeude-anlegen', building);
  });

  test('Raum anlegen mit Zugangsart', async ({ page }) => {
    await start(page, seedUsers.admin);
    await page.goto('/verwaltung');
    await page.getByRole('button', { name: rowNamed('MCI I') }).click();
    await page.getByRole('button', { name: 'Raum anlegen in MCI I, Erdgeschoss' }).click();
    const sheet = page.getByRole('dialog', { name: 'Raum anlegen' });
    await sheet.getByLabel('Name', { exact: true }).fill('I-0.20 Besprechung');
    await sheet.getByLabel('Plätze', { exact: true }).fill('6');
    await shoot(page, 'admin-raum-anlegen', sheet);

    await sheet.getByRole('radio', { name: 'Schlüsselbox' }).check();
    const access = sheet.getByRole('group', { name: 'Zugangsart' });
    await access.evaluate((element) => element.scrollIntoView({ block: 'start' }));
    await shoot(page, 'admin-zugangsart', {
      from: access,
      to: sheet.getByText('Wo die Box hängt und was mit dem Schlüssel zu tun ist.'),
    });
  });

  test('Tags', async ({ page }) => {
    await start(page, seedUsers.admin);
    await page.goto('/verwaltung/tags');
    await expect(page.getByRole('heading', { level: 2, name: 'Alle Tags' })).toBeVisible();
    await shoot(page, 'admin-tags');
  });

  test('Nutzer', async ({ page }) => {
    await start(page, seedUsers.admin);
    // Nur die Konten des Seeds: Die E2E-Tests legen eigene an (deaktiviert, gelöscht wird nie)
    await page.goto('/verwaltung/nutzer?suche=demo.mci.local');
    await expect(page.getByRole('heading', { level: 2, name: 'Konten' })).toBeVisible();
    await expect(page.getByText('5 Konten')).toBeVisible();
    // Nur Filter und die ersten drei Konten (das eigene mit „Dein Konto“, zwei mit „Deaktivieren“):
    // Header, Titel und Unternavigation kennt man aus „Gebäude & Räume“; so ist das Bild 60 statt
    // 96 mm hoch (Seitenbudget INT-53) und zeigt keinen Header, der sich noch ändern kann
    await shoot(page, 'admin-nutzer', {
      from: page.getByRole('search', { name: 'Konten filtern' }),
      to: page.getByRole('listitem').filter({ hasText: 'Max Mitarbeiter' }),
    });
  });

  test('Türanzeige am Tablet', async ({ page }) => {
    const { now, isoDay } = await pinClockToNextWeekday(page);
    // Ein Raum mit einer Buchung später am Tag, damit „Nächste Buchung“ etwas zeigt
    const building = await busiestBuilding(page.request, seedUsers.admin, isoDay);
    const withLater = building.rooms.find((room) =>
      room.bookings.some((booking) => Date.parse(booking.start) > now.getTime()),
    );
    const roomId =
      withLater?.roomId ?? (await roomIdFor(page.request, seedUsers.admin, staffOnlyRoom.name));
    const day = await roomDay(page.request, seedUsers.admin, roomId, isoDay);
    await page.route('**/api/v1/display/rooms/*', async (route) => {
      const response = await route.fetch();
      const real = (await response.json()) as Record<string, unknown>;
      await route.fulfill({ response, json: displayAt(real, day, now) });
    });
    await page.goto(`/display/${roomId}`);
    await expect(page.getByText('Heute', { exact: true })).toBeVisible();
    await shoot(page, 'admin-tueranzeige');
  });

  test.fixme(
    'Statistik',
    { annotation: { type: 'fehlt', description: 'Statistik-API (INT-39) und Dashboard (INT-40)' } },
    async ({ page }) => {
      await start(page, seedUsers.admin);
      await page.goto('/statistik');
      await expect(page.getByRole('heading', { level: 1, name: 'Statistik' })).toBeVisible();
      await shoot(page, 'admin-statistik');
    },
  );

  test.fixme(
    'Türsystem-Simulator',
    { annotation: { type: 'fehlt', description: 'PIN (INT-35) und Simulator (INT-36)' } },
    async ({ page }) => {
      await start(page, seedUsers.admin);
      await page.goto('/verwaltung');
      await page.getByRole('link', { name: 'Türsystem-Simulator' }).click();
      await expect(page.getByRole('button', { name: 'An Tür eingeben' })).toBeVisible();
      await shoot(page, 'admin-simulator');
    },
  );
});
