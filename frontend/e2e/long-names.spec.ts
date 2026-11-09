import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { pinClockToNextWeekday } from './support/clock';
import { simulateMciNetwork } from './support/network';
import { seedRooms, seedUsers } from './support/seed';

/**
 * Lange Namen ohne Leerzeichen (deutsche Komposita, Raumcodes) dürfen weder einen Dialog noch eine
 * Zeile sprengen. Der Test legt dafür einen Tag mit 50 Zeichen an, so viel wie das Backend
 * erlaubt, und löscht ihn danach wieder (Tags lassen sich anders als Räume löschen); dazu einen Raum
 * mit langem Code ohne Leerzeichen, den er am Ende deaktiviert. Der Raum trägt zwei solche Tags und
 * die vordefinierten: Seine Ausstattung ist länger als eine Zeile der Raumseite am Desktop.
 */
// Eindeutig je Worker (fullyParallel: jeder Worker legt seinen eigenen Tag an und löscht ihn)
const unique = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const tagName = `E2E${unique}Hochleistungsvideokonferenzanlagemitdecke`.slice(0, 50);
let tagId: number | undefined;
const secondTagName = `E2E${unique}Dokumentenkameraunterstützungsvorrichtung`.slice(0, 50);
let secondTagId: number | undefined;
// Ein realistischer Raumcode ohne Leerzeichen (Code und Name mit Bindestrich verbunden). Neu je
// Lauf von beforeAll: Mit fullyParallel kann derselbe Worker die Hooks mehrmals ausführen, und der
// Raum vom ersten Mal ist nur deaktiviert, nicht gelöscht; derselbe Name gäbe 409 (Notiz INT-45)
let setups = 0;
let roomName = '';
const roomBuilding = 'MCI II';
let roomId: number | undefined;

