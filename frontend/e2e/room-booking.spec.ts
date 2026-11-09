import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn, signInWithForm } from './support/auth';
import { expectNoAxeViolations, waitUntilStill } from './support/axe';
import { pinClockToNextWeekday } from './support/clock';
import { simulateMciNetwork } from './support/network';
import { bookingRoom, flowRoom, seedRoom, seedUsers, type SeedUser } from './support/seed';

/**
 * Hauptfluss „Login → Raum suchen → buchen → einchecken → auschecken“ als Mitarbeiterin (Lena).
 * Suchen, Buchen (INT-27) und der Konflikt mit Alternativen laufen gegen Ersatz und Compose;
 * Einchecken und Auschecken (INT-31, INT-32) brauchen eine laufende Reservierung und laufen nur
 * gegen das Ersatz-Backend.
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
    // Räume des Gebäudes stehen da, andere nicht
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
    await expect(main.getByRole('heading', { level: 3 })).toHaveText([bookingRoom.name]);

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

    // „Jetzt buchen“: Ohne Wahl ist die App nicht im MCI-Netz (Entscheidung 21.10.2026; der
    // Standort-Dialog nach dem Anmelden ist hier schon ohne Wahl geschlossen), es gilt der längere
    // Vorlauf: 09:50 plus 60 Minuten (und eine Minute Luft) → ab 11:00 eine Stunde
    const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
    await expect(bookNow).not.toHaveAttribute('aria-disabled', 'true');
    await expect(
      page.getByText(
        'Vorschlag: 11:00 bis 12:00. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten.',
        { exact: false },
      ),
    ).toBeVisible();
    await bookNow.click();
    await expectBookingSheet(page, '11:00', '12:00');

    // Im Dialog über „Ändern“ ausdrücklich das MCI-Netz des Gebäudes simulieren (Standort-Dialog,
    // INT-29): dann reicht die Gehzeit, und der Vorschlag rückt auf 10:00 nach
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    await expect(sheet.getByText('Standort (Simulation)')).toBeVisible();
    await expect(sheet.getByText('Nicht im MCI-Netz', { exact: true })).toBeVisible();
    await sheet.getByRole('button', { name: 'Standort ändern' }).click();
    const location = page.getByRole('dialog', { name: 'Standort' });
    await location
      .getByRole('radio', { name: `Im MCI-Netz von ${bookingRoom.building}`, exact: true })
      .check();
    await location.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(location).toBeHidden();
    await expect(sheet.getByRole('button', { name: 'Standort ändern' })).toBeFocused();
    await expect(
      sheet.getByText(`Im Netz von ${bookingRoom.building} reicht die Gehzeit als Vorlauf`, {
        exact: false,
      }),
    ).toBeVisible();
    await expectBookingSheet(page, '10:00', '11:00');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(bookNow).toBeFocused();

    // Die Wahl gilt für den Tab: „Jetzt buchen“ schlägt jetzt ab der Gehzeit vor (09:50 → 10:00)
    // und sagt, dass das an der Simulation liegt
    await expect(
      page.getByText(
        `Vorschlag: 10:00 bis 11:00. Im Netz von ${bookingRoom.building} (Simulation) reicht die Gehzeit als Vorlauf.`,
        { exact: false },
      ),
    ).toBeVisible();
    await bookNow.click();
    await expectBookingSheet(page, '10:00', '11:00');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(bookNow).toBeFocused();

    // „Zeit wählen“: Fokus auf den Wochenplan, dort eine freie Zeit aus der Liste wählen (im
    // simulierten Netz ist 10:00 erlaubt)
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
 * parallel und brauchen „Jetzt buchen“ in `bookingRoom`.
 *
 * Die Uhr im Browser steht wie in den übrigen Tests auf dem nächsten Werktag um 09:50, und die Seite
 * simuliert das MCI-Netz des Gebäudes (`simulateMciNetwork`; ohne Wahl gälten 60 Minuten Vorlauf):
 * „Jetzt buchen“ bucht dann den nächsten Werktag ab 10:00, zu jeder Tageszeit des Testlaufs und
 * auch am Wochenende. Der Server rechnet mit seiner echten Uhr; für ihn liegt die Buchung in der Zukunft
 * (Vorlauf, 30 Tage und Öffnungszeit passen). Lena hat im Seed am nächsten Tag 09:00 bis 10:00 eine
 * Buchung; die grenzt nur an (Limit pro Zeitpunkt, INT-24).
 *
 * Beim Einschalten von Einchecken (INT-31/32): Einchecken geht nur, wenn die Buchung auf dem
 * Server begonnen hat. Die Buchung aus diesem Test beginnt erst morgen; der Test braucht dafür eine
 * laufende Buchung (`POST /__fake/bookings` im Ersatz-Backend) oder eine verstellte Uhr des Servers
 * (`FAKE_API_NOW`). Am Ende storniert `afterAll` die Buchungen des Ablaufs, damit ein zweiter Lauf
 * gegen dasselbe Backend wieder freie Zeit findet.
 */
