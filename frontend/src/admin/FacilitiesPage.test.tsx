import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import type { RoomRequest } from '@/api/admin';
import { TAGS_GONE } from '@/admin/facilityForms';
import { Toaster } from '@/components/ui/Toaster';
import { AdminPage } from '@/pages/AdminPage';
import { createFakeAdminApi, type FakeAdminApi } from '@/test/fakeAdminApi';
import { installFakeApi, json, type FakeApiOverrides } from '@/test/fakeApi';

type Handler = NonNullable<FakeApiOverrides['other']>;

/**
 * Seite „Gebäude & Räume“ hinter der Route der Verwaltung, mit Toaster und einem Admin-Backend im
 * Speicher. `before` darf einzelne Anfragen abfangen (Fehlerfälle); was es nicht beantwortet, geht
 * an den Speicher. `setup` ändert den Speicher, bevor die Seite lädt.
 */
function renderPage(before?: Handler, setup?: (admin: FakeAdminApi) => void) {
  const admin = createFakeAdminApi();
  setup?.(admin);
  const fetchMock = installFakeApi({
    other: async (request) => (await before?.(request)) ?? admin.handle(request),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/verwaltung']}>
        <Routes>
          <Route path="verwaltung/*" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { admin, fetchMock };
}

/** Körper der Anfragen einer Methode an einen Pfad, in der Reihenfolge des Sendens. */
function bodies<T>(
  fetchMock: ReturnType<typeof installFakeApi>,
  method: string,
  path: string,
): T[] {
  return fetchMock.mock.calls
    .filter(
      ([url, init]) =>
        (init?.method ?? 'GET') === method && new URL(String(url), 'http://x').pathname === path,
    )
    .map(([, init]) => (init?.body ? (JSON.parse(String(init.body)) as T) : (undefined as T)));
}

/** Schaltfläche eines Gebäudes im Baum (aufklappen). */
function buildingToggle(name: string) {
  return screen.findByRole('button', { name: new RegExp(`^${name},`) });
}

async function expand(user: ReturnType<typeof userEvent.setup>, name: string) {
  const toggle = await buildingToggle(name);
  if (toggle.getAttribute('aria-expanded') === 'false') await user.click(toggle);
  return toggle;
}

/** Zeile eines Raums (Schaltfläche, die das Formular öffnet). */
function roomButton(name: string) {
  return screen.getByRole('button', { name: new RegExp(`^${name.replace('.', '\\.')},`) });
}

async function openRoom(user: ReturnType<typeof userEvent.setup>, building: string, name: string) {
  await expand(user, building);
  await user.click(roomButton(name));
  return screen.findByRole('dialog', { name: 'Raum bearbeiten' });
}

/** Wartet, bis das Sheet und eine Rückfrage darin zu sind (die Ausblendung läuft über motion). */
async function sheetClosed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
}

/** Eine Antwort, die erst nach `release()` weitergeht: die Anfrage läuft so lange. */
function gate() {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { opened, release };
}

describe('FacilitiesPage', () => {
  afterEach(() => {
    // Sonner hält Toasts modulweit und spielt offene einem neuen Toaster wieder vor
    toast.dismiss();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Baum', () => {
    it('zeigt die Gebäude alphabetisch, zugeklappt, mit Adresse und Zahl der Räume', async () => {
      renderPage();

      const toggles = (await screen.findAllByRole('button', { expanded: false })).map((button) =>
        button.getAttribute('aria-label'),
      );
      expect(toggles).toEqual([
        'MCI I, Universitätsstraße 15, 6020 Innsbruck, 3 Räume',
        'MCI IV, Universitätsstraße 7, 6020 Innsbruck, 1 Raum',
        'MCI V, deaktiviert, 0 Räume',
      ]);
      // Jedes Gebäude ist eine Überschrift der Ebene 2 mit der Schaltfläche darin
      expect((await buildingToggle('MCI I')).closest('h2')).not.toBeNull();
      expect(screen.getByText('3 Gebäude, 4 Räume')).toBeInTheDocument();
      expect(screen.queryByText('Erdgeschoss')).not.toBeInTheDocument();
    });

    it('klappt ein Gebäude per Tastatur auf und zeigt Stockwerke von unten nach oben mit Räumen', async () => {
      const user = userEvent.setup();
      renderPage();
      const toggle = await buildingToggle('MCI I');

      toggle.focus();
      await user.keyboard('{Enter}');

      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      const content = document.getElementById(toggle.getAttribute('aria-controls')!)!;
      expect(
        within(content)
          .getAllByRole('heading', { level: 3 })
          .map((heading) => heading.textContent),
      ).toEqual([
        'Erdgeschoss · Ebene 0 · 1 Raum',
        '1. Obergeschoss · Ebene 1 · 1 Raum',
        '2. Obergeschoss · Ebene 2 · 1 Raum',
      ]);
      expect(roomButton('I-0.15 Projektraum')).toHaveAccessibleName(
        'I-0.15 Projektraum, deaktiviert, 10 Plätze, Digital, bearbeiten',
      );
      expect(within(roomButton('I-0.15 Projektraum')).getByText('Deaktiviert')).toBeVisible();

      await user.keyboard(' ');
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('I-0.15')).not.toBeInTheDocument();
    });

    it('trennt die Teile einer Zeile auch im Text, in der Reihenfolge des Namens (WCAG 2.5.3)', async () => {
      const user = userEvent.setup();
      renderPage(undefined, (admin) => {
        admin.buildings.find((building) => building.name === 'MCI V')!.address = 'Am Inn 1';
      });
      const toggle = await expand(user, 'MCI I');

      // Flex zeichnet die Leerzeichen nicht; ohne sie stünde im Text „MCI IUniversitätsstraße“,
      // und axe fände die sichtbare Beschriftung nicht im Namen
      expect(toggle.textContent).toMatch(/^MCI I Universitätsstraße 15, 6020 Innsbruck/);
      expect(roomButton('I-0.15 Projektraum').textContent).toBe(
        'I-0.15 Projektraum Deaktiviert 10 Plätze · Digital',
      );
      // „Deaktiviert“ steht sichtbar vor der Adresse, also auch im Namen
      const inactive = screen.getByRole('button', { name: /^MCI V,/ });
      expect(inactive.textContent).toMatch(/^MCI V Deaktiviert Am Inn 1/);
      expect(inactive).toHaveAccessibleName('MCI V, deaktiviert, Am Inn 1, 0 Räume');
    });

    it('nennt ein Stockwerk ohne Namen nach der Ebene und sagt, wenn es leer ist', async () => {
      const user = userEvent.setup();
      renderPage();
      await expand(user, 'MCI IV');

      // Eine Gruppe je Stockwerk, keine Landmarke (sonst eine Region je Stockwerk)
      const floor = screen.getByRole('group', { name: /^1\. Obergeschoss · Ebene 1/ });
      expect(screen.queryByRole('region', { name: /Obergeschoss|Erdgeschoss/ })).toBeNull();
      expect(within(floor).getByText('Noch keine Räume.')).toBeInTheDocument();
      expect(
        within(floor).getByRole('button', { name: 'Raum anlegen in MCI IV, 1. Obergeschoss' }),
      ).toBeInTheDocument();
    });

    it('zeigt ohne Gebäude einen leeren Zustand', async () => {
      renderPage(undefined, (admin) => {
        admin.buildings = [];
        admin.rooms = [];
      });

      expect(await screen.findByText('Noch keine Gebäude')).toBeInTheDocument();
    });

    it('zeigt einen Fehlerzustand mit „Erneut laden“, wenn die Liste nicht lädt', async () => {
      const user = userEvent.setup();
      let fail = true;
      renderPage(({ url }) =>
        fail && url.pathname.endsWith('/admin/buildings') ? json(500, {}) : undefined,
      );

      expect(
        await screen.findByText('Gebäude und Räume konnten nicht geladen werden'),
      ).toBeInTheDocument();
      fail = false;
      await user.click(screen.getByRole('button', { name: 'Erneut laden' }));

      expect(await buildingToggle('MCI I')).toBeInTheDocument();
    });
  });

  describe('Gebäude', () => {
    it('meldet einen leeren Namen am Feld und setzt den Fokus dorthin', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      await buildingToggle('MCI I');

      await user.click(screen.getByRole('button', { name: 'Gebäude anlegen' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude anlegen' });
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      const name = within(sheet).getByLabelText('Name');
      expect(name).toHaveAccessibleDescription(/Gib einen Namen ein\./);
      expect(name).toHaveAttribute('aria-invalid', 'true');
      expect(name).toHaveFocus();
      expect(bodies(fetchMock, 'POST', '/api/v1/admin/buildings')).toHaveLength(0);
    });

    it('legt ein Gebäude mit Öffnungszeiten an, meldet es und setzt den Fokus auf die neue Zeile', async () => {
      const user = userEvent.setup();
      const { admin, fetchMock } = renderPage();
      await buildingToggle('MCI I');

      await user.click(screen.getByRole('button', { name: 'Gebäude anlegen' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude anlegen' });
      await user.type(within(sheet).getByLabelText('Name'), 'MCI VI');
      await user.type(within(sheet).getByLabelText(/^Adresse/), 'Kapuzinergasse 9');
      // Samstag schließen, Sonntag öffnen
      await user.click(within(sheet).getByRole('checkbox', { name: 'Geschlossen am Samstag' }));
      await user.click(within(sheet).getByRole('checkbox', { name: 'Geschlossen am Sonntag' }));
      const sundayOpen = within(sheet).getByLabelText('Sonntag von');
      await user.clear(sundayOpen);
      await user.type(sundayOpen, '10:00');
      const sundayClose = within(sheet).getByLabelText('Sonntag bis');
      await user.clear(sundayClose);
      await user.type(sundayClose, '14:00');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Gebäude „MCI VI“ angelegt')).toBeInTheDocument();
      await sheetClosed();
      expect(bodies(fetchMock, 'POST', '/api/v1/admin/buildings')).toEqual([
        {
          name: 'MCI VI',
          address: 'Kapuzinergasse 9',
          active: true,
          openingHours: [
            ...['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'].map((weekday) => ({
              weekday,
              open: '07:00',
              close: '22:00',
            })),
            { weekday: 'SUNDAY', open: '10:00', close: '14:00' },
          ],
        },
      ]);
      expect(admin.buildings.some((building) => building.name === 'MCI VI')).toBe(true);
      await waitFor(() => expect(screen.getByRole('button', { name: /^MCI VI,/ })).toHaveFocus());
    });

    it('meldet Fehler der Öffnungszeiten am Tag, bevor etwas gesendet wird', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      await user.click(await screen.findByRole('button', { name: 'MCI I bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude bearbeiten' });

      const mondayClose = within(sheet).getByLabelText('Montag bis');
      await user.clear(mondayClose);
      await user.type(mondayClose, '06:00');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(mondayClose).toHaveAttribute('aria-invalid', 'true');
      expect(mondayClose).toHaveAccessibleDescription('Das Ende muss nach dem Beginn liegen.');
      expect(within(sheet).getByLabelText('Montag von')).toHaveFocus();
      // Am Feld still, vorgelesen mit dem Fokus; bei einem Fehler auch keine Zahl
      expect(within(sheet).queryByRole('alert')).not.toBeInTheDocument();
      expect(bodies(fetchMock, 'PUT', '/api/v1/admin/buildings/1')).toHaveLength(0);
    });

    it('legt eine Meldung des Servers zu allen Öffnungszeiten an die Gruppe, mit deutschem Wochentag', async () => {
      const user = userEvent.setup();
      renderPage(({ init }) =>
        init?.method === 'PUT'
          ? json(400, {
              status: 400,
              detail: 'Die Eingaben sind ungültig.',
              errors: { openingHours: 'Pro Wochentag ist nur ein Eintrag erlaubt (MONDAY).' },
            })
          : undefined,
      );
      await user.click(await screen.findByRole('button', { name: 'MCI I bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude bearbeiten' });

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      const hours = within(sheet).getByRole('group', { name: 'Öffnungszeiten' });
      await waitFor(() =>
        expect(hours).toHaveAccessibleDescription(
          /Pro Wochentag ist nur ein Eintrag erlaubt \(Montag\)\.$/,
        ),
      );
      expect(hours).toHaveFocus();
    });

    it('meldet einen vergebenen Namen (409) am Feld', async () => {
      const user = userEvent.setup();
      renderPage();
      await user.click(await screen.findByRole('button', { name: 'MCI IV bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude bearbeiten' });

      const name = within(sheet).getByLabelText('Name');
      await user.clear(name);
      await user.type(name, 'MCI I');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(
        await within(sheet).findByText(
          'Ein Gebäude „MCI I“ gibt es schon. Wähle einen anderen Namen.',
        ),
      ).toBeInTheDocument();
      expect(name).toHaveFocus();
    });

    it('speichert Änderungen und gibt den Fokus an „Bearbeiten“ zurück', async () => {
      const user = userEvent.setup();
      const { admin } = renderPage();
      await user.click(await screen.findByRole('button', { name: 'MCI IV bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude bearbeiten' });

      expect(within(sheet).getByRole('checkbox', { name: 'Geschlossen am Samstag' })).toBeChecked();
      expect(within(sheet).getByLabelText('Montag bis')).toHaveValue('20:00');
      const address = within(sheet).getByLabelText(/^Adresse/);
      await user.clear(address);
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Gebäude „MCI IV“ gespeichert')).toBeInTheDocument();
      expect(admin.buildings.find((building) => building.id === 4)?.address).toBeNull();
      await sheetClosed();
      expect(screen.getByRole('button', { name: 'MCI IV bearbeiten' })).toHaveFocus();
    });

    it('lehnt das Deaktivieren mit gebuchten Räumen ab und sagt warum', async () => {
      const user = userEvent.setup();
      const { admin } = renderPage(undefined, (state) => state.bookedRoomIds.add(11));
      await user.click(await screen.findByRole('button', { name: 'MCI I bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude bearbeiten' });

      await user.click(within(sheet).getByRole('button', { name: 'Gebäude deaktivieren' }));

      expect(await within(sheet).findByRole('alert')).toHaveTextContent(
        'Räume in diesem Gebäude haben laufende oder künftige Buchungen. Deaktivieren geht erst, wenn sie vorbei oder storniert sind.',
      );
      expect(admin.buildings.find((building) => building.id === 1)?.active).toBe(true);
    });

    it('aktiviert ein deaktiviertes Gebäude wieder', async () => {
      const user = userEvent.setup();
      const { admin, fetchMock } = renderPage();
      await user.click(await screen.findByRole('button', { name: 'MCI V bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Gebäude bearbeiten' });

      expect(within(sheet).getByText(/Dieses Gebäude ist deaktiviert/)).toBeInTheDocument();
      await user.click(within(sheet).getByRole('button', { name: 'Wieder aktivieren' }));

      expect(await screen.findByText('Gebäude „MCI V“ wieder aktiv')).toBeInTheDocument();
      expect(
        bodies<{ active: boolean }>(fetchMock, 'PUT', '/api/v1/admin/buildings/5')[0],
      ).toMatchObject({
        active: true,
        openingHours: [],
      });
      expect(admin.buildings.find((building) => building.id === 5)?.active).toBe(true);
    });
  });

  describe('Stockwerke', () => {
    it('legt ein Stockwerk an; eine vergebene Ebene steht am Feld', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      await expand(user, 'MCI IV');

      await user.click(screen.getByRole('button', { name: 'Stockwerk anlegen in MCI IV' }));
      const sheet = await screen.findByRole('dialog', { name: 'Stockwerk anlegen' });
      expect(sheet).toHaveAccessibleDescription('In MCI IV');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));
      expect(within(sheet).getByLabelText('Ebene')).toHaveAccessibleDescription(
        /Gib die Ebene ein, 0 ist das Erdgeschoss\./,
      );

      await user.type(within(sheet).getByLabelText('Ebene'), '1');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));
      expect(
        await within(sheet).findByText('Dieses Gebäude hat schon ein Stockwerk auf Ebene 1.'),
      ).toBeInTheDocument();

      const level = within(sheet).getByLabelText('Ebene');
      await user.clear(level);
      await user.type(level, '2');
      expect(within(sheet).getByText('Ohne Namen heißt es „2. Obergeschoss“.')).toBeInTheDocument();
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Stockwerk „2. Obergeschoss“ angelegt')).toBeInTheDocument();
      expect(bodies(fetchMock, 'POST', '/api/v1/admin/floors').at(-1)).toEqual({
        buildingId: 4,
        level: 2,
        name: null,
      });
      await sheetClosed();
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: '2. Obergeschoss in MCI IV bearbeiten' }),
        ).toHaveFocus(),
      );
    });

    it('löscht ein leeres Stockwerk nach Rückfrage und setzt den Fokus auf „Stockwerk anlegen“', async () => {
      const user = userEvent.setup();
      const { admin } = renderPage();
      await expand(user, 'MCI IV');

      await user.click(
        screen.getByRole('button', { name: '1. Obergeschoss in MCI IV bearbeiten' }),
      );
      const sheet = await screen.findByRole('dialog', { name: 'Stockwerk bearbeiten' });
      await user.click(within(sheet).getByRole('button', { name: 'Stockwerk löschen' }));
      const confirm = await screen.findByRole('alertdialog', {
        name: 'Stockwerk „1. Obergeschoss“ löschen?',
      });
      await user.click(within(confirm).getByRole('button', { name: 'Löschen' }));

      expect(await screen.findByText('Stockwerk „1. Obergeschoss“ gelöscht')).toBeInTheDocument();
      expect(admin.buildings.find((building) => building.id === 4)?.floors).toHaveLength(1);
      await sheetClosed();
      expect(
        screen.queryByRole('button', { name: '1. Obergeschoss in MCI IV bearbeiten' }),
      ).not.toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Stockwerk anlegen in MCI IV' })).toHaveFocus(),
      );
    });

    it('bietet bei einem Stockwerk mit Räumen kein Löschen an, sondern sagt, was zu tun ist', async () => {
      const user = userEvent.setup();
      renderPage();
      await expand(user, 'MCI I');

      await user.click(screen.getByRole('button', { name: 'Erdgeschoss in MCI I bearbeiten' }));
      const sheet = await screen.findByRole('dialog', { name: 'Stockwerk bearbeiten' });

      expect(within(sheet).queryByRole('button', { name: 'Stockwerk löschen' })).toBeNull();
      // Die zweite Statusmeldung im Sheet ist die (leere) Zahl der Fehler
      const notice = within(sheet)
        .getAllByRole('status')
        .find((status) => status.textContent !== '');
      expect(notice).toHaveTextContent(
        'Löschen geht nur ohne Räume, auch deaktivierte zählen. Hier liegt 1 Raum; verschiebe ihn zuerst auf ein anderes Stockwerk.',
      );
    });

    it('zeigt die Ablehnung des Servers (409), wenn inzwischen ein Raum dazugekommen ist', async () => {
      const user = userEvent.setup();
      renderPage(({ init }) =>
        init?.method === 'DELETE' ? json(409, { detail: 'Das Stockwerk hat Räume.' }) : undefined,
      );
      await expand(user, 'MCI IV');
      await user.click(
        screen.getByRole('button', { name: '1. Obergeschoss in MCI IV bearbeiten' }),
      );
      await user.click(await screen.findByRole('button', { name: 'Stockwerk löschen' }));
      const confirm = await screen.findByRole('alertdialog');
      await user.click(within(confirm).getByRole('button', { name: 'Löschen' }));

      expect(await within(confirm).findByRole('alert')).toHaveTextContent(
        'Auf diesem Stockwerk liegen noch Räume, auch deaktivierte zählen. Verschiebe sie zuerst auf ein anderes Stockwerk.',
      );
    });
  });

  describe('Räume', () => {
    it('zeigt Boxcode und Abholhinweis nur bei Schlüsselbox und entfernt sie beim Wechsel', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI IV', 'IV-0.01 Altbau Salon');

      expect(within(sheet).getByRole('radio', { name: 'Schlüsselbox' })).toBeChecked();
      expect(
        within(sheet).getByRole('radio', { name: 'Schlüsselbox' }),
      ).toHaveAccessibleDescription('Der Code der Box steht in der App bei der Buchung.');
      expect(within(sheet).getByLabelText(/^Boxcode/)).toHaveValue('4711');
      expect(within(sheet).getByLabelText(/^Abholhinweis/)).toHaveValue(
        'Schlüsselbox neben der Tür',
      );

      await user.click(within(sheet).getByRole('radio', { name: 'Offen' }));
      expect(within(sheet).queryByLabelText(/^Boxcode/)).not.toBeInTheDocument();
      expect(within(sheet).queryByLabelText(/^Abholhinweis/)).not.toBeInTheDocument();
      expect(
        within(sheet).getByText(/Boxcode und Abholhinweis gibt es nur bei der Schlüsselbox/),
      ).toBeInTheDocument();
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(
        await screen.findByText('Raum „IV-0.01 Altbau Salon“ gespeichert'),
      ).toBeInTheDocument();
      expect(bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/41')[0]).toMatchObject({
        accessType: 'OPEN',
        keyboxPin: null,
        keyPickupInfo: null,
        tagIds: [1],
      });
    });

    it('warnt auch bei gerade eingetippten Werten, dass sie ohne Schlüsselbox wegfallen', async () => {
      const user = userEvent.setup();
      renderPage();
      await expand(user, 'MCI I');
      await user.click(screen.getByRole('button', { name: 'Raum anlegen in MCI I, Erdgeschoss' }));
      const sheet = await screen.findByRole('dialog', { name: 'Raum anlegen' });

      await user.click(within(sheet).getByRole('radio', { name: 'Schlüsselbox' }));
      await user.type(within(sheet).getByLabelText(/^Boxcode/), '4711');
      await user.click(within(sheet).getByRole('radio', { name: 'Offen' }));
      expect(
        within(sheet).getByText(/Boxcode und Abholhinweis gibt es nur bei der Schlüsselbox/),
      ).toBeInTheDocument();

      // Zurück zur Schlüsselbox: die Eingabe ist noch da, der Hinweis weg
      await user.click(within(sheet).getByRole('radio', { name: 'Schlüsselbox' }));
      expect(within(sheet).getByLabelText(/^Boxcode/)).toHaveValue('4711');
      expect(
        within(sheet).queryByText(/Boxcode und Abholhinweis gibt es nur/),
      ).not.toBeInTheDocument();
    });

    it('nennt einen Abholhinweis an einem Raum ohne Schlüsselbox und schickt ihn nicht mit', async () => {
      const user = userEvent.setup();
      // Über die API möglich: das Backend nimmt einen Abholhinweis bei jeder Zugangsart an
      const { fetchMock } = renderPage(undefined, (admin) => {
        admin.rooms = admin.rooms.map((room) =>
          room.id === 11 ? { ...room, keyPickupInfo: 'Schlüssel beim Empfang' } : room,
        );
      });
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      expect(
        within(sheet).getByText(/Boxcode und Abholhinweis gibt es nur bei der Schlüsselbox/),
      ).toBeInTheDocument();
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      await screen.findByText('Raum „I-1.04 Meeting“ gespeichert');
      expect(bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/11')[0]).toMatchObject({
        accessType: 'DIGITAL',
        keyPickupInfo: null,
        keyboxPin: null,
      });
    });

    it('legt einen Raum an: Pflichtfelder, Boxcode mit 4 Ziffern, Tags; Fokus auf die neue Zeile', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      await expand(user, 'MCI I');

      await user.click(screen.getByRole('button', { name: 'Raum anlegen in MCI I, Erdgeschoss' }));
      const sheet = await screen.findByRole('dialog', { name: 'Raum anlegen' });
      expect(sheet).toHaveAccessibleDescription('MCI I · Erdgeschoss');
      expect(within(sheet).getByLabelText('Stockwerk')).toHaveValue('100');
      for (const option of ['Digital', 'Schlüsselbox', 'Offen']) {
        expect(within(sheet).getByRole('radio', { name: option })).not.toBeChecked();
      }
      expect(within(sheet).queryByLabelText(/^Boxcode/)).not.toBeInTheDocument();

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));
      expect(within(sheet).getByLabelText('Name')).toHaveFocus();
      expect(within(sheet).getByLabelText('Name')).toHaveAccessibleDescription(
        /Gib einen Namen ein\./,
      );
      expect(within(sheet).getByLabelText('Plätze')).toHaveAccessibleDescription(
        'Gib die Zahl der Plätze ein.',
      );
      expect(within(sheet).getByRole('group', { name: 'Zugangsart' })).toHaveAccessibleDescription(
        'Wähle eine Zugangsart.',
      );
      // Auch an jeder Option, weil der Fokus beim Durchgehen auf ihr landet, nicht auf der Gruppe
      expect(within(sheet).getByRole('radio', { name: 'Digital' })).toHaveAccessibleDescription(
        'PIN am Türsystem. Nur die buchende Person bekommt ihn. Wähle eine Zugangsart.',
      );
      // Drei Fehler: keiner als Warnung (sie unterbrächen sich), aber höflich die Zahl
      expect(within(sheet).queryByRole('alert')).not.toBeInTheDocument();
      expect(
        within(sheet)
          .getAllByRole('status')
          .map((status) => status.textContent),
      ).toContain('3 Fehler im Formular, der Fokus steht auf dem ersten.');

      await user.type(within(sheet).getByLabelText('Name'), 'I-0.20 Lernraum');
      await user.type(within(sheet).getByLabelText('Plätze'), '6');
      await user.click(within(sheet).getByRole('radio', { name: 'Schlüsselbox' }));
      await user.type(within(sheet).getByLabelText(/^Boxcode/), '47');
      await user.click(within(sheet).getByRole('checkbox', { name: 'Für Studierende buchbar' }));
      await user.click(await within(sheet).findByRole('checkbox', { name: 'Whiteboard' }));
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      const pin = within(sheet).getByLabelText(/^Boxcode/);
      expect(pin).toHaveFocus();
      expect(pin).toHaveAccessibleDescription(/Der Boxcode hat genau 4 Ziffern, z\. B\. 4711\./);
      await user.type(pin, '11');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Raum „I-0.20 Lernraum“ angelegt')).toBeInTheDocument();
      expect(bodies<RoomRequest>(fetchMock, 'POST', '/api/v1/admin/rooms')).toEqual([
        {
          floorId: 100,
          name: 'I-0.20 Lernraum',
          seats: 6,
          doors: 1,
          displayType: 'NONE',
          hasVentilation: false,
          hasShading: false,
          orientation: null,
          accessible: false,
          walkMinutes: 0,
          accessType: 'KEYBOX',
          studentBookable: true,
          keyPickupInfo: null,
          keyboxPin: '4711',
          active: true,
          openingHours: [],
          tagIds: [3],
        },
      ]);
      await sheetClosed();
      await waitFor(() => expect(roomButton('I-0.20 Lernraum')).toHaveFocus());
    });

    it('speichert Änderungen mit allen Tags und gibt den Fokus an die Zeile zurück', async () => {
      const user = userEvent.setup();
      const { admin, fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      expect(within(sheet).getByRole('checkbox', { name: 'Beamer' })).toBeChecked();
      expect(within(sheet).getByLabelText('Fensterseite')).toHaveValue('E');
      const seats = within(sheet).getByLabelText('Plätze');
      await user.clear(seats);
      await user.type(seats, '10');
      await user.selectOptions(within(sheet).getByLabelText('Anzeige'), 'INTERACTIVE_DISPLAY');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Raum „I-1.04 Meeting“ gespeichert')).toBeInTheDocument();
      expect(bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/11')[0]).toMatchObject({
        seats: 10,
        displayType: 'INTERACTIVE_DISPLAY',
        orientation: 'E',
        hasVentilation: true,
        tagIds: [1, 2, 4],
        active: true,
      });
      expect(admin.rooms.find((room) => room.id === 11)?.seats).toBe(10);
      await sheetClosed();
      expect(roomButton('I-1.04 Meeting')).toHaveFocus();
      expect(roomButton('I-1.04 Meeting')).toHaveAccessibleName(
        'I-1.04 Meeting, 10 Plätze, Digital, bearbeiten',
      );
    });

    it('legt Feldfehler des Servers (400) an ihr Feld', async () => {
      const user = userEvent.setup();
      renderPage(({ init }) =>
        init?.method === 'PUT'
          ? json(400, {
              status: 400,
              detail: 'Die Eingaben sind ungültig.',
              errors: {
                walkMinutes: 'Höchstens 120 Minuten.',
                'openingHours[0].close': 'Ende fehlt.',
              },
            })
          : undefined,
      );
      const sheet = await openRoom(user, 'MCI I', 'I-2.01 Konferenz');

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      const walk = within(sheet).getByLabelText('Gehzeit in Minuten');
      await waitFor(() => expect(walk).toHaveAccessibleDescription(/Höchstens 120 Minuten\./));
      expect(walk).toHaveFocus();
      expect(within(sheet).getByText('Ende fehlt.')).toBeInTheDocument();
    });

    it('zeigt Meldungen des Servers zu Feldern ohne Fehlerzeile im Hinweis, statt sie zu verschlucken', async () => {
      const user = userEvent.setup();
      renderPage(({ init }) =>
        init?.method === 'PUT'
          ? json(400, {
              status: 400,
              detail: 'Die Eingaben sind ungültig.',
              errors: {
                displayType: 'Unbekannte Anzeige.',
                keyboxPin: 'Ein Boxcode ist nur bei Zugangsart KEYBOX erlaubt.',
              },
            })
          : undefined,
      );
      // Digital: das Feld für den Boxcode ist gar nicht zu sehen
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await within(sheet).findByRole('alert')).toHaveTextContent(
        'Unbekannte Anzeige. Ein Boxcode ist nur bei Zugangsart KEYBOX erlaubt.',
      );
    });

    it('lädt die Tags neu, wenn einer inzwischen gelöscht wurde, und lässt ihn beim nächsten Speichern weg', async () => {
      const user = userEvent.setup();
      const { admin, fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');
      expect(await within(sheet).findByRole('checkbox', { name: 'Flipchart' })).toBeChecked();

      // Jemand anderes löscht „Flipchart“, während das Formular offen ist
      admin.tags = admin.tags.filter((tag) => tag.id !== 4);
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      const tags = within(sheet).getByRole('group', { name: 'Ausstattung' });
      await waitFor(() => expect(tags).toHaveAccessibleDescription(TAGS_GONE));
      expect(within(sheet).getByRole('checkbox', { name: 'Beamer' })).toHaveFocus();
      await waitFor(() =>
        expect(
          within(sheet).queryByRole('checkbox', { name: 'Flipchart' }),
        ).not.toBeInTheDocument(),
      );

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));
      expect(await screen.findByText('Raum „I-1.04 Meeting“ gespeichert')).toBeInTheDocument();
      expect(
        bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/11').map((body) => body.tagIds),
      ).toEqual([
        [1, 2, 4],
        [1, 2],
      ]);
    });

    it('meldet einen auf dem Stockwerk vergebenen Namen (409) am Feld', async () => {
      const user = userEvent.setup();
      renderPage();
      await expand(user, 'MCI I');
      await user.click(
        screen.getByRole('button', { name: 'Raum anlegen in MCI I, 1. Obergeschoss' }),
      );
      const sheet = await screen.findByRole('dialog', { name: 'Raum anlegen' });

      await user.type(within(sheet).getByLabelText('Name'), 'I-1.04 Meeting');
      await user.type(within(sheet).getByLabelText('Plätze'), '4');
      await user.click(within(sheet).getByRole('radio', { name: 'Digital' }));
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(
        await within(sheet).findByText(
          'Auf diesem Stockwerk gibt es schon einen Raum „I-1.04 Meeting“. Wähle einen anderen Namen.',
        ),
      ).toBeInTheDocument();
      expect(within(sheet).getByLabelText('Name')).toHaveFocus();
    });

    it('zeigt ein anderes 409 mit der Meldung des Servers, nicht als vergebenen Namen', async () => {
      const user = userEvent.setup();
      // Zwei Anfragen gleichzeitig: ApiExceptionHandler antwortet für DataIntegrityViolationException
      renderPage(({ init }) =>
        init?.method === 'PUT'
          ? json(409, { title: 'Konflikt', detail: 'Die Änderung widerspricht bestehenden Daten.' })
          : undefined,
      );
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await within(sheet).findByRole('alert')).toHaveTextContent(
        'Die Änderung widerspricht bestehenden Daten.',
      );
      expect(within(sheet).getByLabelText('Name')).not.toHaveAttribute('aria-invalid');
      expect(within(sheet).queryByText(/gibt es schon einen Raum/)).not.toBeInTheDocument();
    });

    it('übernimmt ohne eigene Zeiten die des Gebäudes und speichert eigene Zeiten je Tag', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      expect(within(sheet).getByLabelText('Öffnungszeiten')).toHaveValue('building');
      expect(within(sheet).getByLabelText('Öffnungszeiten')).toHaveAccessibleDescription(
        'MCI I: Mo bis Fr 07:00 bis 22:00, Sa 08:00 bis 18:00',
      );
      await user.selectOptions(within(sheet).getByLabelText('Öffnungszeiten'), 'own');
      const monday = within(sheet).getByRole('checkbox', { name: 'Wie das Gebäude am Montag' });
      expect(monday).toBeChecked();
      expect(within(sheet).getAllByText('Gebäude: 07:00 bis 22:00')).toHaveLength(5);
      expect(within(sheet).getByText('Gebäude: geschlossen')).toBeInTheDocument();

      await user.click(monday);
      // Vorschlag: die Zeit des Gebäudes an diesem Tag
      expect(within(sheet).getByLabelText('Montag von')).toHaveValue('07:00');
      const close = within(sheet).getByLabelText('Montag bis');
      await user.clear(close);
      await user.type(close, '12:00');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(await screen.findByText('Raum „I-1.04 Meeting“ gespeichert')).toBeInTheDocument();
      expect(
        bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/11')[0]?.openingHours,
      ).toEqual([{ weekday: 'MONDAY', open: '07:00', close: '12:00' }]);
    });

    it('zeigt vorhandene eigene Zeiten eines Raums an und entfernt sie mit „Wie das Gebäude“', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-2.01 Konferenz');

      expect(within(sheet).getByLabelText('Öffnungszeiten')).toHaveValue('own');
      expect(within(sheet).getByLabelText('Freitag von')).toHaveValue('08:00');
      expect(within(sheet).getByLabelText('Freitag bis')).toHaveValue('12:00');
      await user.selectOptions(within(sheet).getByLabelText('Öffnungszeiten'), 'building');
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      await screen.findByText('Raum „I-2.01 Konferenz“ gespeichert');
      expect(
        bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/12')[0]?.openingHours,
      ).toEqual([]);
    });

    it('schlägt nach einem Wechsel des Stockwerks die Zeiten des neuen Gebäudes vor, eigene bleiben', async () => {
      const user = userEvent.setup();
      renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-2.01 Konferenz');

      await user.selectOptions(within(sheet).getByLabelText('Stockwerk'), '400');

      // Freitag hat eine eigene Zeit; die übrigen Tage zeigen jetzt MCI IV (Mo bis Fr bis 20:00)
      expect(within(sheet).getByLabelText('Freitag bis')).toHaveValue('12:00');
      expect(within(sheet).getAllByText('Gebäude: 07:00 bis 20:00')).toHaveLength(4);
      expect(within(sheet).getAllByText('Gebäude: geschlossen')).toHaveLength(2);
      await user.click(within(sheet).getByRole('checkbox', { name: 'Wie das Gebäude am Montag' }));
      expect(within(sheet).getByLabelText('Montag bis')).toHaveValue('20:00');
    });

    it('deaktiviert einen Raum statt ihn zu löschen und zeigt ihn danach als deaktiviert', async () => {
      const user = userEvent.setup();
      const { admin, fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      const deactivate = within(sheet).getByRole('button', { name: 'Raum deaktivieren' });
      expect(deactivate).toHaveAccessibleDescription(
        /^Räume werden nie gelöscht, sondern deaktiviert/,
      );
      await user.click(deactivate);

      expect(await screen.findByText('Raum „I-1.04 Meeting“ deaktiviert')).toBeInTheDocument();
      expect(bodies(fetchMock, 'DELETE', '/api/v1/admin/rooms/11')).toHaveLength(1);
      expect(admin.rooms.find((room) => room.id === 11)).toMatchObject({ active: false });
      await sheetClosed();
      await waitFor(() =>
        expect(roomButton('I-1.04 Meeting')).toHaveAccessibleName(
          'I-1.04 Meeting, deaktiviert, 8 Plätze, Digital, bearbeiten',
        ),
      );
      expect(roomButton('I-1.04 Meeting')).toHaveFocus();
    });

    it('lehnt das Deaktivieren mit laufenden oder künftigen Buchungen ab (409) und sagt warum', async () => {
      const user = userEvent.setup();
      const { admin } = renderPage(undefined, (state) => state.bookedRoomIds.add(12));
      const sheet = await openRoom(user, 'MCI I', 'I-2.01 Konferenz');

      await user.click(within(sheet).getByRole('button', { name: 'Raum deaktivieren' }));

      expect(await within(sheet).findByRole('alert')).toHaveTextContent(
        'Der Raum hat laufende oder künftige Buchungen. Deaktivieren geht erst, wenn sie vorbei oder storniert sind.',
      );
      expect(screen.getByRole('dialog', { name: 'Raum bearbeiten' })).toBeInTheDocument();
      expect(admin.rooms.find((room) => room.id === 12)?.active).toBe(true);
    });

    it('aktiviert einen deaktivierten Raum mit den Eingaben wieder', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-0.15 Projektraum');

      expect(within(sheet).getByText(/Dieser Raum ist deaktiviert/)).toBeInTheDocument();
      expect(within(sheet).queryByRole('button', { name: 'Raum deaktivieren' })).toBeNull();
      await user.click(within(sheet).getByRole('checkbox', { name: 'Barrierefrei' }));
      await user.click(within(sheet).getByRole('button', { name: 'Wieder aktivieren' }));

      expect(await screen.findByText('Raum „I-0.15 Projektraum“ wieder aktiv')).toBeInTheDocument();
      expect(bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/13')[0]).toMatchObject({
        active: true,
        accessible: false,
      });
    });

    it('lässt einen deaktivierten Raum beim normalen Speichern deaktiviert', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-0.15 Projektraum');

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      await screen.findByText('Raum „I-0.15 Projektraum“ gespeichert');
      expect(bodies<RoomRequest>(fetchMock, 'PUT', '/api/v1/admin/rooms/13')[0]).toMatchObject({
        active: false,
      });
    });

    it('verschiebt einen Raum in ein anderes Gebäude, klappt es auf und setzt den Fokus dorthin', async () => {
      const user = userEvent.setup();
      renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.selectOptions(within(sheet).getByLabelText('Stockwerk'), '401');
      expect(within(sheet).getByLabelText('Öffnungszeiten')).toHaveAccessibleDescription(
        'MCI IV: Mo bis Fr 07:00 bis 20:00',
      );
      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      await sheetClosed();
      expect(await buildingToggle('MCI IV')).toHaveAttribute('aria-expanded', 'true');
      const floor = screen.getByRole('group', { name: /^1\. Obergeschoss · Ebene 1 · 1 Raum/ });
      await waitFor(() =>
        expect(within(floor).getByRole('button', { name: /^I-1\.04 Meeting,/ })).toHaveFocus(),
      );
    });

    it('gibt den Fokus nach „Abbrechen“ an die Zeile zurück und sendet nichts', async () => {
      const user = userEvent.setup();
      const { fetchMock } = renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.type(within(sheet).getByLabelText('Name'), ' neu');
      await user.click(within(sheet).getByRole('button', { name: 'Abbrechen' }));
      // Mit Änderungen erst die Rückfrage, dann verwerfen
      const confirm = await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' });
      await user.click(within(confirm).getByRole('button', { name: 'Verwerfen' }));

      await sheetClosed();
      expect(roomButton('I-1.04 Meeting')).toHaveFocus();
      expect(bodies(fetchMock, 'PUT', '/api/v1/admin/rooms/11')).toHaveLength(0);
    });

    it('schließt ohne Änderungen sofort, ohne Rückfrage', async () => {
      const user = userEvent.setup();
      renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.click(within(sheet).getByRole('button', { name: 'Abbrechen' }));

      await sheetClosed();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(roomButton('I-1.04 Meeting')).toHaveFocus();
    });

    it('fragt bei Escape mit Änderungen nach und lässt mit „Weiter bearbeiten“ alles stehen', async () => {
      const user = userEvent.setup();
      renderPage();
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');
      const name = within(sheet).getByLabelText('Name');

      await user.type(name, ' neu');
      await user.keyboard('{Escape}');

      const confirm = await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' });
      // Der sichere Weg hat den Fokus: Enter verliert nichts
      await waitFor(() =>
        expect(within(confirm).getByRole('button', { name: 'Weiter bearbeiten' })).toHaveFocus(),
      );
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(screen.getByRole('dialog', { name: 'Raum bearbeiten' })).toBeInTheDocument();
      expect(name).toHaveValue('I-1.04 Meeting neu');
      await waitFor(() => expect(name).toHaveFocus());
    });

    it('lässt sich während des Speicherns nicht schließen', async () => {
      const user = userEvent.setup();
      const save = gate();
      renderPage(async ({ init }) => {
        if (init?.method === 'PUT') await save.opened;
        return undefined;
      });
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));
      expect(within(sheet).getByRole('button', { name: 'Abbrechen' })).toBeDisabled();
      await user.keyboard('{Escape}');
      expect(screen.getByRole('dialog', { name: 'Raum bearbeiten' })).toBeInTheDocument();

      save.release();
      expect(await screen.findByText('Raum „I-1.04 Meeting“ gespeichert')).toBeInTheDocument();
    });

    it('schließt nach 404 beim Speichern und meldet, dass es den Raum nicht mehr gibt', async () => {
      const user = userEvent.setup();
      renderPage(({ init }) =>
        init?.method === 'PUT' ? json(404, { detail: 'Raum 11 existiert nicht.' }) : undefined,
      );
      const sheet = await openRoom(user, 'MCI I', 'I-1.04 Meeting');

      await user.click(within(sheet).getByRole('button', { name: 'Speichern' }));

      expect(
        await screen.findByText(
          'Diesen Raum gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.',
        ),
      ).toBeInTheDocument();
      await sheetClosed();
    });
  });
});