test.describe('Lange Namen', () => {
  test.beforeAll(async ({ request }) => {
    setups += 1;
    roomName = `H4.17-${unique}${setups}Hörsaalvorbereitungsraum`;
    const token = await apiToken(request, seedUsers.admin);
    const response = await request.post('/api/v1/admin/tags', {
      headers: authHeaders(token),
      data: { name: tagName },
    });
    expect(response.status(), `Tag „${tagName}“ anlegen`).toBe(201);
    tagId = ((await response.json()) as { id: number }).id;
    const second = await request.post('/api/v1/admin/tags', {
      headers: authHeaders(token),
      data: { name: secondTagName },
    });
    expect(second.status(), `Tag „${secondTagName}“ anlegen`).toBe(201);
    secondTagId = ((await second.json()) as { id: number }).id;
    // Nur die vordefinierten dazu: Tags anderer Tests (E2E…) können zwischendurch verschwinden
    const predefined = (
      (await (await request.get('/api/v1/tags', { headers: authHeaders(token) })).json()) as {
        id: number;
        predefined: boolean;
      }[]
    )
      .filter((tag) => tag.predefined)
      .map((tag) => tag.id);

    // Raum nicht für Studierende: student-rooms.spec.ts gleicht deren Liste mit der Verwaltung ab
    const buildings = (await (
      await request.get('/api/v1/admin/buildings', { headers: authHeaders(token) })
    ).json()) as { name: string; floors: { id: number }[] }[];
    const floorId = buildings.find((building) => building.name === roomBuilding)?.floors[0]?.id;
    expect(floorId, `Stockwerk in ${roomBuilding}`).toBeDefined();
    const created = await request.post('/api/v1/admin/rooms', {
      headers: authHeaders(token),
      data: {
        floorId,
        name: roomName,
        seats: 4,
        doors: 1,
        displayType: 'NONE',
        hasVentilation: false,
        hasShading: false,
        orientation: null,
        accessible: false,
        walkMinutes: 2,
        accessType: 'OPEN',
        studentBookable: false,
        keyPickupInfo: null,
        keyboxPin: null,
        active: true,
        openingHours: [],
        tagIds: [tagId, secondTagId, ...predefined],
      },
    });
    expect(created.status(), `Raum „${roomName}“ anlegen`).toBe(201);
    roomId = ((await created.json()) as { id: number }).id;
  });

  // Abfragen, die zum Schluss noch laufen (Neuladen nach der 409, Polling), treffen sonst beim
  // Schließen der Seite auf `renameMciOne`: `response.json()` scheitert dann mit „Response has
  // been disposed“, und der Test fällt um, obwohl alles geprüft ist (1 von 2 vollen Läufen, INT-25)
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.afterAll(async ({ request }) => {
    const token = await apiToken(request, seedUsers.admin);
    // Gelöscht wird ein Raum nie: deaktiviert sieht ihn nur noch die Verwaltung
    if (roomId !== undefined) {
      await request.delete(`/api/v1/admin/rooms/${roomId}`, { headers: authHeaders(token) });
    }
    for (const id of [tagId, secondTagId]) {
      if (id !== undefined) {
        await request.delete(`/api/v1/admin/tags/${id}`, { headers: authHeaders(token) });
      }
    }
  });

  test('Raumcode ohne Leerzeichen: Raumseite, Belegung und Filter bei 320 und 390 px ohne seitliches Scrollen', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    // Die Belegung braucht einen offenen Tag; sonntags hätte sie keine Zeilen
    await pinClockToNextWeekday(page);
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/raeume/${roomId}`);
      await expect(page.getByRole('heading', { level: 1, name: roomName })).toBeVisible();
      await expectNoSideScroll(page);

      // Zeitplan des Gebäudes: der Code bleibt im Kopf seiner Zeile, statt über die Spur zu laufen
      await page.goto(`/?ansicht=belegung&gebaeude=${await buildingIdOf(page, roomBuilding)}`);
      const header = page.getByRole('rowheader', { name: new RegExp(`^${roomName}`) });
      await expect(header).toBeVisible();
      await expectFits(header);
      await expectNoSideScroll(page);
      await page.getByRole('button', { name: 'Liste', exact: true }).click();
      await expect(page.getByRole('heading', { level: 3, name: roomName })).toBeVisible();
      await expectNoSideScroll(page);

      // Der Tag mit 50 Zeichen als Chip im Filter-Sheet
      await page.goto('/');
      await page.getByRole('button', { name: /^Filter/ }).click();
      const chip = page.getByRole('dialog', { name: 'Filter' }).getByText(tagName, { exact: true });
      await expect(chip).toBeVisible();
      await expectNoSideScroll(page);
      await expectInside(chip, page.getByRole('dialog', { name: 'Filter' }));
    }
  });

  test('Raumseite am Desktop: lange Ausstattung bricht in ihrer Angabe um, statt die Seite zu verbreitern', async ({
    page,
  }) => {
    await signIn(page, seedUsers.admin);
    // 1024 px: drei Spalten wie am Tablet; ab 1280 px eine Zeile, die Ausstattung bekommt den Rest
    for (const width of [1024, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/raeume/${roomId}`);
      const facts = page.locator('dl', { has: page.getByText('Ausstattung', { exact: true }) });
      await expect(facts.getByText(secondTagName, { exact: false })).toBeVisible();
      await expectFits(facts);
      for (const cell of await facts.locator(':scope > div').all()) {
        await expectInside(cell, facts);
      }
      await expectNoSideScroll(page);
    }
  });

  test('Türanzeige: Raumname mit 99 Zeichen, „Heute“ bleibt quer und hoch ohne Scrollen sichtbar', async ({
    page,
    request,
  }) => {
    // Ein Raum nur für diesen Test, mit Leerzeichen und ohne Code am Anfang: der ganze Name steht
    // in der Schildstimme
    const token = await apiToken(request, seedUsers.admin);
    const longName =
      `Seminarraum für interdisziplinäre Projektarbeit und Präsentationen mit Videokonferenz ${unique}`.slice(
        0,
        99,
      );
    const created = await request.put(`/api/v1/admin/rooms/${roomId}`, {
      headers: authHeaders(token),
      data: { ...(await roomRequest(request, token, roomId!)), name: longName },
    });
    expect(created.status(), 'Raum umbenennen').toBe(200);
    try {
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 800, height: 1280 },
        { width: 1024, height: 768 },
      ]) {
        await page.setViewportSize(viewport);
        await page.goto(`/display/${roomId}`);
        await expect(page.getByRole('heading', { level: 1, name: longName })).toBeAttached();
        const today = page.getByRole('heading', { level: 2, name: 'Heute' });
        await expect(today).toBeInViewport({ ratio: 1 });
        const height = await page.evaluate(() => ({
          content: document.documentElement.scrollHeight,
          viewport: window.innerHeight,
        }));
        expect(height.content, `kein Scrollen bei ${viewport.width} × ${viewport.height}`).toBe(
          height.viewport,
        );
      }
    } finally {
      await request.put(`/api/v1/admin/rooms/${roomId}`, {
        headers: authHeaders(token),
        data: { ...(await roomRequest(request, token, roomId!)), name: roomName },
      });
    }
  });

  test('Tag mit 50 Zeichen: Chip bleibt in der Filterspalte am Desktop', async ({ page }) => {
    await signIn(page, seedUsers.admin);
    await page.goto('/');
    const filters = page.getByRole('complementary', { name: 'Filter' });
    const chip = filters.getByText(tagName, { exact: true });
    await expect(chip).toBeVisible();
    await expectFits(filters);
    // Auch die Chips danach liegen sichtbar in der Spalte, nicht seitlich daneben
    for (const other of ['Beamer', 'Whiteboard', 'Videokonferenz']) {
      await expectInside(filters.getByText(other, { exact: true }), filters);
    }
  });

  test('Tag mit 50 Zeichen: Löschdialog und Umbenennen bei 320 px ohne seitliches Scrollen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/tags');
    await expect(page.getByText(tagName, { exact: true })).toBeVisible();
    await expectNoSideScroll(page);

    await page.getByRole('button', { name: `${tagName} löschen` }).click();
    const dialog = page.getByRole('alertdialog', { name: `Tag „${tagName}“ löschen?` });
    await expect(dialog).toBeVisible();
    await expectFits(dialog.getByRole('heading', { name: `Tag „${tagName}“ löschen?` }));
    await expectFits(dialog);
    await dialog.getByRole('button', { name: 'Behalten' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: `${tagName} umbenennen` }).click();
    await expect(page.getByLabel(`Neuer Name für „${tagName}“`)).toBeFocused();
    await expectNoSideScroll(page);
  });

  // Gebäudename mit 99 Zeichen ohne Leerzeichen (erlaubt sind 100). Nur in der Seite des Tests
  // umbenannt (`renameMciOne`): Die anderen Tests laufen parallel gegen dieselben Daten
  for (const who of ['user', 'admin'] as const) {
    test(`Gebäudename mit 99 Zeichen: Standort im Header (${who}) bei 768, 1024 und 1280 px ohne seitliches Scrollen`, async ({
      page,
    }) => {
      await renameMciOne(page);
      await simulateMciNetwork(page, seedUsers[who], 'MCI I');
      await signIn(page, seedUsers[who]);
      for (const width of [768, 1024, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/');
        const location = page
          .getByRole('banner')
          .getByRole('button', { name: /^Standort \(Simulation\)/ });
        // Der Name sagt den ganzen Gebäudenamen, auch wenn der Text gekürzt ist
        await expect(location).toHaveAccessibleName(
          `Standort (Simulation): Im MCI-Netz von ${longBuilding}, ändern`,
        );
        await expectNoSideScroll(page);
        // Rechts daneben Glocke und Konto, ganz im Bild (seit INT-14 steht dort kein „Abmelden“)
        await expect(
          page.getByRole('banner').getByRole('button', { name: /^Benachrichtigungen/ }),
        ).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole('banner').getByRole('link', { name: /^Konto/ })).toBeInViewport(
          { ratio: 1 },
        );
      }
    });
  }

  test('Gebäudename mit 99 Zeichen: Standort-Dialog und Buchungsdialog bei 320 px brechen um', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await renameMciOne(page);
    await simulateMciNetwork(page, seedUsers.user, 'MCI I');
    await signIn(page, seedUsers.user);
    const room = seedRooms.find((candidate) => candidate.building === 'MCI I')!;
    const roomId = await roomIdFor(page.request, seedUsers.user, room.name);

    // Standort-Dialog über die Seite „Konto“ (am Handy steht der Standort nicht im Header, INT-14):
    // die Wahl in Worten, Beschriftung und Hinweis der Wahl brechen um
    await page.goto('/konto');
    const section = page.getByRole('region', { name: 'Standort (Simulation)' });
    const chosen = section.locator('p', { hasText: `Im MCI-Netz von ${longBuilding}` });
    await expect(chosen).toBeVisible();
    await expectFits(chosen);
    await expectNoSideScroll(page);
    await section.getByRole('button', { name: 'Standort ändern' }).click();
    const location = page.getByRole('dialog', { name: 'Standort' });
    const hint = location.getByText(`Gehzeit als Vorlauf für Räume in ${longBuilding}`, {
      exact: false,
    });
    await expect(hint).toBeVisible();
    await expectFits(hint);
    await expectInside(hint, location);
    await expectNoSideScroll(page);
    await location.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(location).toBeHidden();

    await page.goto(`/raeume/${roomId}`);
    await expect(page.getByRole('heading', { level: 1, name: room.name })).toBeVisible();

    // Buchungsdialog aus der Liste: Zeile „Standort (Simulation)“ und der Hinweis zum Vorlauf
    await page.getByRole('button', { name: 'Liste', exact: true }).click();
    await page
      .getByRole('button', { name: /^Buchen ab / })
      .last()
      .click();
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    const leadHint = sheet.getByText(`Im Netz von ${longBuilding} reicht die Gehzeit`, {
      exact: false,
    });
    await expect(leadHint).toBeVisible();
    await expectFits(leadHint);
    await expectInside(leadHint, sheet);
    await expectFits(sheet.getByText(`Im MCI-Netz von ${longBuilding}`, { exact: true }));
    await expectNoSideScroll(page);
  });

  test('Gebäudename mit 99 Zeichen: leere Raumgruppen nach 409 bei 320 px, der Link bricht um', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await renameMciOne(page);
    await simulateMciNetwork(page, seedUsers.user, 'MCI I');
    await signIn(page, seedUsers.user);
    const room = seedRooms.find((candidate) => candidate.building === 'MCI I')!;
    const roomId = await roomIdFor(page.request, seedUsers.user, room.name);
    // Der Server lehnt ab und hat nichts anzubieten: alle drei Gruppen sind leer (Prüfung G4)
    await page.route(/\/api\/v1\/bookings$/, async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await route.fulfill({
        status: 409,
        contentType: 'application/problem+json',
        json: {
          type: 'about:blank',
          title: 'Raum bereits gebucht',
          status: 409,
          detail: 'Der Raum ist in diesem Zeitraum bereits gebucht.',
          code: 'ROOM_TAKEN',
          alternatives: { sameRoom: [], otherRooms: [], largerRooms: [] },
        },
      });
    });
    await page.goto(`/raeume/${roomId}`);
    await expect(page.getByRole('heading', { level: 1, name: room.name })).toBeVisible();
    await page.getByRole('button', { name: 'Liste', exact: true }).click();
    await page
      .getByRole('button', { name: /^Buchen ab / })
      .last()
      .click();
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();

    const larger = sheet.getByRole('link', { name: `Größere Räume im ${longBuilding}` });
    await expect(larger).toBeVisible();
    await expectFits(larger.locator('xpath=..'));
    await expectInside(larger, sheet);
    await expectNoSideScroll(page);
  });

  test('Tag mit 50 Zeichen: „Speichern“ steht ab 768 px neben dem Feld, nicht darunter', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 800 });
    await signIn(page, seedUsers.admin);
    await page.goto('/verwaltung/tags');
    await page.getByRole('button', { name: `${tagName} umbenennen` }).click();

    const field = page.getByLabel(`Neuer Name für „${tagName}“`);
    const save = page.getByRole('button', { name: 'Speichern' });
    const [fieldBox, saveBox] = [await field.boundingBox(), await save.boundingBox()];
    expect(fieldBox && saveBox).toBeTruthy();
    // Gleiche Oberkante: die Beschriftung über dem Feld bricht nicht in eine zweite Zeile
    expect(Math.abs(fieldBox!.y - saveBox!.y)).toBeLessThanOrEqual(1);
    await expectNoSideScroll(page);
  });
});