test.describe.serial('Buchen, Einchecken, Auschecken', () => {
  test.afterAll(async ({ playwright }, testInfo) => {
    const request = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL });
    await cancelOwnBookings(request, seedUsers.user, flowRoom.name);
    await request.dispose();
  });

  test('Buchen: „Jetzt buchen“, bestätigen, Zugang und Check-in-Frist, die Buchung steht im Plan', async ({
    page,
  }) => {
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.user);
    // Vor Ort im Gebäude des Raums (Simulation), damit die Gehzeit als Vorlauf gilt
    const networkBuildingId = await simulateMciNetwork(page, seedUsers.user, flowRoom.building);
    await openFlowRoom(page);

    // 09:50 plus 3 Min Gehzeit (und eine Minute Luft): ab 10:00 für eine Stunde
    const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
    await expect(bookNow).not.toHaveAttribute('aria-disabled', 'true');
    await bookNow.click();
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('10:00');
    await expect(sheet.getByLabel('Ende', { exact: true })).toHaveValue('11:00');
    await expect(sheet.getByText('Deine Auswahl')).toBeVisible();
    // Die Buchung schickt das simulierte Netz als Header mit (INT-29); der Server prüft damit den
    // Vorlauf. Im Body steht kein Gebäude mehr
    const posted = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/v1/bookings'),
    );
    await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();
    const request = await posted;
    expect(request.headers()['x-simulated-location']).toBe(`building:${networkBuildingId}`);
    expect(request.postDataJSON()).not.toHaveProperty('networkBuildingId');

    const done = page.getByRole('dialog', { name: 'Buchung bestätigt' });
    await expect(done).toContainText('10:00 bis 11:00');
    await expect(done).toContainText(flowRoom.name.split(' ').slice(1).join(' '));
    // Offener Raum: kein Code; die Frist für den Check-in steht dabei
    await expect(done).toContainText('Der Raum ist offen zugänglich.');
    await expect(done).toContainText(
      'Check-in von 10:00 bis 10:05 unter „Meine Buchungen“. Ohne Check-in wird der Raum um 10:05 wieder frei.',
    );
    // Gleich in den eigenen Kalender (INT-41): die Schaltfläche nennt genau diese Buchung
    await expect(
      done.getByRole('button', {
        name: `Zum Kalender hinzufügen: ${flowRoom.name} heute von 10:00 bis 11:00`,
        exact: true,
      }),
    ).toHaveText('Zum Kalender hinzufügen');
    await expect(done.getByRole('button', { name: 'Fertig' })).toBeFocused();
    await waitUntilStill(done);
    await expectNoAxeViolations(page, 'Raumseite, Buchung bestätigt');

    // Nach dem Schließen zeigt der Plan die Zeit als eigene Buchung (neu geladen, ohne Warten)
    await done.getByRole('button', { name: 'Fertig' }).click();
    await expect(done).toBeHidden();
    await expect(
      page.getByRole('gridcell', { name: '10:00 bis 10:15, meine Buchung von 10:00 bis 11:00' }),
    ).toBeVisible();

    // „Meine Buchungen“ (INT-28) über die Navigation: die neue Buchung steht unter „Kommend“ mit
    // Tag, Zeit, Raum, Zugang und Check-in-Fenster. Den Reiter wählt der Test selbst: Ohne Wahl
    // öffnet die Seite den ersten mit Einträgen, und je nach Wochentag läuft gerade eine von Lenas
    // Buchungen aus dem Seed
    await page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('link', { name: 'Meine Buchungen' })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Meine Buchungen' })).toBeVisible();
    await page.getByRole('tab', { name: /^Kommend/ }).click();
    await expect(page.getByRole('tab', { name: /^Kommend/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const row = page
      .getByRole('tabpanel')
      .getByRole('listitem')
      .filter({ hasText: flowRoom.name })
      .filter({ hasText: '10:00 bis 11:00' });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Heute');
    await expect(row.getByRole('link', { name: flowRoom.name })).toBeVisible();
    // Offener Raum: die Zeile für den Zutritt sagt das statt eines PINs (PIN: Test „ein größerer
    // Raum aus den Alternativen …“ unten)
    await expect(row).toContainText('Raum ist offen');
    await expect(row).toContainText('Reserviert');
    await expect(row).toContainText('Check-in 10:00 bis 10:05');
  });

  test('Einchecken mit Countdown, danach Auschecken: Raum belegt, dann wieder frei', async ({
    page,
  }) => {
    // Die Buchung aus dem Test davor beginnt erst am nächsten Werktag; eine laufende Reservierung
    // legt nur das Ersatz-Backend an (POST /__fake/bookings). Gegen Compose fehlt dafür ein Weg.
    const fakeApi = process.env.E2E_FAKE_API_URL;
    test.skip(
      !fakeApi,
      'Braucht eine Reservierung im offenen Check-in-Fenster; die legt nur das Ersatz-Backend an (npm run e2e:fake).',
    );

    const token = await apiToken(page.request, seedUsers.user);
    const me = await page.request.get('/api/v1/me', { headers: authHeaders(token) });
    const { id: userId } = (await me.json()) as { id: number };
    const roomId = await roomIdFor(page.request, seedUsers.user, flowRoom.name);
    const now = Date.now();
    const inserted = await page.request.post(`${fakeApi}/__fake/bookings`, {
      data: {
        roomId,
        userId,
        start: new Date(now - 60_000).toISOString(),
        end: new Date(now + 59 * 60_000).toISOString(),
      },
    });
    expect(inserted.status(), 'Reservierung im Ersatz-Backend').toBe(201);

    await signIn(page, seedUsers.user);
    // Reiter „Aktuell“: Check-in-Fenster offen (INT-28, INT-32)
    await page.goto('/buchungen?ansicht=aktuell');
    const booking = page.getByRole('tabpanel').getByRole('listitem').filter({
      hasText: flowRoom.name,
    });
    await expect(booking).toContainText('bis zur Freigabe');
    await expectNoAxeViolations(page, 'Meine Buchungen, Check-in offen');
    await booking
      .getByRole('button', { name: `In ${flowRoom.name} einchecken`, exact: true })
      .click();

    // Toast; „Eingecheckt“ allein stünde auch im Status der Karte
    await expect(page.getByText(`${flowRoom.name} gehört dir bis`)).toBeVisible();
    await expect(booking).toContainText('Eingecheckt');
    const checkout = booking.getByRole('button', {
      name: `Aus ${flowRoom.name} auschecken`,
      exact: true,
    });
    await expect(checkout).toBeFocused();
    const room = () => page.request.get(`/api/v1/rooms/${roomId}`, { headers: authHeaders(token) });
    expect(((await (await room()).json()) as { status: string }).status).toBe('OCCUPIED');

    await checkout.click();
    // Rückfrage (INT-28): Auschecken lässt sich nicht rückgängig machen
    await page
      .getByRole('alertdialog', { name: 'Jetzt auschecken?' })
      .getByRole('button', { name: 'Auschecken' })
      .click();
    await expect(page.getByText('Ausgecheckt', { exact: true })).toBeVisible();
    expect(((await (await room()).json()) as { status: string }).status).not.toBe('OCCUPIED');
  });
});

