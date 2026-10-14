import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { apiFetch } from '@/api/client';
import { App } from '@/App';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import type { Role } from '@/auth/types';
import { areaFor, canSee, documentTitleFor, navItemsFor, pageTitleFor } from '@/navigation';
import { installFakeApi, json, users } from '@/test/fakeApi';

const FORBIDDEN = 'Dieser Bereich ist für Admins';

function tokenFor(role: Role) {
  return `token-${users[role].id}`;
}

function renderAt(path: string, token?: string) {
  if (token) tokenStore.set(token);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

async function signIn(user: UserEvent, email: string) {
  await user.type(await screen.findByLabelText(/^E-Mail/, { selector: 'input' }), email);
  await user.type(screen.getByLabelText(/^Passwort/, { selector: 'input' }), 'demo1234');
  await user.click(screen.getByRole('button', { name: 'Anmelden' }));
}

describe('App', () => {
  beforeEach(() => {
    tokenStore.clear();
    installFakeApi();
    // jsdom kennt scrollTo nicht
    vi.stubGlobal('scrollTo', vi.fn());
    document.title = 'MCI Raumbuchung';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('schickt Abgemeldete zur Login-Seite', () => {
    renderAt('/');

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
  });

  it('meldet an und führt zur ursprünglich gewünschten Seite', async () => {
    const user = userEvent.setup();
    renderAt('/buchungen');

    await user.type(screen.getByLabelText(/^E-Mail/, { selector: 'input' }), 'lena@demo.mci.local');
    await user.type(screen.getByLabelText(/^Passwort/, { selector: 'input' }), 'demo1234');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(await screen.findByRole('heading', { name: 'Meine Buchungen' })).toBeInTheDocument();
  });

  it('zeigt bei falschem Passwort einen Fehler am Feld', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText(/^E-Mail/, { selector: 'input' }), 'lena@demo.mci.local');
    await user.type(screen.getByLabelText(/^Passwort/, { selector: 'input' }), 'falsch');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    const password = screen.getByLabelText(/^Passwort/, { selector: 'input' });
    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail oder Passwort ist falsch');
    expect(password).toHaveAttribute('aria-invalid', 'true');
    expect(password).toHaveAccessibleDescription(/E-Mail oder Passwort ist falsch/);
    expect(password).toHaveFocus();
  });

  it('verlangt E-Mail und Passwort, bevor angefragt wird', async () => {
    const user = userEvent.setup();
    const fetchMock = installFakeApi();
    renderAt('/login');

    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(screen.getByLabelText(/^E-Mail/, { selector: 'input' })).toHaveAccessibleDescription(
      'Gib deine E-Mail-Adresse ein.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('meldet über den Header ab', async () => {
    const user = userEvent.setup();
    renderAt('/', 'token-2');

    await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  it('zeigt eine Fehlerseite für unbekannte Pfade', async () => {
    renderAt('/gibt-es-nicht', 'token-2');

    expect(
      await screen.findByRole('heading', { name: 'Seite nicht gefunden' }),
    ).toBeInTheDocument();
  });

  describe('Rollen und Bereiche', () => {
    // Header (Desktop) und Tab-Leiste (Handy) filtern beide nach Rolle
    const navs = ['Hauptnavigation', 'Bereiche'];

    it.each(navs)('zeigt Admins in „%s“ Verwaltung und Statistik', async (name) => {
      renderAt('/', tokenFor('ADMIN'));

      const nav = await screen.findByRole('navigation', { name });
      expect(within(nav).getAllByRole('link')).toHaveLength(4);
      expect(within(nav).getByRole('link', { name: 'Verwaltung' })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Statistik' })).toBeInTheDocument();
    });

    it.each<[Role, string]>([
      ['USER', 'Hauptnavigation'],
      ['USER', 'Bereiche'],
      ['STUDENT', 'Hauptnavigation'],
      ['STUDENT', 'Bereiche'],
    ])('zeigt %s in „%s“ weder Verwaltung noch Statistik', async (role, name) => {
      renderAt('/', tokenFor(role));

      const nav = await screen.findByRole('navigation', { name });
      expect(within(nav).getAllByRole('link')).toHaveLength(2);
      expect(within(nav).getByRole('link', { name: 'Räume' })).toBeInTheDocument();
      expect(within(nav).queryByRole('link', { name: 'Verwaltung' })).not.toBeInTheDocument();
      expect(within(nav).queryByRole('link', { name: 'Statistik' })).not.toBeInTheDocument();
    });

    it.each([
      ['/verwaltung', 'Verwaltung'],
      ['/statistik', 'Statistik'],
    ])('sperrt den direkten Aufruf von %s für Studierende', async (path, heading) => {
      renderAt(path, tokenFor('STUDENT'));

      expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: heading })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Zu den Räumen' })).toHaveAttribute('href', '/');
      // Die Sperrseite steht im normalen Layout, die Navigation bleibt nutzbar
      const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
      expect(within(nav).getByRole('link', { name: 'Räume' })).toBeInTheDocument();
    });

    it.each([
      ['/verwaltung', 'Verwaltung'],
      ['/statistik', 'Statistik'],
    ])('zeigt Admins die Seite hinter %s', async (path, heading) => {
      renderAt(path, tokenFor('ADMIN'));

      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument();
    });

    // Erwartete Hauptüberschrift je Rolle und Pfad; null = Sperrseite
    it.each<[Role, string, string | null]>([
      ['ADMIN', '/', 'Räume'],
      ['ADMIN', '/buchungen', 'Meine Buchungen'],
      ['ADMIN', '/verwaltung', 'Verwaltung'],
      ['ADMIN', '/statistik', 'Statistik'],
      ['ADMIN', '/Verwaltung', 'Verwaltung'],
      ['USER', '/', 'Räume'],
      ['USER', '/buchungen', 'Meine Buchungen'],
      ['USER', '/verwaltung', null],
      ['USER', '/verwaltung/raeume', null],
      ['USER', '/statistik', null],
      ['STUDENT', '/', 'Räume'],
      ['STUDENT', '/buchungen', 'Meine Buchungen'],
      ['STUDENT', '/verwaltung', null],
      ['STUDENT', '/verwaltung/raeume', null],
      ['STUDENT', '/statistik', null],
      ['STUDENT', '/Verwaltung', null],
      ['STUDENT', '/STATISTIK', null],
    ])('%s auf %s', async (role, path, heading) => {
      renderAt(path, tokenFor(role));

      if (heading) {
        expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
        expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument();
      } else {
        expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Kein Zugriff');
      }
    });

    it('markiert auf der Startseite nur „Räume“ als aktuelle Seite, nicht die Marke', async () => {
      renderAt('/', tokenFor('ADMIN'));

      const header = await screen.findByRole('banner');
      expect(within(header).getByRole('link', { name: 'MCI Raumbuchung' })).not.toHaveAttribute(
        'aria-current',
      );
      expect(within(header).getByRole('link', { current: 'page' })).toHaveTextContent('Räume');
      const tabBar = screen.getByRole('navigation', { name: 'Bereiche' });
      expect(within(tabBar).getByRole('link', { current: 'page' })).toHaveTextContent('Räume');
    });

    it('meldet bei einem 401 in laufender Sitzung ab, sagt warum und führt nach dem Anmelden zurück', async () => {
      const user = userEvent.setup();
      // Jeder Datenabruf wird abgelehnt, z. B. weil das Token abgelaufen ist
      installFakeApi({ other: () => json(401, {}) });
      renderAt('/buchungen', tokenFor('USER'));
      await screen.findByRole('heading', { name: 'Meine Buchungen' });

      await act(async () => {
        await apiFetch('/rooms').catch(() => undefined);
      });

      expect(await screen.findByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
      expect(
        screen.getByText('Deine Sitzung ist abgelaufen. Melde dich erneut an.'),
      ).toBeInTheDocument();
      expect(tokenStore.get()).toBeNull();

      await signIn(user, users.USER.email);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Meine Buchungen' }),
      ).toBeInTheDocument();
    });

    it('zeigt beim Start ohne Serverantwort einen Hinweis, behält die Anmeldung und lädt nach „Erneut versuchen“ die Seite', async () => {
      const user = userEvent.setup();
      let serverDown = true;
      installFakeApi({ me: () => (serverDown ? json(503, {}) : undefined) });
      renderAt('/buchungen', tokenFor('USER'));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Server nicht erreichbar' }),
      ).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe('Server nicht erreichbar – MCI Raumbuchung'));
      expect(tokenStore.get()).toBe(tokenFor('USER'));

      serverDown = false;
      await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Meine Buchungen' }),
      ).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe('Meine Buchungen – MCI Raumbuchung'));
      // „Erneut versuchen“ gibt es nicht mehr: der Fokus liegt auf dem Inhalt der Seite
      await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
    });

    it('führt nach Abmelden auf einer Admin-Seite und Anmelden als Studentin zu den Räumen', async () => {
      const user = userEvent.setup();
      renderAt('/verwaltung', tokenFor('ADMIN'));
      await screen.findByRole('heading', { level: 1, name: 'Verwaltung' });

      await user.click(screen.getByRole('button', { name: 'Abmelden' }));
      await signIn(user, users.STUDENT.email);

      expect(await screen.findByRole('heading', { level: 1, name: 'Räume' })).toBeInTheDocument();
      expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument();
    });

    it('führt eine Studentin, die sich von /Verwaltung aus anmeldet, zu den Räumen und nennt die Seite so', async () => {
      const user = userEvent.setup();
      renderAt('/Verwaltung');

      await signIn(user, users.STUDENT.email);

      expect(await screen.findByRole('heading', { level: 1, name: 'Räume' })).toBeInTheDocument();
      expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe('Räume – MCI Raumbuchung'));
    });
  });

  describe('Seitenwechsel', () => {
    // Dokumenttitel und Hauptüberschrift der Seite sagen dasselbe
    it.each<[string, Role, string]>([
      ['/', 'USER', 'Räume'],
      ['/buchungen', 'USER', 'Meine Buchungen'],
      ['/raeume/12', 'STUDENT', 'Raumdetails'],
      ['/verwaltung', 'ADMIN', 'Verwaltung'],
      ['/statistik', 'ADMIN', 'Statistik'],
      ['/gibt-es-nicht', 'USER', 'Seite nicht gefunden'],
      ['/verwaltung', 'STUDENT', 'Kein Zugriff'],
    ])('setzt auf %s als %s den Titel „%s“', async (path, role, title) => {
      renderAt(path, tokenFor(role));

      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe(`${title} – MCI Raumbuchung`));
    });

    it.each(['/login', '/buchungen'])(
      'setzt für Abgemeldete auf %s den Titel „Anmelden“',
      async (path) => {
        renderAt(path);

        expect(
          await screen.findByRole('heading', { level: 1, name: 'Anmelden' }),
        ).toBeInTheDocument();
        await waitFor(() => expect(document.title).toBe('Anmelden – MCI Raumbuchung'));
      },
    );

    it('lässt Fokus und Scrollposition beim ersten Laden unberührt', async () => {
      renderAt('/', tokenFor('USER'));

      expect(await screen.findByRole('main')).not.toHaveFocus();
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('setzt beim Wechsel den Titel, scrollt nach oben und legt den Fokus auf den Inhalt', async () => {
      const user = userEvent.setup();
      renderAt('/', tokenFor('USER'));
      const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });

      await user.click(within(nav).getByRole('link', { name: 'Meine Buchungen' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Meine Buchungen' }),
      ).toBeInTheDocument();
      expect(document.title).toBe('Meine Buchungen – MCI Raumbuchung');
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
      expect(screen.getByRole('main')).toHaveFocus();
    });

    it('legt den Fokus nach dem Abmelden auf den Inhalt der Login-Seite', async () => {
      const user = userEvent.setup();
      renderAt('/', tokenFor('USER'));

      await user.click(await screen.findByRole('button', { name: 'Abmelden' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Anmelden' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('main')).toHaveFocus();
      expect(document.title).toBe('Anmelden – MCI Raumbuchung');
    });

    it('legt den Fokus nach dem Anmelden auf den Inhalt der ersten Seite', async () => {
      const user = userEvent.setup();
      renderAt('/login');

      await signIn(user, users.USER.email);

      expect(await screen.findByRole('heading', { level: 1, name: 'Räume' })).toBeInTheDocument();
      expect(screen.getByRole('main')).toHaveFocus();
      expect(document.title).toBe('Räume – MCI Raumbuchung');
    });
  });
});

describe('navItemsFor', () => {
  const labelsFor = (role: Role | undefined) => navItemsFor(role).map((item) => item.label);

  it('gibt Admins alle Bereiche', () => {
    expect(labelsFor('ADMIN')).toEqual(['Räume', 'Meine Buchungen', 'Verwaltung', 'Statistik']);
  });

  it.each<Role>(['USER', 'STUDENT'])('gibt %s nur Räume und Meine Buchungen', (role) => {
    expect(labelsFor(role)).toEqual(['Räume', 'Meine Buchungen']);
  });

  it('gibt ohne Rolle nur die Bereiche für alle Angemeldeten', () => {
    expect(labelsFor(undefined)).toEqual(['Räume', 'Meine Buchungen']);
  });
});

describe('areaFor und canSee', () => {
  it.each([
    ['/', 'Räume'],
    ['/buchungen/', 'Meine Buchungen'],
    ['/verwaltung/raeume', 'Verwaltung'],
    ['/Verwaltung', 'Verwaltung'],
    ['/%76erwaltung', 'Verwaltung'],
    ['/STATISTIK', 'Statistik'],
  ])('ordnet %s dem Bereich „%s“ zu', (pathname, label) => {
    expect(areaFor(pathname)?.label).toBe(label);
  });

  it.each(['/statistik/x', '/buchungen/7', '/gibt-es-nicht', '/%E0%A4%A'])(
    'kennt hinter %s keinen Bereich',
    (pathname) => {
      expect(areaFor(pathname)).toBeUndefined();
    },
  );

  it('lässt Admin-Bereiche nur Admins sehen, alle anderen Bereiche jede Rolle', () => {
    const admin = areaFor('/verwaltung');
    const rooms = areaFor('/');
    expect(admin && canSee(admin, 'ADMIN')).toBe(true);
    expect(admin && canSee(admin, 'USER')).toBe(false);
    expect(admin && canSee(admin, 'STUDENT')).toBe(false);
    expect(admin && canSee(admin, undefined)).toBe(false);
    expect(rooms && canSee(rooms, 'STUDENT')).toBe(true);
    expect(rooms && canSee(rooms, undefined)).toBe(true);
  });
});

describe('pageTitleFor', () => {
  it.each([
    ['/', 'Räume'],
    ['/buchungen', 'Meine Buchungen'],
    ['/verwaltung', 'Verwaltung'],
    ['/verwaltung/gebaeude', 'Verwaltung'],
    ['/statistik', 'Statistik'],
    ['/login', 'Anmelden'],
    ['/raeume/12', 'Raumdetails'],
    ['/buchungen/7', 'Seite nicht gefunden'],
    ['/gibt-es-nicht', 'Seite nicht gefunden'],
  ])('nennt %s „%s“', (pathname, title) => {
    expect(pageTitleFor(pathname, 'ADMIN')).toBe(title);
  });

  it('nennt Bereiche, die die Rolle nicht sehen darf, „Kein Zugriff“', () => {
    expect(pageTitleFor('/statistik', 'STUDENT')).toBe('Kein Zugriff');
    expect(pageTitleFor('/verwaltung/gebaeude', 'USER')).toBe('Kein Zugriff');
  });

  it('erkennt Bereiche wie der Router auch in anderer Schreibweise', () => {
    expect(pageTitleFor('/Verwaltung', 'ADMIN')).toBe('Verwaltung');
    expect(pageTitleFor('/%76erwaltung/gebaeude', 'ADMIN')).toBe('Verwaltung');
    expect(pageTitleFor('/STATISTIK', 'STUDENT')).toBe('Kein Zugriff');
  });

  it('nennt Admin-Bereiche ohne Rolle beim Namen, solange die Anmeldung noch geprüft wird', () => {
    expect(pageTitleFor('/verwaltung')).toBe('Verwaltung');
  });

  it('nennt geschützte Seiten ohne Serverantwort „Server nicht erreichbar“, die Login-Seite nicht', () => {
    expect(pageTitleFor('/buchungen', undefined, true)).toBe('Server nicht erreichbar');
    expect(pageTitleFor('/gibt-es-nicht', undefined, true)).toBe('Server nicht erreichbar');
    expect(pageTitleFor('/login', undefined, true)).toBe('Anmelden');
  });

  it('hängt für den Dokumenttitel den Namen der App an', () => {
    expect(documentTitleFor('/buchungen')).toBe('Meine Buchungen – MCI Raumbuchung');
  });
});
