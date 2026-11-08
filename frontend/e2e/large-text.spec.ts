import { expect, test, type Locator, type Page } from '@playwright/test';
import { bookRoom, myBookings, roomIdFor } from './support/api';
import { apiToken, authHeaders, signIn } from './support/auth';
import { pinClockToNextWeekday, weekdayAt } from './support/clock';
import { seedRoom, seedUsers } from './support/seed';
import {
  contentWiderThanBox,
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
 * („Buchunge|n“). Als Admin: vier Einträge in der Tab-Leiste, die engste Lage.
 */

/** Raum für die Buchung in „Meine Buchungen“ (offen, Schlüsselbox; kein anderer Test bucht ihn). */
const listRoom = seedRoom('IV-0.01 Altbau Salon');
/** Raum für „Jetzt buchen“ bis zur Bestätigung (Schlüsselbox: Code groß, Abholhinweis). */
const dialogRoom = seedRoom('IV-1.02 Besprechung');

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

      await bookNow.click();
      await page
        .getByRole('dialog', { name: 'Raum buchen' })
        .getByRole('button', { name: 'Buchen', exact: true })
        .click();
      const done = page.getByRole('dialog', { name: 'Buchung bestätigt' });
      await expect(done.getByRole('button', { name: 'Fertig' })).toBeFocused();

      for (const scale of [200, 150]) {
        await setTextScale(page, scale);
        expect(await rootFontSize(page)).toBe((16 * scale) / 100);
        await expectNoSidewaysScroll(page, `Buchung bestätigt, ${scale} %`);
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
      const cards = page.getByRole('tabpanel').getByRole('listitem');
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
    } finally {
      for (const id of ids) {
        await page.request.delete(`/api/v1/bookings/${id}`, { headers: authHeaders(token) });
      }
    }
  });
});
