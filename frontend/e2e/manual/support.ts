import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { apiToken, authHeaders } from '../support/auth';
import { seedRooms, type SeedUser } from '../support/seed';

/**
 * Hilfen für die Bilder des Benutzer-Manuals (INT-53, `npm run manual:screenshots`). Die Bilder
 * landen in docs/manual/bilder/ (`snapshotPathTemplate` in playwright.manual.config.ts) und werden
 * von den Markdown-Dateien daneben eingebunden.
 */

/** Handy wie im Manual beschrieben: 390 × 844 CSS-Pixel, Touch, Faktor 1 (kleine Dateien). */
export const PHONE = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
} as const;

/**
 * Wartet auf die Antwort der Raumsuche (`GET /rooms`), deren Parameter `expected` erfüllen. Vor der
 * Änderung eines Filters aufrufen, danach abwarten: Bis die neue Liste da ist, zeigt die Seite die
 * alte mit der alten Zahl (und `aria-busy`, worauf `shoot` zusätzlich wartet).
 */
export function roomSearch(
  page: Page,
  expected: (params: URLSearchParams) => boolean,
): Promise<unknown> {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/v1/rooms' && response.ok() && expected(url.searchParams);
  });
}

/**
 * Wartet, bis die Seite ruhig ist: Schriften geladen, nichts lädt mehr (`aria-busy`, Platzhalter),
 * keine Animation läuft. Danach Maus aus dem Bild und Fokus weg, sonst stünden Hover-Farben und
 * Fokusrahmen im Bild, die beim Lesen niemand sieht.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(page.locator('.animate-pulse-soft')).toHaveCount(0);
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== 'running'),
  );
  if (!(await page.evaluate(() => matchMedia('(pointer: coarse)').matches))) {
    await page.mouse.move(0, 0);
  }
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) active.blur();
  });
  // Zwei Frames: Hover und Fokus sind dann sicher neu gezeichnet
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/**
 * Speichert ein Bild `<name>.png`: die sichtbare Fläche der Seite, ein Element oder einen
 * Ausschnitt. Animationen stehen still, die Schreibmarke ist ausgeblendet.
 *
 * Über `toHaveScreenshot` mit `updateSnapshots: 'changed'` (playwright.manual.config.ts): Eine
 * Datei wird nur neu geschrieben, wenn sich das Bild sichtbar geändert hat. Chrome zeichnet
 * Strichellinien nicht bei jedem Lauf gleich (im Wochenplan wichen bei 2 von 8 Läufen 87 Pixel um
 * einen Farbwert ab); ohne den Vergleich stünde nach manchem Lauf ein geändertes Bild in Git, an dem
 * niemand etwas sieht. Fehlt ein Bild, legt der Lauf es an.
 */
export async function shoot(
  page: Page,
  name: string,
  target?: Locator | { from: Locator; to: Locator },
): Promise<void> {
  await settle(page);
  const file = `${name}.png`;
  if (!target) {
    await expect(page).toHaveScreenshot(file);
  } else if ('from' in target) {
    // Ausschnitt vom oberen Rand von `from` bis zum unteren Rand von `to`, über die volle Breite
    // von `from`; beide müssen dafür im Bild stehen
    const top = await target.from.boundingBox();
    const bottom = await target.to.boundingBox();
    if (!top || !bottom) throw new Error(`Ausschnitt für „${name}“ nicht im Bild`);
    const margin = 12;
    await expect(page).toHaveScreenshot(file, {
      clip: {
        x: Math.max(0, top.x - margin),
        y: Math.max(0, top.y - margin),
        width: top.width + 2 * margin,
        height: bottom.y + bottom.height - top.y + 2 * margin,
      },
    });
  } else {
    await expect(target).toHaveScreenshot(file);
  }
}

interface ApiTimelineBooking {
  start: string;
  end: string;
  status: 'RESERVED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'RELEASED';
}

interface ApiRoomTimeline {
  roomId: number;
  roomName: string;
  openingHours: { date: string; open: string; close: string }[];
  bookings: ApiTimelineBooking[];
}

async function getJson<T>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const response = await request.get(path, { headers: authHeaders(token) });
  expect(response.status(), `GET ${path}`).toBe(200);
  return (await response.json()) as T;
}

/**
 * Gebäude mit den meisten Buchungen an einem Tag, damit die Belegung im Bild etwas zeigt. Die
 * Buchungen im Seed liegen relativ zu „heute“; welcher Tag am meisten hat, hängt also vom Tag der
 * Aufnahme ab. Ohne Buchungen das erste Gebäude nach Namen.
 */
export async function busiestBuilding(
  request: APIRequestContext,
  user: SeedUser,
  isoDay: string,
): Promise<{ id: number; name: string; rooms: ApiRoomTimeline[] }> {
  const token = await apiToken(request, user);
  const buildings = await getJson<{ id: number; name: string }[]>(
    request,
    token,
    '/api/v1/buildings',
  );
  const sorted = [...buildings].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  let best: { id: number; name: string; rooms: ApiRoomTimeline[]; count: number } | null = null;
  for (const building of sorted) {
    const { rooms } = await getJson<{ rooms: ApiRoomTimeline[] }>(
      request,
      token,
      `/api/v1/buildings/${building.id}/timeline?date=${isoDay}`,
    );
    const count = rooms.reduce((sum, room) => sum + room.bookings.length, 0);
    if (!best || count > best.count) best = { ...building, rooms, count };
  }
  if (!best) throw new Error('Keine Gebäude in der API');
  return best;
}