/**
 * Raum für den Konflikt: offen, im Seed ohne kommende Buchungen und in keinem anderen Test. Nicht
 * `bookingRoom` und nicht `flowRoom`: die Buchung des Admins machte dort „Jetzt buchen“ der anderen
 * Tests kaputt.
 */
const conflictRoom = seedRoom('III-0.05 Gruppenraum');

test.describe('Buchen bei einem Konflikt', () => {
  let adminBooking: { request: APIRequestContext; id: number } | null = null;
  let switchedRoom: { request: APIRequestContext; name: string } | null = null;

  test.afterEach(async () => {
    if (switchedRoom) {
      await cancelOwnBookings(switchedRoom.request, seedUsers.user, switchedRoom.name);
      switchedRoom = null;
    }
    if (!adminBooking) return;
    const { request, id } = adminBooking;
    const token = await apiToken(request, seedUsers.admin);
    await request.delete(`/api/v1/bookings/${id}`, { headers: authHeaders(token) });
    adminBooking = null;
  });

  /**
   * Raumseite des Konfliktraums, „Jetzt buchen“ (vor Ort: ab 10:00), auf Wunsch eine andere Zeit;
   * dann bucht der Admin dieselbe Zeit über die API, und „Buchen“ bekommt 409 mit Alternativen.
   * Liefert die Region, die Antwort der 409 und den frühesten Beginn des Dialogs (der Vorschlag von
   * „Jetzt buchen“: jetzt plus Gehzeit und eine Minute, aufgerundet).
   */
  async function conflictAt(
    page: Page,
    from?: string,
  ): Promise<{ alternatives: Locator; offered: Offered; earliest: Date }> {
    const { now } = await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.user);
    // Vor Ort im Gebäude des Raums (Simulation): „Jetzt buchen“ schlägt ab 10:00 vor
    await simulateMciNetwork(page, seedUsers.user, conflictRoom.building);
    const id = await roomIdFor(page.request, seedUsers.user, conflictRoom.name);
    await page.goto(`/raeume/${id}`);
    await expect(page.getByRole('heading', { level: 1, name: conflictRoom.name })).toBeVisible();
    await expect(page.getByRole('grid')).toBeVisible();

    // Ab hier bleibt die Belegung für die Seite auf dem Stand ihrer ersten Abfrage, wie zwischen zwei
    // Abfragen (15 s): Dass jemand anderes inzwischen bucht, weiß nur der Server
    await holdTimelines(page);
    await page.getByRole('button', { name: 'Jetzt buchen' }).click();
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('10:00');
    let start = new Date(now.getTime() + 10 * 60_000);
    const earliest = start;
    if (from) {
      await sheet.getByLabel('Beginn', { exact: true }).fill(from);
      const [hours = 0, minutes = 0] = from.split(':').map(Number);
      start = new Date(start.getTime() + ((hours - 10) * 60 + minutes) * 60_000);
    }
    await expect(sheet.getByText('Deine Auswahl')).toBeVisible();

    // Der Admin bucht dieselbe Zeit über die API
    const end = new Date(start.getTime() + 60 * 60_000);
    adminBooking = {
      request: page.request,
      id: await createBooking(page.request, seedUsers.admin, id, start, end),
    };

    const conflict = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && response.url().endsWith('/api/v1/bookings'),
    );
    await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();
    const answer = await conflict;
    expect(answer.status()).toBe(409);
    const offered = ((await answer.json()) as { alternatives: Offered }).alternatives;
    const alternatives = sheet.getByRole('region', { name: 'Andere Möglichkeiten' });
    await expect(alternatives.getByRole('heading', { name: 'Andere Möglichkeiten' })).toBeFocused();
    await expect(sheet).toContainText('Zu dieser Zeit ist der Raum inzwischen gebucht.');
    await expect(page.getByRole('dialog', { name: 'Buchung bestätigt' })).toHaveCount(0);
    return { alternatives, offered, earliest };
  }

  test('Konflikt: 409 mit Alternativen des Servers in drei Gruppen, ein Tipp übernimmt die Zeit', async ({
    page,
  }) => {
    const { alternatives, offered, earliest } = await conflictAt(page);
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    for (const group of [
      'Andere Zeit, gleicher Raum',
      'Anderer Raum, gleiche Zeit',
      'Größerer Raum',
    ]) {
      await expect(alternatives.getByRole('group', { name: group })).toBeVisible();
    }
    // Die Zeiten der 409 stehen da, außer denen vor dem frühesten Beginn des Dialogs: Gegen das
    // Ersatz-Backend rechnet der Server mit seiner echten Uhr (für ihn ist der Werktag meist noch
    // nicht da) und schlägt auch 08:00 und 09:00 vor, die Seite steht auf 09:50. Gegen Compose und
    // mit gleicher Uhr bleiben alle drei (Prüfung C6)
    const shown = offered.sameRoom.filter((option) => new Date(option.start) >= earliest);
    expect(shown.length, 'mindestens eine Zeit der 409 gilt auch für den Dialog').toBeGreaterThan(
      0,
    );
    const times = alternatives
      .getByRole('group', { name: 'Andere Zeit, gleicher Raum' })
      .getByRole('button');
    await expect(times).toHaveText(
      shown.map((option) => new RegExp(`^${clock(option.start)} bis ${clock(option.end)}`)),
    );
    // III-0.05 hat 4 Plätze und ein Whiteboard: im MCI III gibt es keinen ähnlichen Raum, aber
    // zwei größere, der kleinste zuerst (Seed); III-0.02 fehlt das Whiteboard
    expect(offered.otherRooms).toEqual([]);
    expect(offered.largerRooms.map((room) => room.roomName)).toEqual([
      'III-0.02 Besprechung',
      'III-1.11 Workshop',
    ]);
    await expect(
      alternatives.getByRole('group', { name: 'Anderer Raum, gleiche Zeit' }),
    ).toContainText('Zu dieser Zeit ist kein ähnlicher Raum frei.');
    const larger = alternatives.getByRole('group', { name: 'Größerer Raum' }).getByRole('button');
    await expect(larger).toHaveText([/^III-0\.02\s*Besprechung/, /^III-1\.11\s*Workshop/]);
    await expect(larger.first()).toContainText('ohne Whiteboard');
    await waitUntilStill(sheet);
    await expectNoAxeViolations(page, 'Buchungsdialog mit Alternativen des Servers');

    // Ein Tipp übernimmt die Zeit; der Fokus steht auf „Buchen“
    await times.first().click();
    await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('11:00');
    await expect(sheet.getByLabel('Ende', { exact: true })).toHaveValue('12:00');
    await expect(sheet.getByRole('button', { name: 'Buchen', exact: true })).toBeFocused();
    await expect(alternatives).toHaveCount(0);
  });

  test('Konflikt: ein größerer Raum aus den Alternativen, der Dialog wechselt dorthin und bucht', async ({
    page,
  }) => {
    // Eine andere Zeit als der Test davor: beide laufen gleichzeitig, der Admin bucht je eine
    const { alternatives } = await conflictAt(page, '14:00');
    const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
    const larger = alternatives.getByRole('group', { name: 'Größerer Raum' });
    switchedRoom = { request: page.request, name: 'III-0.02 Besprechung' };
    // Name „III-0.02 Besprechung, 8 Plätze, 2 Min Gehzeit, Übernehmen“ (Leerraum je nach Browser)
    await larger
      .getByRole('button', { name: /^III-0\.02 Besprechung\s*,\s*8 Plätze\s*,\s*2 Min Gehzeit/ })
      .click();

    // Derselbe Dialog, jetzt für III-0.02 zur selben Zeit, mit dessen Gehzeit; darunter, woher,
    // mit dem Weg zurück
    await expect(sheet.getByRole('button', { name: 'Buchen', exact: true })).toBeFocused();
    await expect(sheet).toContainText('III-0.02 Besprechung');
    await expect(sheet).toContainText(`Statt ${conflictRoom.name}, dort ist die Zeit belegt.`);
    await expect(sheet.getByRole('button', { name: 'Zurück zu III-0.05' })).toBeVisible();
    await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('14:00');
    await expect(sheet.getByLabel('Ende', { exact: true })).toHaveValue('15:00');
    await expect(sheet.getByText('Deine Auswahl')).toBeVisible();
    await expect(sheet.getByText(/reicht die Gehzeit als Vorlauf \(2 Min\)/)).toBeVisible();
    await expect(sheet.getByRole('region', { name: 'Andere Möglichkeiten' })).toHaveCount(0);
    await waitUntilStill(sheet);
    await expectNoAxeViolations(page, 'Buchungsdialog nach dem Wechsel des Raums');

    const posted = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/v1/bookings'),
    );
    await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();
    const body = (await posted).postDataJSON() as { roomId: number };
    expect(body.roomId).toBe(await roomIdFor(page.request, seedUsers.user, 'III-0.02 Besprechung'));
    const done = page.getByRole('dialog', { name: 'Buchung bestätigt' });
    await expect(done).toContainText('14:00 bis 15:00');
    await expect(done).toContainText('III-0.02');
    // III-0.02 hat eine Tür mit PIN (DIGITAL): die Bestätigung zeigt ihn (INT-35), Ziffer für Ziffer
    await expect(done).toContainText('PIN für die Tür');
    const pin = await done.getByText(/^\d{6}$/).textContent();

    // „Meine Buchungen“ nennt unter „Kommend“ in der Zeile der Buchung denselben PIN (INT-27)
    await done.getByRole('button', { name: 'Fertig' }).click();
    await expect(done).toBeHidden();
    await page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('link', { name: 'Meine Buchungen' })
      .click();
    await page.getByRole('tab', { name: /^Kommend/ }).click();
    const row = page
      .getByRole('tabpanel')
      .getByRole('listitem')
      .filter({ hasText: 'III-0.02 Besprechung' })
      .filter({ hasText: '14:00 bis 15:00' });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`PIN für die Tür ${pin}`);
  });
});