/** Gebäudename mit 99 Zeichen ohne Leerzeichen (ein deutsches Kompositum, wie in Bug INT-77). */
const longBuilding =
  'Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstellengebäudeverwaltungszentrale'.slice(
    0,
    99,
  );

/**
 * Benennt „MCI I“ nur für diese Seite um: in `GET /buildings` (Standort, Raumliste) und in
 * `GET /rooms/{id}` (Raumseite, Buchungsdialog). Die Daten des Ersatz-Backends bleiben, wie sie sind.
 * Nur in `Lange Namen`: dessen `afterEach` nimmt die Route vor dem Schließen der Seite wieder weg.
 */
async function renameMciOne(page: Page) {
  await page.route(/\/api\/v1\/(buildings|rooms\/\d+)$/, async (route) => {
    const response = await route.fetch();
    const body: unknown = await response.json();
    const renamed = Array.isArray(body)
      ? body.map((building: { name?: string }) =>
          building.name === 'MCI I' ? { ...building, name: longBuilding } : building,
        )
      : (body as { buildingName?: string }).buildingName === 'MCI I'
        ? { ...(body as object), buildingName: longBuilding }
        : body;
    await route.fulfill({ response, json: renamed });
  });
}

async function expectNoSideScroll(page: Page) {
  const widths = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.content, 'Seite scrollt nicht seitlich').toBeLessThanOrEqual(widths.viewport);
}