/**
 * Was in der Verwaltung vom Seed abweicht (e2e/support/seed.ts): Gebäude, Räume und eigene Tags,
 * die der Seed nicht anlegt, zusätzliche Stockwerke, fehlende und deaktivierte Seed-Räume. Solche
 * Daten stünden sonst in den Bildern, etwa der deaktivierte `E2E-… Testraum` aus den E2E-Tests oder
 * ein „MCI V“, das jemand von Hand ausprobiert hat. Leer, wenn die Demo-Daten frisch sind.
 */
export async function differencesFromSeed(
  request: APIRequestContext,
  admin: SeedUser,
): Promise<string[]> {
  const token = await apiToken(request, admin);
  const buildings = await getJson<{ name: string; active: boolean; floors: unknown[] }[]>(
    request,
    token,
    '/api/v1/admin/buildings',
  );
  const rooms = await getJson<{ name: string; active: boolean }[]>(
    request,
    token,
    '/api/v1/admin/rooms',
  );
  const tags = await getJson<{ name: string; predefined: boolean }[]>(
    request,
    token,
    '/api/v1/tags',
  );
  const seedFloors = new Map<string, Set<string>>();
  for (const room of seedRooms) {
    seedFloors.set(room.building, (seedFloors.get(room.building) ?? new Set()).add(room.floor));
  }
  const found: string[] = [];
  for (const building of buildings) {
    const floors = seedFloors.get(building.name);
    if (!floors) found.push(`Gebäude „${building.name}“`);
    else if (!building.active) found.push(`Gebäude „${building.name}“ deaktiviert`);
    else if (building.floors.length !== floors.size) {
      found.push(`Gebäude „${building.name}“ mit ${building.floors.length} Stockwerken`);
    }
  }
  for (const room of rooms) {
    if (!seedRooms.some((seed) => seed.name === room.name)) found.push(`Raum „${room.name}“`);
    else if (!room.active) found.push(`Raum „${room.name}“ deaktiviert`);
  }
  for (const seed of seedRooms) {
    if (!rooms.some((room) => room.name === seed.name)) found.push(`Raum „${seed.name}“ fehlt`);
  }
  for (const tag of tags) {
    if (!tag.predefined) found.push(`Tag „${tag.name}“`);
  }
  return found;
}

/** ID eines Gebäudes nach Namen (`GET /buildings`). */
export async function buildingIdByName(
  request: APIRequestContext,
  user: SeedUser,
  name: string,
): Promise<number> {
  const token = await apiToken(request, user);
  const buildings = await getJson<{ id: number; name: string }[]>(
    request,
    token,
    '/api/v1/buildings',
  );
  const found = buildings.find((building) => building.name === name);
  if (!found) throw new Error(`Gebäude „${name}“ nicht in der API`);
  return found.id;
}

/** Montag der Woche eines Kalendertags `JJJJ-MM-TT`, im selben Format. */
function mondayOf(isoDay: string): string {
  const [year, month, day] = isoDay.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

/**
 * Raum mit den meisten Buchungen in der Woche eines Tags, damit der Wochenplan im Bild etwas zeigt;
 * bei Gleichstand gewinnt `preferred`. Wie beim Gebäude hängt das vom Tag der Aufnahme ab.
 */
export async function busiestRoomOfWeek(
  request: APIRequestContext,
  user: SeedUser,
  isoDay: string,
  preferred: string,
): Promise<string> {
  const token = await apiToken(request, user);
  const { content } = await getJson<{ content: { id: number; name: string }[] }>(
    request,
    token,
    '/api/v1/rooms?size=100',
  );
  const monday = mondayOf(isoDay);
  let best = { name: preferred, count: -1 };
  for (const room of content) {
    const week = await getJson<ApiRoomTimeline>(
      request,
      token,
      `/api/v1/rooms/${room.id}/timeline?date=${monday}&days=7`,
    );
    const count = week.bookings.length;
    if (count > best.count || (count === best.count && room.name === preferred)) {
      best = { name: room.name, count };
    }
  }
  return best.name;
}

/** Ein Tag eines Raums (`GET /rooms/{id}/timeline`), wie ihn die Türanzeige vom Server bekäme. */
export async function roomDay(
  request: APIRequestContext,
  user: SeedUser,
  roomId: number,
  isoDay: string,
): Promise<ApiRoomTimeline> {
  const token = await apiToken(request, user);
  return getJson<ApiRoomTimeline>(
    request,
    token,
    `/api/v1/rooms/${roomId}/timeline?date=${isoDay}&days=1`,
  );
}

/** Check-in-Frist nach Beginn (CLAUDE.md, `booking.checkin-window-minutes`). */
const CHECKIN_WINDOW_MS = 5 * 60_000;

/** Status eines Raums zu einem Zeitpunkt, gerechnet wie die Raumsuche des Backends. */
interface StateAt {
  status: 'FREE' | 'RESERVED' | 'OCCUPIED';
  running: ApiTimelineBooking | null;
  deadline: number | null;
  next: ApiTimelineBooking | null;
}

/**
 * Status, laufende und nächste Buchung zu `now` aus den Buchungen eines Raums: belegt, solange
 * eine eingecheckte Buchung läuft; reserviert, solange eine Reservierung läuft und die
 * Check-in-Frist noch nicht vorbei ist; sonst frei (CLAUDE.md, „Raumstatus“).
 */
function stateAt(bookings: ApiTimelineBooking[], now: Date): StateAt {
  const time = now.getTime();
  const active = bookings.filter(
    (booking) => booking.status === 'RESERVED' || booking.status === 'CHECKED_IN',
  );
  const running =
    active.find((booking) => Date.parse(booking.start) <= time && time < Date.parse(booking.end)) ??
    null;
  const deadline = running ? Date.parse(running.start) + CHECKIN_WINDOW_MS : null;
  const status =
    running?.status === 'CHECKED_IN'
      ? 'OCCUPIED'
      : running && deadline !== null && deadline > time
        ? 'RESERVED'
        : 'FREE';
  const next =
    active
      .filter((booking) => Date.parse(booking.start) > time)
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0] ?? null;
  return { status, running, deadline, next };
}