/** Was die 409 an Vorschlägen trägt (`BookingAlternatives`, INT-25), soweit der Test es braucht. */
interface Offered {
  sameRoom: { start: string; end: string }[];
  otherRooms: { roomName: string }[];
  largerRooms: { roomName: string }[];
}

/** `HH:MM` in Wiener Zeit, wie der Dialog Zeiten nennt. */
function clock(instant: string): string {
  return new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(instant));
}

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
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue(from);
  await expect(sheet.getByLabel('Ende', { exact: true })).toHaveValue(to);
  await expect(sheet.getByText('Deine Auswahl')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Buchen', exact: true })).toBeEnabled();
}

/**
 * Hält die Timelines der Räume auf dem Stand ihrer ersten Antwort nach dem Aufruf: Jede weitere
 * Abfrage derselben Adresse bekommt die Antwort von damals (Polling, Neuladen nach dem 409).
 */
async function holdTimelines(page: Page): Promise<void> {
  const first = new Map<string, { status: number; body: string; contentType: string }>();
  await page.route(/\/api\/v1\/rooms\/\d+\/timeline\?/, async (route) => {
    const url = route.request().url();
    let answer = first.get(url);
    if (!answer) {
      const response = await route.fetch();
      answer = {
        status: response.status(),
        body: await response.text(),
        contentType: response.headers()['content-type'] ?? 'application/json',
      };
      first.set(url, answer);
    }
    await route.fulfill(answer);
  });
}