/** Der Raum als vollständige Anfrage für `PUT /admin/rooms/{id}` (PUT ersetzt alles). */
async function roomRequest(
  request: APIRequestContext,
  token: string,
  id: number,
): Promise<Record<string, unknown>> {
  const response = await request.get('/api/v1/admin/rooms', { headers: authHeaders(token) });
  const rooms = (await response.json()) as ({
    id: number;
    tags: { id: number }[];
    keyboxPin?: string;
  } & Record<string, unknown>)[];
  const room = rooms.find((candidate) => candidate.id === id);
  expect(room, `Raum ${id} in der Verwaltung`).toBeDefined();
  const { tags, keyboxPin, ...rest } = room!;
  return { ...rest, keyboxPin: keyboxPin ?? null, tagIds: tags.map((tag) => tag.id) };
}

/** ID eines Gebäudes aus Sicht der angemeldeten Seite (`GET /api/v1/buildings`). */
async function buildingIdOf(page: Page, name: string): Promise<number> {
  const id = await page.evaluate(async (wanted) => {
    const token = window.sessionStorage.getItem('mrb.token');
    const response = await fetch('/api/v1/buildings', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const buildings = (await response.json()) as { id: number; name: string }[];
    return buildings.find((building) => building.name === wanted)?.id;
  }, name);
  expect(id, `Gebäude „${name}“`).toBeDefined();
  return id!;
}

/** Das Element liegt waagrecht ganz im Behälter (nicht abgeschnitten, nicht daneben). */
async function expectInside(locator: Locator, container: Locator) {
  const [box, outer] = [await locator.boundingBox(), await container.boundingBox()];
  expect(box && outer, 'Element und Behälter sind sichtbar').toBeTruthy();
  expect(box!.x, 'linker Rand im Behälter').toBeGreaterThanOrEqual(outer!.x - 0.5);
  expect(box!.x + box!.width, 'rechter Rand im Behälter').toBeLessThanOrEqual(
    outer!.x + outer!.width + 0.5,
  );
}

/** Der Inhalt ist nicht breiter als das Element selbst (nichts ragt hinaus oder wird abgeschnitten). */
async function expectFits(locator: Locator) {
  const widths = await locator.evaluate((element) => ({
    content: element.scrollWidth,
    box: element.clientWidth,
  }));
  expect(widths.content, 'Inhalt passt in die Breite').toBeLessThanOrEqual(widths.box);
}