/**
 * Der Server rechnet Status und nächste Buchung mit seiner echten Uhr, die Seite im Bild läuft mit
 * der angehaltenen (nächster Werktag, 09:50). Ohne Abgleich stünde in der Raumliste etwa „Frei bis
 * Sa., 17.10.“, obwohl die Seite Montag zeigt. Deshalb ersetzt diese Funktion in den Antworten der
 * Raumsuche (`GET /rooms`) und der Raumseite (`GET /rooms/{id}`) `status`, `currentBooking` und
 * `nextBooking` durch
 * den Stand zur angehaltenen Zeit, gerechnet aus der Belegung des Raums ab dem angehaltenen Tag
 * (sieben Tage, wie die Raumseite). Alles andere kommt unverändert vom Server.
 */
export async function alignServerClock(
  page: Page,
  user: SeedUser,
  now: Date,
  isoDay: string,
): Promise<void> {
  const token = await apiToken(page.request, user);
  const { content } = await getJson<{ content: { id: number }[] }>(
    page.request,
    token,
    '/api/v1/rooms?size=100',
  );
  const states = new Map<number, StateAt>();
  for (const room of content) {
    const week = await getJson<ApiRoomTimeline>(
      page.request,
      token,
      `/api/v1/rooms/${room.id}/timeline?date=${isoDay}&days=7`,
    );
    states.set(room.id, stateAt(week.bookings, now));
  }
  const patch = (room: { id: number }) => {
    const state = states.get(room.id);
    if (!state) return room;
    const nextBooking = state.next ? { start: state.next.start, end: state.next.end } : undefined;
    // Laufende Buchung nur, wenn aus ihr „reserviert“ oder „belegt“ folgt (INT-30)
    const currentBooking =
      state.running && state.status !== 'FREE'
        ? { start: state.running.start, end: state.running.end }
        : undefined;
    return { ...room, status: state.status, currentBooking, nextBooking };
  };
  await page.route(
    (url) => url.pathname === '/api/v1/rooms' || /^\/api\/v1\/rooms\/\d+$/.test(url.pathname),
    async (route) => {
      const response = await route.fetch();
      if (response.status() !== 200) return route.fulfill({ response });
      const body = (await response.json()) as { id: number } | { content: { id: number }[] };
      const json = 'content' in body ? { ...body, content: body.content.map(patch) } : patch(body);
      await route.fulfill({ response, json });
    },
  );
}

/**
 * Antwort von `GET /display/rooms/{id}` zum angehaltenen Zeitpunkt, aus demselben Grund wie
 * `alignServerClock`: Status, laufende und nächste Buchung gerechnet wie `DisplayService`, aus dem
 * Tag des Raums. Raum, Gebäude und Stockwerk kommen unverändert vom Server (`real`).
 */
export function displayAt(
  real: Record<string, unknown>,
  day: ApiRoomTimeline,
  now: Date,
): Record<string, unknown> {
  const { status, running, deadline, next } = stateAt(day.bookings, now);
  return {
    ...real,
    status,
    currentStart: status === 'FREE' ? null : running!.start,
    currentEnd: status === 'FREE' ? null : running!.end,
    checkinDeadline: status === 'RESERVED' ? new Date(deadline!).toISOString() : null,
    nextStart: next?.start ?? null,
    nextEnd: next?.end ?? null,
    openToday: day.openingHours[0] ?? null,
    nextOpening: null,
    todayBookings: day.bookings
      .filter((booking) => booking.status !== 'CANCELLED' && booking.status !== 'RELEASED')
      .map(({ start, end, status: bookingStatus }) => ({ start, end, status: bookingStatus })),
    generatedAt: now.toISOString(),
  };
}