/** Bucht über die API (`POST /api/v1/bookings`) und liefert die ID der Buchung. */
async function createBooking(
  request: APIRequestContext,
  user: SeedUser,
  roomId: number,
  start: Date,
  end: Date,
): Promise<number> {
  const token = await apiToken(request, user);
  const response = await request.post('/api/v1/bookings', {
    headers: authHeaders(token),
    data: { roomId, start: start.toISOString(), end: end.toISOString() },
  });
  expect(response.status(), `Buchung von ${user.email} über die API`).toBe(201);
  return ((await response.json()) as { id: number }).id;
}

/**
 * Storniert die noch aktiven Buchungen einer Person in einem Raum (Aufräumen nach dem Ablauf).
 * Beendete oder schon stornierte bleiben, wie sie sind (409).
 */
async function cancelOwnBookings(
  request: APIRequestContext,
  user: SeedUser,
  roomName: string,
): Promise<void> {
  const token = await apiToken(request, user);
  const response = await request.get('/api/v1/bookings/me', {
    params: { from: new Date().toISOString() },
    headers: authHeaders(token),
  });
  if (response.status() !== 200) return;
  const bookings = (await response.json()) as { id: number; roomName: string; status: string }[];
  for (const booking of bookings) {
    if (booking.roomName !== roomName || !['RESERVED', 'CHECKED_IN'].includes(booking.status)) {
      continue;
    }
    await request.delete(`/api/v1/bookings/${booking.id}`, { headers: authHeaders(token) });
  }
}
