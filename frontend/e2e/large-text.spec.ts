import { expect, test, type Locator, type Page } from '@playwright/test';
import { bookRoom, myBookings, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { waitUntilStill } from './support/axe';
import { pinClockToNextWeekday, weekdayAt } from './support/clock';
import { expectFocusVisible } from './support/focus';
import { seedRoom, seedRooms, seedUsers } from './support/seed';
import {
  contentWiderThanBox,
  fieldsNarrowerThanContent,
  labelsInPadding,
  overflowInDialog,
  rootFontSize,
  setTextScale,
  sidewaysScroll,
  wordsBrokenMidWord,
} from './support/textScale';

/**
 * Große Schrift am Handy (INT-46, WCAG 1.4.4 und 1.4.10): 320 px breit, Schrift des Browsers auf
 * 150 % und 200 % (wie „Schriftgröße“ in Chrome). Viele Android-Handys stehen auf 115 bis 130 %.
 * Gemessen vor der Behebung: Räume scrollte bei 200 % 102 px seitlich (Umschalter „Ansicht“), die
 * Verwaltung 107 px („Gebäude anlegen“), „Buchung bestätigt“ 93 px (Raumseite dahinter und „Zu
 * meinen Buchungen“); in „Meine Buchungen“ blieben dem Status 19 px, „Reserviert“ brach Buchstabe
 * für Buchstabe um, und die Namen der Tab-Leiste brachen ab 110 % mitten im Wort um
 * („Buchunge|n“). Als Admin: vier Einträge in der Tab-Leiste, die engste Lage. In der Gegenprüfung
 * dazu gefunden: die Umschalter „Dauer“ im Sheet „Raum buchen“ (200 %: „120 Min“ 33 px breiter als
 * sein Rahmen), „Vorherige Seite“ in „Alle Buchungen“ mit zwei Seiten (18 px seitlich) und „Zu den
 * Räumen“ auf der 404-Seite und auf „Kein Zugriff“ (je 23 px).
 */

/** Raum für die Buchung in „Meine Buchungen“ (offen, Schlüsselbox; kein anderer Test bucht ihn). */
const listRoom = seedRoom('IV-0.01 Altbau Salon');
/** Raum für „Jetzt buchen“ bis zur Bestätigung (Schlüsselbox: Code groß, Abholhinweis). */
const dialogRoom = seedRoom('IV-1.02 Besprechung');
/** Raum für 21 Buchungen, damit „Alle Buchungen“ zwei Seiten hat (kein anderer Test bucht ihn). */
const pagedRoom = seedRoom('II-1.07 Seminar');

test.describe('Große Schrift am Handy (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  /** Kein seitliches Scrollen; die Meldung nennt, was über den Rand ragt. */
  async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
    const { scrollX, beyond } = await sidewaysScroll(page);
    expect(scrollX, `${where}: seitliches Scrollen; über den Rand: ${beyond.join('; ')}`).toBe(0);
  }

  /** Beschriftungen ganz zu sehen: nicht breiter als ihr Rahmen, kein Umbruch mitten im Wort. */
  async function expectWholeLabels(locator: Locator, where: string): Promise<void> {
    await expect(locator.first()).toBeVisible();
    expect(await contentWiderThanBox(locator), `${where}: breiter als der Rahmen`).toEqual([]);
    expect(await wordsBrokenMidWord(locator), `${where}: mitten im Wort`).toEqual([]);
  }

  /** Die Namen der Tab-Leiste brechen nur an einer Silbe mit Trennstrich um. */
  async function expectTabLabelsBreakAtSyllables(page: Page, where: string): Promise<void> {
    // `exact`: Die Verwaltung hat darunter noch „Bereiche der Verwaltung“
    const tabs = page.getByRole('navigation', { name: 'Bereiche', exact: true }).getByRole('link');
    await expect(tabs).toHaveCount(4);
    // Vorbedingung: Mindestens ein Name steht in mehr als einer Zeile, sonst prüfte der Test nichts
    const wrapped = await tabs.evaluateAll(
      (links) =>
        links.filter((link) => {
          const shown = link.querySelector('span[aria-hidden="true"]');
          if (!shown) return false;
          return (
            shown.getBoundingClientRect().height >
            parseFloat(getComputedStyle(shown).lineHeight) * 1.5
          );
        }).length,
    );
    expect(wrapped, `${where}: Namen in mehr als einer Zeile`).toBeGreaterThan(0);
    expect(await wordsBrokenMidWord(tabs), `${where}: Tab-Leiste mitten im Wort`).toEqual([]);
  }

  /**
   * Tab rundherum in einem offenen Sheet oder Dialog, beginnend beim ersten Bedienelement (`first`,
   * hat den Fokus): Umschalt+Tab (Umlauf auf das letzte), Tab (Umlauf zurück auf das erste), dann
   * vorwärts, bis der Fokus wieder auf `first` steht. Nach jedem Schritt liegt das fokussierte
   * Element im Fenster und im sichtbaren Teil jedes Scrollbereichs, und nichts liegt darüber
   * (`expectFocusVisible`). Das Fenster scrollt im nächsten Frame nach dem Fokuswechsel, darum mit
   * kurzem Warten. Liefert die Zahl der Tab-Stopps.
   */
  async function tabAround(page: Page, first: Locator, where: string): Promise<number> {
    await expect(first).toBeFocused();
    const inView = (step: string) =>
      expect(async () => expectFocusVisible(page), `${where}, ${step}`).toPass({
        timeout: 2_000,
      });
    await page.keyboard.press('Shift+Tab');
    await expect(first).not.toBeFocused();
    await inView('Umschalt+Tab vom ersten Bedienelement');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await inView('Tab vom letzten Bedienelement');
    for (let stop = 1; stop <= 40; stop += 1) {
      await page.keyboard.press('Tab');
      await inView(`Tab ${stop}`);
      if (await first.evaluate((element) => element === document.activeElement)) return stop;
    }
    throw new Error(`${where}: nach 40 Tabs nicht wieder beim ersten Bedienelement`);
  }

  /** Vorbedingung: Das Fenster scrollt in sich (sonst kann der Umlauf nichts verdecken). */
  async function scrollsInside(dialog: Locator): Promise<boolean> {
    return dialog.evaluate((root) =>
      [root, ...root.querySelectorAll('*')].some(
        (element) =>
          /auto|scroll/.test(getComputedStyle(element).overflowY) &&
          element.scrollHeight > element.clientHeight + 1,
      ),
    );
  }

  for (const scale of [150, 200]) {
    test(`Räume, Meine Buchungen und Verwaltung bei ${scale} %: kein seitliches Scrollen, Tab-Leiste nur an Silben getrennt`, async ({
      page,
    }) => {
      // Eigene Buchung des Admins in vier Werktagen; je Größe eine andere Stunde, die Tests laufen
      // parallel. Am Ende storniert
      const roomId = await roomIdFor(page.request, seedUsers.admin, listRoom.name);
      const hour = scale === 150 ? 12 : 15;
      const booking = await bookRoom(
        page.request,
        seedUsers.admin,
        roomId,
        weekdayAt(4, hour),
        weekdayAt(4, hour + 1),
      );
      try {
        await pinClockToNextWeekday(page);
        await signIn(page, seedUsers.admin);
        await setTextScale(page, scale);

        await page.goto('/');
        // Vorbedingung: die Vergrößerung greift (16 px sind 100 %)
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        const firstRow = page.getByRole('article', { name: seedRoom('I-0.12 Besprechung').name });
        await expect(firstRow).toBeVisible();
        await expectNoSidewaysScroll(page, 'Räume');
        await expectWholeLabels(
          page.getByRole('group', { name: 'Ansicht' }).getByRole('button'),
          'Räume, Umschalter „Ansicht“',
        );
        await expectTabLabelsBreakAtSyllables(page, 'Räume');
        // Gebäude und Raumnamen des Seeds (keine überlangen Namen aus Daten) brechen nicht im Wort
        const firstBuilding = page.getByRole('group', { name: 'MCI I', exact: true });
        expect(
          await wordsBrokenMidWord(firstBuilding.getByRole('heading', { level: 2 })),
          'Räume: Überschrift des Gebäudes',
        ).toEqual([]);
        expect(
          await wordsBrokenMidWord(firstRow.getByRole('heading', { level: 3 })),
          'Räume: Name des Raums',
        ).toEqual([]);

        await page.goto('/buchungen?ansicht=kommend');
        const row = page
          .getByRole('tabpanel')
          .getByRole('listitem')
          .filter({ hasText: listRoom.name })
          .filter({ hasText: `${String(hour).padStart(2, '0')}:00 bis` });
        await expect(row).toContainText('Reserviert');
        await expectNoSidewaysScroll(page, 'Meine Buchungen');
        await expectTabLabelsBreakAtSyllables(page, 'Meine Buchungen');
        // Der Status bekommt eine eigene Zeile, statt neben „Stornieren“ zerquetscht zu werden
        expect(
          await wordsBrokenMidWord(row.getByText('Reserviert', { exact: true })),
          'Meine Buchungen: Status der Zeile',
        ).toEqual([]);

        await page.goto('/verwaltung');
        await expect(page.getByRole('heading', { level: 2, name: /^MCI I\b/ })).toBeVisible();
        await expectNoSidewaysScroll(page, 'Verwaltung');
        await expectWholeLabels(
          page.getByRole('button', { name: 'Gebäude anlegen' }),
          'Verwaltung, „Gebäude anlegen“',
        );
        await expectTabLabelsBreakAtSyllables(page, 'Verwaltung');
        // Ein Gebäude aufgeklappt: Vorher ragten „Stockwerk anlegen“ (150 %: 47 px), „Raum
        // anlegen“ sowie Plätze und Zugangsart der Raumzeilen über den Rand (200 %: 169 px), und
        // Raumnamen des Seeds brachen in der mitwachsenden Einrückung um („Besprechun|g“, 200 %)
        const toggle = page
          .getByRole('heading', { level: 2, name: /^MCI I\b/ })
          .getByRole('button');
        if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const tree = page.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`);
        const addButtons = tree.getByRole('button', {
          name: /^(Stockwerk|Raum) anlegen in MCI I\b/,
        });
        await expect(addButtons.first()).toBeVisible();
        await expectNoSidewaysScroll(page, 'Verwaltung, MCI I aufgeklappt');
        await expectWholeLabels(addButtons, 'Verwaltung, „Stockwerk anlegen“ und „Raum anlegen“');
        // Nur die Räume des Seeds: Ein eigener Raum aus admin-room.spec.ts (Name aus Daten, ohne
        // Leerzeichen) darf irgendwo umbrechen
        const seedNames = seedRooms
          .filter((room) => room.building === 'MCI I')
          .map((room) => room.name.replace(/[.-]/g, '\\$&'));
        const rows = tree.getByRole('button', {
          name: new RegExp(`^(${seedNames.join('|')}), .*bearbeiten$`),
        });
        await expect(rows).toHaveCount(seedNames.length);
        await expectWholeLabels(rows, 'Verwaltung, Raumzeilen des Seeds');
      } finally {
        const token = await apiToken(page.request, seedUsers.admin);
        await page.request.delete(`/api/v1/bookings/${booking.id}`, {
          headers: authHeaders(token),
        });
      }
    });
  }

  test('„Buchung bestätigt“ bei 200 und 150 %: nichts ragt über den Rand, „Zu meinen Buchungen“ ganz zu sehen', async ({
    page,
  }) => {
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.admin);
    await setTextScale(page, 200);
    const roomId = await roomIdFor(page.request, seedUsers.admin, dialogRoom.name);
    await page.goto(`/raeume/${roomId}`);
    try {
      // Gebucht wird am Handy auf der Raumseite: Sie liegt hinter dem Dialog und darf selbst nicht
      // seitlich scrollen (vorher 93 px), „Buchen“ und die Schaltflächen nicht im Wort umbrechen
      const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
      await expect(bookNow).toBeVisible();
      expect(await rootFontSize(page)).toBe(32);
      await expectNoSidewaysScroll(page, 'Raumseite, 200 %');
      const panel = page.getByRole('region', { name: 'Buchen' });
      expect(
        await wordsBrokenMidWord(panel.getByRole('heading')),
        'Raumseite, Überschrift „Buchen“ bei 200 %',
      ).toEqual([]);
      await expectWholeLabels(
        panel.getByRole('button', { name: /^(Jetzt buchen|Zeit wählen)$/ }),
        'Raumseite, „Jetzt buchen“ und „Zeit wählen“ bei 200 %',
      );
      // Zugang der Schlüsselbox (Text der App, nicht aus Daten): Neben dem Zeichen blieben bei
      // 200 % 6 em, „Schlüsselbo|x.“ brach mitten im Wort um; jetzt steht der Text darunter
      const accessText = page
        .getByRole('group', { name: 'Zugang' })
        .getByText(/den Code der Schlüsselbox\./);
      await expect(accessText).toBeVisible();
      expect(
        await wordsBrokenMidWord(accessText),
        'Raumseite, Zugang der Schlüsselbox bei 200 %',
      ).toEqual([]);

      await bookNow.click();
      const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
      const durations = sheet.getByRole('group', { name: 'Dauer' }).getByRole('button');
      await expect(durations).toHaveCount(4);
      // Inhalt des Sheets: Vorher standen die vier Umschalter „Dauer“ immer nebeneinander und waren
      // schmaler als ihre Beschriftung (200 %: „120 Min“ +33 px, 150 %: +15 px), die Wörter liefen
      // ineinander; Beginn und Ende standen in zwei Spalten und schnitten die Minuten ab (200 %:
      // 128 px breit, „11:30“ braucht rund 200 px). Jetzt zwei Spalten bzw. untereinander, wenn das
      // Sheet schmaler als 20 rem ist
      const times = sheet.locator('input[type="time"]');
      await expect(times).toHaveCount(2);
      for (const scale of [200, 150]) {
        await setTextScale(page, scale);
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        await expectWholeLabels(
          sheet.getByRole('button'),
          `Raum buchen, Schaltflächen bei ${scale} %`,
        );
        expect(
          await overflowInDialog(sheet),
          `Raum buchen, breiter als das Sheet bei ${scale} %`,
        ).toEqual([]);
        expect(
          await fieldsNarrowerThanContent(times),
          `Raum buchen, Beginn und Ende bei ${scale} %`,
        ).toEqual([]);
      }
      await setTextScale(page, 200);
      // Bis der Zugang aus GET /bookings/me da ist, steht an seiner Stelle ein Platzhalter (10 rem
      // breit, bei 200 % 320 px: ragte 20 px über das Sheet, nur in manchen Läufen zu sehen). Der
      // Test hält die Antwort an, bis er den Dialog in diesem Zustand gemessen hat
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const myBookingsRequest = (url: URL) => url.pathname === '/api/v1/bookings/me';
      await page.route(myBookingsRequest, async (route) => {
        await held;
        await route.continue();
      });
      await sheet.getByRole('button', { name: 'Buchen', exact: true }).click();
      const done = page.getByRole('dialog', { name: 'Buchung bestätigt' });
      await expect(done.getByRole('button', { name: 'Fertig' })).toBeFocused();
      const keyboxCode = done.getByText(/^Code der Schlüsselbox/);
      await expect(keyboxCode).toHaveCount(0);
      expect(
        await overflowInDialog(done),
        'Buchung bestätigt, solange der Zugang lädt (200 %)',
      ).toEqual([]);
      release();
      await expect(keyboxCode).toBeVisible();
      await page.unroute(myBookingsRequest);

      for (const scale of [200, 150]) {
        await setTextScale(page, scale);
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        await expectNoSidewaysScroll(page, `Buchung bestätigt, ${scale} %`);
        // Der Dialog liegt mit fester Position über der Seite: Was an ihm übersteht, macht das
        // Dokument nicht breiter und fällt der Prüfung oben nicht auf
        expect(
          await overflowInDialog(done),
          `Buchung bestätigt, über den Dialog hinaus bei ${scale} %`,
        ).toEqual([]);
        const toList = done.getByRole('link', { name: 'Zu meinen Buchungen' });
        const fits = await toList.evaluate((link) => {
          const box = link.getBoundingClientRect();
          const dialog = link.closest('[role="dialog"]')!.getBoundingClientRect();
          return {
            inside: box.left >= dialog.left - 0.5 && box.right <= dialog.right + 0.5,
            cut: link.scrollWidth - link.clientWidth,
          };
        });
        expect(fits, `„Zu meinen Buchungen“ bei ${scale} %`).toEqual({ inside: true, cut: 0 });
        expect(
          await wordsBrokenMidWord(done.getByRole('heading', { name: 'Buchung bestätigt' })),
          `Titel bei ${scale} %`,
        ).toEqual([]);
        expect(await wordsBrokenMidWord(toList), `„Zu meinen Buchungen“ bei ${scale} %`).toEqual(
          [],
        );
      }
    } finally {
      // Die Buchung aus „Jetzt buchen“ wieder stornieren (auch Reste eines abgebrochenen Laufs)
      const token = await apiToken(page.request, seedUsers.admin);
      for (const booking of await myBookings(page.request, seedUsers.admin)) {
        if (booking.roomId === roomId && booking.status === 'RESERVED') {
          await page.request.delete(`/api/v1/bookings/${booking.id}`, {
            headers: authHeaders(token),
          });
        }
      }
    }
  });

  test('Belegung, Raumseite, Tags und Alle Buchungen bei 150 und 200 %: kein seitliches Scrollen', async ({
    page,
  }) => {
    // Vorher: Belegung ab 120 % (Umschalter „Darstellung“, 150 %: 93 px), Raumseite ab 175 %, Tags
    // und Alle Buchungen bei 200 % (Unternavigation, Raumauswahl); „Haupteingang“ und der Hinweis
    // der Tags brachen mitten im Wort um. Raum mit kurzer Ausstattung („Whiteboard“): Ein Wort aus
    // Daten, das länger als die Zeile ist („Videokonferenz,“ bei 200 %), bricht weiter irgendwo um.
    // Dazu ein eigener Tag (mit „Umbenennen“ und „Löschen“; bei 150 % ragten die 80 px über den
    // Rand), am Ende gelöscht
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.admin);
    const roomId = await roomIdFor(
      page.request,
      seedUsers.admin,
      seedRoom('II-0.03 Lernraum').name,
    );
    const token = await apiToken(page.request, seedUsers.admin);
    const tagName = `E2E${Date.now().toString(36)}Kamera`;
    const created = await page.request.post('/api/v1/admin/tags', {
      headers: authHeaders(token),
      data: { name: tagName },
    });
    expect(created.status(), `Tag „${tagName}“ anlegen`).toBe(201);
    const tagId = ((await created.json()) as { id: number }).id;
    try {
      for (const scale of [150, 200]) {
        await setTextScale(page, scale);

        await page.goto('/?ansicht=belegung');
        await expect(page.getByRole('grid')).toBeVisible();
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        await expectNoSidewaysScroll(page, `Belegung, ${scale} %`);
        await expectWholeLabels(
          page.getByRole('group', { name: 'Darstellung' }).getByRole('button'),
          `Belegung, Umschalter „Darstellung“ bei ${scale} %`,
        );

        await page.goto(`/raeume/${roomId}`);
        const facts = page.locator('dl', { has: page.getByText('Gehzeit', { exact: true }) });
        await expect(facts).toContainText('Haupteingang');
        await expect(page.getByRole('grid')).toBeVisible();
        await expectNoSidewaysScroll(page, `Raumseite, ${scale} %`);
        await expectWholeLabels(
          page.getByRole('group', { name: 'Zeitraum' }).getByRole('button'),
          `Raumseite, Umschalter „Zeitraum“ bei ${scale} %`,
        );
        expect(await wordsBrokenMidWord(facts), `Raumseite, Angaben bei ${scale} %`).toEqual([]);
        expect(
          await wordsBrokenMidWord(
            page.getByRole('group', { name: 'Öffnungszeiten' }).getByRole('heading'),
          ),
          `Raumseite, „Öffnungszeiten“ bei ${scale} %`,
        ).toEqual([]);

        await page.goto('/verwaltung/tags');
        const notice = page.getByText(/^Vordefinierte Tags gehören/);
        await expect(notice).toBeVisible();
        await expectNoSidewaysScroll(page, `Tags, ${scale} %`);
        expect(await wordsBrokenMidWord(notice), `Tags, Hinweis bei ${scale} %`).toEqual([]);
        await expectWholeLabels(
          page.getByRole('button', { name: new RegExp(`^${tagName} (umbenennen|löschen)$`) }),
          `Tags, „Umbenennen“ und „Löschen“ bei ${scale} %`,
        );

        await page.goto('/verwaltung/buchungen');
        await expect(page.getByRole('combobox', { name: 'Raum' })).toBeVisible();
        // Status der Zeilen („Reserviert“): wie in „Meine Buchungen“ unter statt neben „Stornieren“
        const statuses = page.locator('[data-status]');
        await expect(statuses.first()).toBeVisible();
        await expectNoSidewaysScroll(page, `Alle Buchungen, ${scale} %`);
        expect(await wordsBrokenMidWord(statuses), `Alle Buchungen, Status bei ${scale} %`).toEqual(
          [],
        );
      }
    } finally {
      await page.request.delete(`/api/v1/admin/tags/${tagId}`, { headers: authHeaders(token) });
    }
  });
  test('„Aktuell“ in Meine Buchungen bei 200 %: Einchecken, Auschecken und Zum Raum ganz zu sehen', async ({
    page,
  }) => {
    // Eine Buchung im offenen Check-in-Fenster und eine eingecheckte legt nur das Ersatz-Backend an
    // (POST /__fake/bookings, wie room-booking.spec.ts); gegen Compose fehlt dafür ein Weg
    const fakeApi = process.env.E2E_FAKE_API_URL;
    test.skip(
      !fakeApi,
      'Braucht laufende Buchungen; die legt nur das Ersatz-Backend an (npm run e2e:fake).',
    );
    const token = await apiToken(page.request, seedUsers.admin);
    const me = await page.request.get('/api/v1/me', { headers: authHeaders(token) });
    const { id: userId } = (await me.json()) as { id: number };
    const now = Date.now();
    const minutes = 60_000;
    const ids: number[] = [];
    // Offener Raum (Check-in-Fenster offen) und Raum mit Tür-PIN (eingecheckt); kein anderer Test
    // bucht sie
    const open = await roomIdFor(
      page.request,
      seedUsers.admin,
      seedRoom('IV-1.06 Projektraum').name,
    );
    const digital = await roomIdFor(
      page.request,
      seedUsers.admin,
      seedRoom('III-0.02 Besprechung').name,
    );
    try {
      for (const data of [
        {
          roomId: open,
          userId,
          start: new Date(now - minutes).toISOString(),
          end: new Date(now + 59 * minutes).toISOString(),
        },
        {
          roomId: digital,
          userId,
          start: new Date(now - 30 * minutes).toISOString(),
          end: new Date(now + 30 * minutes).toISOString(),
          status: 'CHECKED_IN',
          checkedInAt: new Date(now - 28 * minutes).toISOString(),
          checkinSource: 'APP',
        },
      ]) {
        const inserted = await page.request.post(`${fakeApi}/__fake/bookings`, { data });
        expect(inserted.status(), 'Buchung im Ersatz-Backend').toBe(201);
        ids.push(((await inserted.json()) as { id: number }).id);
      }

      await signIn(page, seedUsers.admin);
      await setTextScale(page, 200);
      await page.goto('/buchungen?ansicht=aktuell');
      // Nur die Karten zählen: Das Gerätepanel (INT-38) in der eingecheckten Karte hat eigene
      // Listeneinträge (Tür, Licht, Lüftung); jede Karte in „Aktuell“ hat „Zum Raum“
      const cards = page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ has: page.getByRole('link', { name: 'Zum Raum' }) });
      await expect(cards).toHaveCount(2);
      expect(await rootFontSize(page)).toBe(32);
      await expectNoSidewaysScroll(page, 'Aktuell, 200 %');
      // Vorher: „Auschecken“ und „Zum Raum“ in zwei Spalten abgeschnitten, „Einchecken“ 16 px über
      // seinem Rahmen, „zugänglich.“ neben dem Schloss mitten im Wort umgebrochen
      await expectWholeLabels(
        cards.getByRole('button', { name: /einchecken$|auschecken$|stornieren$/ }),
        'Aktuell, Schaltflächen',
      );
      await expectWholeLabels(cards.getByRole('link', { name: 'Zum Raum' }), 'Aktuell, „Zum Raum“');
      await expectWholeLabels(cards.getByText('Der Raum ist offen zugänglich.'), 'Aktuell, Zugang');

      // Rückfrage „Jetzt auschecken?“: Vorher ragte „Weiter nutzen“ bei 200 % 40 px und
      // „Auschecken“ 9 px in den rechten Innenabstand (mit den Rändern des Dialogs aus INT-14;
      // ohne sie 72 und 41 px über die Schaltfläche), bei 175 % „Weiter nutzen“ 4 px
      await cards.getByRole('button', { name: /auschecken$/ }).click();
      const confirm = page.getByRole('alertdialog', { name: 'Jetzt auschecken?' });
      await expect(confirm.getByRole('button', { name: 'Weiter nutzen' })).toBeFocused();
      for (const scale of [200, 175]) {
        await setTextScale(page, scale);
        const actions = confirm.getByRole('button');
        await expect(actions).toHaveCount(2);
        expect(await labelsInPadding(actions), `Jetzt auschecken?, ${scale} %`).toEqual([]);
        await expectWholeLabels(actions, `Jetzt auschecken?, ${scale} %`);
      }
      await page.keyboard.press('Escape');
      await expect(confirm).toBeHidden();
    } finally {
      for (const id of ids) {
        await page.request.delete(`/api/v1/bookings/${id}`, { headers: authHeaders(token) });
      }
    }
  });

  test('Alle Buchungen mit zwei Seiten bei 150 und 200 %: „Vorherige Seite“ und „Nächste Seite“ ganz zu sehen', async ({
    page,
  }) => {
    // Vorher ragte „Vorherige Seite“ bei 200 % 18 px über den Rand, die Seite scrollte seitlich;
    // mit Raumfilter dazu „Filter zurücksetzen“ (31 px, Text 64 px breiter als die Schaltfläche).
    // Dafür 21 Buchungen des Admins (eine Seite hat 20) zu je 30 Minuten ab 07:00, an einem Werktag
    // mindestens acht Tage voraus: Die übrigen Tests buchen höchstens sechs Tage voraus, das Limit
    // von zwei gleichzeitigen Buchungen je Konto bleibt also frei. Am Ende storniert
    await pinClockToNextWeekday(page);
    await signIn(page, seedUsers.admin);
    const roomId = await roomIdFor(page.request, seedUsers.admin, pagedRoom.name);
    const token = await apiToken(page.request, seedUsers.admin);
    const first = weekdayAt(8, 7);
    const slot = 30 * 60_000;
    // Reste eines abgebrochenen Laufs gegen eine bleibende Datenbank zuerst stornieren
    for (const old of await myBookings(page.request, seedUsers.admin)) {
      if (
        old.roomId === roomId &&
        old.status === 'RESERVED' &&
        Date.parse(old.start) >= first.getTime()
      ) {
        await page.request.delete(`/api/v1/bookings/${old.id}`, { headers: authHeaders(token) });
      }
    }
    const ids: number[] = [];
    try {
      for (let index = 0; index < 21; index += 1) {
        const start = new Date(first.getTime() + index * slot);
        const response = await page.request.post('/api/v1/bookings', {
          headers: authHeaders(token),
          data: {
            roomId,
            start: start.toISOString(),
            end: new Date(start.getTime() + slot).toISOString(),
          },
        });
        expect(response.status(), `Buchung ${index + 1} von 21 über die API`).toBe(201);
        ids.push(((await response.json()) as { id: number }).id);
      }

      for (const scale of [150, 200]) {
        await setTextScale(page, scale);
        await page.goto(`/verwaltung/buchungen?raum=${roomId}`);
        const pager = page.getByRole('navigation', { name: 'Seiten' });
        // Mindestens zwei Seiten: Gegen eine bleibende Datenbank (Compose, oder der Ersatz ohne
        // Neustart) zeigt die Liste auch die stornierten Buchungen früherer Läufe, je Lauf 21 mehr
        await expect(pager).toContainText(/Seite 1 von ([2-9]|\d{2,})(?!\d)/);
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        await expectNoSidewaysScroll(page, `Alle Buchungen, Seite 1, ${scale} %`);
        await expectWholeLabels(
          pager.getByRole('button'),
          `Alle Buchungen, Blättern auf Seite 1 bei ${scale} %`,
        );
        await expectWholeLabels(
          page.getByRole('button', { name: 'Filter zurücksetzen' }),
          `Alle Buchungen, „Filter zurücksetzen“ bei ${scale} %`,
        );

        await pager.getByRole('button', { name: 'Nächste Seite' }).click();
        await expect(pager).toContainText(/Seite 2 von \d+/);
        await expectNoSidewaysScroll(page, `Alle Buchungen, Seite 2, ${scale} %`);
        await expectWholeLabels(
          pager.getByRole('button'),
          `Alle Buchungen, Blättern auf Seite 2 bei ${scale} %`,
        );
      }
    } finally {
      for (const id of ids) {
        await page.request.delete(`/api/v1/bookings/${id}`, { headers: authHeaders(token) });
      }
    }
  });

  test('404 und „Kein Zugriff“ bei 150 und 200 %: „Zu den Räumen“ ganz zu sehen', async ({
    page,
  }) => {
    // Vorher ragte „Zu den Räumen“ bei 200 % 23 px über den Rand. Als Studentin, die bekommt in der
    // Verwaltung „Kein Zugriff“. Nicht geprüft: der Titel im Header („Nicht gefunden“ bricht hier ab
    // 150 % mitten im Wort um); den Header baut INT-14 um (im Probe-Merge kein Umbruch im Wort)
    await signIn(page, seedUsers.student);
    for (const scale of [150, 200]) {
      await setTextScale(page, scale);
      for (const [path, where] of [
        ['/gibt-es-nicht', '404'],
        ['/verwaltung', 'Kein Zugriff'],
      ] as const) {
        await page.goto(path);
        const main = page.getByRole('main');
        const toRooms = main.getByRole('link', { name: 'Zu den Räumen' });
        await expect(toRooms).toBeVisible();
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        await expectNoSidewaysScroll(page, `${where}, ${scale} %`);
        await expectWholeLabels(toRooms, `${where}, „Zu den Räumen“ bei ${scale} %`);
        expect(await wordsBrokenMidWord(main), `${where}, Inhalt bei ${scale} %`).toEqual([]);
      }
    }
  });

  test('Räume mit Filter bei 150 und 200 %: „Filter zurücksetzen“ und das Filter-Sheet ganz zu sehen', async ({
    page,
  }) => {
    // Vorher bei 200 %: Ohne Treffer ragte „Filter zurücksetzen“ 72 px über den Rand; im Filter-Sheet
    // waren „6 Räume anzeigen“ (30 px) und „Filter zurücksetzen“ (3 px) breiter als ihr Rahmen, und
    // das Datumsfeld ragte 16 px über das Sheet (ein fieldset ist mindestens so breit wie sein Inhalt).
    // Ohne feste Uhr: Nichts hier hängt am Wochentag (Datumsfeld leer, keine Öffnungszeit), und mit
    // `page.clock` laufen die Animationen des Sheets auf der Ersatzuhr von Playwright und ziehen
    // sich (Schließen 1,4 bis 2,9 statt 0,9 s; in einem vollen Lauf nach 10 s noch offen, rot)
    await signIn(page, seedUsers.user);
    for (const scale of [150, 200]) {
      await setTextScale(page, scale);

      await page.goto('/?plaetze=500');
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name: 'Keine Räume gefunden' })).toBeVisible();
      expect(await rootFontSize(page)).toBe((16 * scale) / 100);
      await expectNoSidewaysScroll(page, `Räume ohne Treffer, ${scale} %`);
      await expectWholeLabels(
        main.getByRole('button', { name: 'Filter zurücksetzen' }),
        `Räume ohne Treffer, „Filter zurücksetzen“ bei ${scale} %`,
      );

      await page.goto('/?plaetze=10');
      await expect(page.getByRole('article').first()).toBeVisible();
      await page.getByRole('button', { name: /^Filter/ }).click();
      const sheet = page.getByRole('dialog', { name: 'Filter' });
      await expect(sheet.getByRole('button', { name: 'Filter zurücksetzen' })).toBeVisible();
      await expectWholeLabels(
        sheet.getByRole('button'),
        `Filter-Sheet, Schaltflächen bei ${scale} %`,
      );
      expect(
        await overflowInDialog(sheet),
        `Filter-Sheet, breiter als das Sheet bei ${scale} %`,
      ).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
    }
  });

  /**
   * Zeilen der Öffnungszeiten, in denen der Name des Tags unter dem Haken daneben liegt: Text des
   * Tags (erstes Element der Zeile) gegen den Rahmen der Beschriftung des Hakens in derselben Zeile.
   */
  async function daysUnderCheckbox(hours: Locator): Promise<string[]> {
    return hours.getByRole('listitem').evaluateAll((rows) =>
      rows.flatMap((row) => {
        const day = row.firstElementChild;
        const label = row.querySelector('label');
        if (!day || !label) return [];
        const range = document.createRange();
        range.selectNodeContents(day);
        const box = label.getBoundingClientRect();
        const over = Math.max(
          0,
          ...[...range.getClientRects()]
            .filter(
              (rect) => rect.width > 0 && rect.bottom > box.top + 1 && rect.top < box.bottom - 1,
            )
            .map((rect) => rect.right - box.left),
        );
        return over > 0.5 ? [`„${day.textContent}“ ${Math.round(over)} px unter dem Haken`] : [];
      }),
    );
  }

  test('„Gebäude bearbeiten“ und „Raum bearbeiten“ bei 125 und 200 %: „… deaktivieren“ und die Öffnungszeiten ganz zu sehen', async ({
    page,
  }) => {
    // Vorher bei 320 px und 200 %: „Gebäude deaktivieren“ ragte 105 px über das Sheet, „Raum
    // deaktivieren“ 58 px (ohne `wrap`), und in den Öffnungszeiten lag der Tag unter dem Haken
    // („Donnerstag“ 149 px); beim Raum mit eigenen Zeiten („Wie das Gebäude“) schon bei 125 %
    // („Donnerstag“ 42 px). Ohne feste Uhr wie „Räume mit Filter“: In der Verwaltung hängt nichts
    // am Wochentag. Die Daten bleiben unverändert (der Raum wird nicht gespeichert)
    await signIn(page, seedUsers.admin);
    for (const scale of [125, 200]) {
      await setTextScale(page, scale);
      await page.goto('/verwaltung');
      const toggle = page.getByRole('heading', { level: 2, name: /^MCI I\b/ }).getByRole('button');
      await expect(toggle).toBeVisible();
      expect(await rootFontSize(page)).toBe((16 * scale) / 100);

      await page.getByRole('button', { name: 'MCI I bearbeiten', exact: true }).click();
      const building = page.getByRole('dialog', { name: 'Gebäude bearbeiten' });
      const deactivateBuilding = building.getByRole('button', { name: 'Gebäude deaktivieren' });
      await expect(deactivateBuilding).toBeVisible();
      await waitUntilStill(building);
      await expectWholeLabels(deactivateBuilding, `„Gebäude deaktivieren“ bei ${scale} %`);
      const buildingHours = building.getByRole('group', { name: 'Öffnungszeiten' });
      expect(
        await daysUnderCheckbox(buildingHours),
        `Gebäude bearbeiten, Öffnungszeiten bei ${scale} %`,
      ).toEqual([]);
      expect(
        await overflowInDialog(building),
        `Gebäude bearbeiten, breiter als das Sheet bei ${scale} %`,
      ).toEqual([]);
      // Ohne Änderung schließt das Sheet ohne Rückfrage
      await page.keyboard.press('Escape');
      await expect(building).toBeHidden();

      if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
      await page.getByRole('button', { name: /^I-0\.12 Besprechung, .*bearbeiten$/ }).click();
      const room = page.getByRole('dialog', { name: 'Raum bearbeiten' });
      await room.getByLabel('Öffnungszeiten', { exact: true }).selectOption('own');
      const roomHours = room.getByRole('group', { name: 'Eigene Öffnungszeiten' });
      await expect(roomHours.getByRole('listitem')).toHaveCount(7);
      await waitUntilStill(room);
      await expectWholeLabels(
        room.getByRole('button', { name: 'Raum deaktivieren' }),
        `„Raum deaktivieren“ bei ${scale} %`,
      );
      expect(
        await daysUnderCheckbox(roomHours),
        `Raum bearbeiten, eigene Öffnungszeiten bei ${scale} %`,
      ).toEqual([]);
      expect(
        await overflowInDialog(room),
        `Raum bearbeiten, breiter als das Sheet bei ${scale} %`,
      ).toEqual([]);
      // Nicht schließen: Escape fragt jetzt, ob die Änderung verworfen wird; `goto` verwirft sie
    }
  });

  // WCAG 2.4.7 und 2.4.11. Die Fokusfalle von Radix setzt den Fokus beim Umlauf ohne zu scrollen
  // (`preventScroll`). Mit INT-29 scrollt bei großer Schrift das ganze Sheet (`low:`, höchstens
  // 30 rem Höhe); im Merge lag dann bei 320 × 640 px und 150 % nach Umschalt+Tab von „Schließen“
  // „Buchen“ 1 381 px unter dem Bild und nach Tab vom letzten Element „Schließen“ 1 386 px darüber
  // (200 %: 2 545 und 2 573 px; bei 320 × 900 px und 200 % 2 311 und 2 313 px). 200 % bei 900 px
  // Höhe: Bei 640 px sind auf diesem Stand ohne INT-29 Kopf und Fußzeile höher als das Sheet;
  // 900 px liegen bei 200 % ebenfalls unter `low:` (960 px). Je Größe ein eigener Test und am Ende
  // kein Escape: Mit beiden Größen nacheinander in derselben Seite blieb das Sheet nach Escape oft
  // offen (`data-state="closed"`, 12 von 60 Läufen mit 12 Workern), wie bei „Räume mit Filter“
  // unter der Uhr von Playwright (`page.clock`), die auch Timer und Frames der Seite übernimmt.
  // Getrennt 120 von 120 Läufen grün; mit dem Warten auf die Belegung (unten) im Merge ebenso
  for (const [scale, height] of [
    [150, 640],
    [200, 900],
  ] as const) {
    test(`„Raum buchen“ bei ${scale} % (320 × ${height} px): Tab läuft im Kreis, der Fokus bleibt im Bild`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height });
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.user);
      const roomId = await roomIdFor(page.request, seedUsers.user, dialogRoom.name);
      await setTextScale(page, scale);
      await page.goto(`/raeume/${roomId}`);
      const bookNow = page.getByRole('button', { name: 'Jetzt buchen' });
      await expect(bookNow).toBeVisible();
      expect(await rootFontSize(page)).toBe((16 * scale) / 100);
      await bookNow.click();
      const sheet = page.getByRole('dialog', { name: 'Raum buchen' });
      const close = sheet.getByRole('button', { name: 'Schließen' });
      await expect(sheet.getByRole('button', { name: 'Buchen', exact: true })).toBeVisible();
      // Erst wenn die Belegung da ist: „Deine Auswahl … Frei“ ersetzt „Belegung wird geladen“ und
      // ist bei großer Schrift mehrere Zeilen höher. Kam sie nach dem Umlauf, schob sie im Merge
      // „Buchen“ wieder 100 bis 155 px unter das Bild (3 von 60 Läufen)
      await expect(sheet.getByText('Deine Auswahl')).toBeVisible();
      expect(await scrollsInside(sheet), `Raum buchen scrollt bei ${scale} %`).toBe(true);
      const stops = await tabAround(page, close, `Raum buchen, 320 × ${height} px, ${scale} %`);
      expect(stops, 'Tab-Stopps im Sheet').toBeGreaterThan(8);
    });
  }

  test('„Buchung stornieren?“ bei 200 %: Tab läuft im Kreis, der Fokus bleibt im Bild, Beschriftungen in ihren Schaltflächen', async ({
    page,
  }) => {
    // Der Dialog ist bei 320 × 640 px und 200 % höher als der Bildschirm und scrollt in sich. Vorher
    // lag nach Umschalt+Tab von „Behalten“ „Stornieren“ 96 px unter dem Bild (mit den Rändern des
    // Dialogs aus INT-14; ohne sie 436 px). Nicht geprüft: der Fokus gleich nach dem Öffnen, er
    // liegt auf „Behalten“ unter dem Bild (der Autofokus scrollt nicht, wie vorher; offen, TASKS.md)
    const roomId = await roomIdFor(page.request, seedUsers.admin, listRoom.name);
    const booking = await bookRoom(
      page.request,
      seedUsers.admin,
      roomId,
      weekdayAt(4, 9),
      weekdayAt(4, 10),
    );
    try {
      await pinClockToNextWeekday(page);
      await signIn(page, seedUsers.admin);
      await setTextScale(page, 200);
      await page.goto('/buchungen?ansicht=kommend');
      const row = page
        .getByRole('tabpanel')
        .getByRole('listitem')
        .filter({ hasText: listRoom.name })
        .filter({ hasText: '09:00 bis' });
      await expect(row).toContainText('Reserviert');
      expect(await rootFontSize(page)).toBe(32);
      await row.getByRole('button', { name: /stornieren$/ }).click();
      const confirm = page.getByRole('alertdialog', { name: 'Buchung stornieren?' });
      const keep = confirm.getByRole('button', { name: 'Behalten' });
      await expect(keep).toBeFocused();
      expect(await scrollsInside(confirm), 'Buchung stornieren? scrollt bei 200 %').toBe(true);
      await tabAround(page, keep, 'Buchung stornieren?, 200 %');
      const actions = confirm.getByRole('button');
      expect(await labelsInPadding(actions), 'Buchung stornieren?, 200 %').toEqual([]);
      await expectWholeLabels(actions, 'Buchung stornieren?, 200 %');
      await page.keyboard.press('Escape');
      await expect(confirm).toBeHidden();
    } finally {
      const token = await apiToken(page.request, seedUsers.admin);
      await page.request.delete(`/api/v1/bookings/${booking.id}`, {
        headers: authHeaders(token),
      });
    }
  });
});
