import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { apiFetch } from '@/api/client';
import { App } from '@/App';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import type { Role } from '@/auth/types';
import { SOFT_HYPHEN, tabLabelWithBreaks } from '@/components/tabLabel';
import {
  areaFor,
  canSee,
  documentTitleFor,
  headerTitleFor,
  navItemsFor,
  pageTitleFor,
} from '@/navigation';
import { headerTitleWords } from '@/components/headerTitle';
import { installFakeApi, json, users } from '@/test/fakeApi';
import { viennaTime } from '@/lib/zone';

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

/** Abmelden wie ein Mensch: im Header zum Konto, dort „Abmelden“ (seit INT-14 nicht im Header). */
async function signOut(user: UserEvent) {
  const header = await screen.findByRole('banner');
  await user.click(within(header).getByRole('link', { name: /^Konto/ }));
  await screen.findByRole('heading', { level: 1, name: 'Konto' });
  await user.click(screen.getByRole('button', { name: 'Abmelden' }));
}

describe('App', () => {
  beforeEach(() => {
    tokenStore.clear();
    // Standort schon gewählt: sonst fragt nach dem Anmelden der Standort-Dialog (INT-29) und
    // verdeckt die Seite; den Dialog selbst prüfen die Tests unten unter „Standort“
    saveNetworkChoice('none');
    installFakeApi();
    // jsdom kennt scrollTo nicht
    vi.stubGlobal('scrollTo', vi.fn());
    document.title = 'MCI Raumbuchung';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearNetworkChoice();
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
    await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'));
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

  it('meldet über die Seite „Konto“ ab', async () => {
    const user = userEvent.setup();
    renderAt('/', 'token-2');

    await signOut(user);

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
      ['ADMIN', '/verwaltung/tags', 'Tags'],
      ['ADMIN', '/verwaltung/buchungen', 'Alle Buchungen'],
      ['USER', '/', 'Räume'],
      ['USER', '/buchungen', 'Meine Buchungen'],
      ['USER', '/verwaltung', null],
      ['USER', '/verwaltung/raeume', null],
      ['USER', '/verwaltung/tags', null],
      ['USER', '/verwaltung/buchungen', null],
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

    it('hebt auf den Raumdetails „Räume“ hervor, meldet es aber nicht als aktuelle Seite', async () => {
      renderAt('/raeume/12', tokenFor('USER'));

      const header = await screen.findByRole('banner');
      const tabBar = screen.getByRole('navigation', { name: 'Bereiche' });
      for (const nav of [within(header), within(tabBar)]) {
        const rooms = nav.getByRole('link', { name: 'Räume' });
        expect(rooms).toHaveClass('font-semibold');
        expect(rooms).not.toHaveAttribute('aria-current');
        expect(nav.getByRole('link', { name: /Buchungen/ })).toHaveClass('font-medium');
      }
    });

    it('meldet bei einem 401 in laufender Sitzung ab, sagt warum und führt nach dem Anmelden zurück', async () => {
      const user = userEvent.setup();
      // Ab hier wird jeder Datenabruf abgelehnt, z. B. weil das Token abgelaufen ist. Erst danach:
      // „Meine Buchungen“ lädt selbst Daten (INT-28) und wäre sonst schon beim Öffnen abgemeldet
      let expired = false;
      installFakeApi({ other: () => (expired ? json(401, {}) : undefined) });
      renderAt('/buchungen', tokenFor('USER'));
      await screen.findByRole('heading', { name: 'Meine Buchungen' });

      expired = true;
      await act(async () => {
        await apiFetch('/rooms').catch(() => undefined);
      });

      expect(await screen.findByRole('heading', { name: 'Anmelden' })).toBeInTheDocument();
      expect(
        screen.getByText('Deine Sitzung ist abgelaufen. Melde dich erneut an.'),
      ).toBeInTheDocument();
      expect(tokenStore.get()).toBeNull();

      expired = false;
      await signIn(user, users.USER.email);

      // Mit der Sitzung ist auch der Standort vergessen (INT-29): der Dialog fragt neu
      expect(await screen.findByRole('dialog', { name: 'Standort' })).toBeInTheDocument();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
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

    // Seit INT-14 steht „Abmelden“ nur auf „Konto“: Ein gemerktes Ziel wäre also „Konto“, das auch
    // Studierende öffnen dürfen. Deshalb prüft der Test zuerst, dass sie nicht dort landen
    it('führt nach Abmelden über „Konto“ (vorher auf einer Admin-Seite) und Anmelden als Studentin zu den Räumen, nicht auf „Konto“', async () => {
      const user = userEvent.setup();
      renderAt('/verwaltung', tokenFor('ADMIN'));
      await screen.findByRole('heading', { level: 1, name: 'Verwaltung' });

      await signOut(user);
      await signIn(user, users.STUDENT.email);

      // Abmelden vergisst den Standort: Die nächste Person wird gefragt (INT-29)
      await screen.findByRole('dialog', { name: 'Standort' });
      await user.keyboard('{Escape}');
      const heading = await screen.findByRole('heading', { level: 1 });
      expect(heading).not.toHaveAccessibleName('Konto');
      expect(heading).toHaveAccessibleName('Räume');
      // Auch kein älteres Ziel aus der Verwaltung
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

  describe('Header', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    // INT-14: Name und Rolle (am Handy und Tablet das Zeichen der Person) führen zum eigenen Konto
    it.each<Role>(['STUDENT', 'ADMIN'])(
      'führt als %s über Name und Rolle im Header zum eigenen Konto',
      async (role) => {
        const user = userEvent.setup();
        renderAt('/', tokenFor(role));
        const header = await screen.findByRole('banner');

        const link = within(header).getByRole('link', { name: /^Konto/ });
        expect(link).toHaveAttribute('href', '/konto');
        expect(link).toHaveAttribute('title', users[role].name);
        expect(link).toHaveTextContent(users[role].name);
        await user.click(link);

        expect(await screen.findByRole('heading', { level: 1, name: 'Konto' })).toBeInTheDocument();
        expect(link).toHaveAttribute('aria-current', 'page');
        await waitFor(() => expect(document.title).toBe('Konto – MCI Raumbuchung'));
      },
    );

    // INT-14 mit INT-29 und INT-34: rechts im Header Standort, Glocke, Konto, in dieser Reihenfolge;
    // „Abmelden“ steht auf der Seite „Konto“ (sonst passte der Header am Handy und bei 768 px nicht)
    it.each<Role>(['ADMIN', 'USER'])(
      'hat als %s im Header Standort, Glocke und Konto, aber kein „Abmelden“',
      async (role) => {
        renderAt('/', tokenFor(role));
        const header = await screen.findByRole('banner');
        const account = await within(header).findByRole('link', { name: /^Konto/ });

        const buttons = within(header).getAllByRole('button');
        expect(
          buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent),
        ).toEqual(['Standort (Simulation): Nicht im MCI-Netz, ändern', 'Benachrichtigungen']);
        expect(within(header).queryByRole('button', { name: /Abmelden/ })).toBeNull();
        expect(within(header).queryByText('Abmelden')).toBeNull();
        // Reihenfolge im Dokument = Reihenfolge der Tastatur: Standort, Glocke, Konto
        const [location, bell] = buttons;
        expect(location!.compareDocumentPosition(bell!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(bell!.compareDocumentPosition(account)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      },
    );

    it('meldet über „Abmelden“ auf der Seite „Konto“ ab: Token und Standort sind weg', async () => {
      const user = userEvent.setup();
      saveNetworkChoice(1);
      renderAt('/', tokenFor('ADMIN'));
      const header = await screen.findByRole('banner');
      await user.click(within(header).getByRole('link', { name: /^Konto/ }));
      await screen.findByRole('heading', { level: 1, name: 'Konto' });

      // In der Randspalte des Titels, mit Icon (nur fürs Auge) und Text
      const button = screen.getByRole('button', { name: 'Abmelden' });
      expect(within(screen.getByRole('main')).getByRole('button', { name: 'Abmelden' })).toBe(
        button,
      );
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

      await user.click(button);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Anmelden' }),
      ).toBeInTheDocument();
      expect(tokenStore.get()).toBeNull();
      expect(sessionStorage.getItem('mrb.network')).toBeNull();
      expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    });

    // Bei großer Schrift hat der Header am Handy zwei Zeilen und ist höher als die Tokens:
    // scroll-padding-top und die Toasts richten sich nach seiner gemessenen Höhe (index.css)
    it('schreibt die gemessene Höhe des Headers nach --header-block und nimmt sie beim Abmelden weg', async () => {
      const user = userEvent.setup();
      const measure = Element.prototype.getBoundingClientRect;
      const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        return this.tagName === 'HEADER' ? ({ height: 183.6 } as DOMRect) : measure.call(this);
      });
      try {
        renderAt('/', tokenFor('USER'));
        await screen.findByRole('banner');
        expect(document.documentElement.style.getPropertyValue('--header-block')).toBe('184px');

        await signOut(user);
        await screen.findByRole('heading', { level: 1, name: 'Anmelden' });
        // Ohne Header (Anmeldung) gilt wieder der gerechnete Wert aus index.css
        expect(document.documentElement.style.getPropertyValue('--header-block')).toBe('');
      } finally {
        spy.mockRestore();
      }
    });

    // Am Handy steht der Titel im Header, in Kurzform, wo es eine gibt. Ohne CSS ist er im Test
    // immer da; geprüft wird, dass er nur fürs Auge ist und die Hauptüberschrift die einzige bleibt
    it.each<[string, Role, string, string]>([
      ['/', 'USER', 'Räume', 'Räume'],
      ['/buchungen', 'USER', 'Buchungen', 'Meine Buchungen'],
      ['/verwaltung', 'ADMIN', 'Verwaltung', 'Verwaltung'],
      ['/verwaltung', 'STUDENT', 'Kein Zugriff', 'Kein Zugriff'],
      ['/gibt-es-nicht', 'USER', 'Nicht gefunden', 'Seite nicht gefunden'],
    ])(
      'zeigt auf %s als %s den Titel „%s“ im Header, für Screenreader bleibt „%s“ die Überschrift',
      async (path, role, shown, heading) => {
        renderAt(path, tokenFor(role));
        const header = await screen.findByRole('banner');

        // Jedes Wort in einem eigenen Kasten, längere mit weichen Trennstrichen (headerTitle.ts)
        const shownTitle = within(header).getByText(
          (_, element) =>
            element?.tagName === 'P' &&
            element.textContent?.replaceAll(String.fromCharCode(0xad), '') === shown,
        );
        expect(shownTitle).toHaveAttribute('aria-hidden', 'true');
        const words = [...shownTitle.querySelectorAll('span')];
        expect(words.map((word) => word.textContent)).toEqual(headerTitleWords(shown));
        for (const word of words) expect(word).toHaveClass('inline-block', 'max-w-full');
        // Der einzige sichtbare Titel am Handy wird nie abgeschnitten: fehlt der Platz, bricht er um
        expect(shownTitle).not.toHaveClass('truncate');
        expect(shownTitle).toHaveClass('wrap-anywhere');
        expect(within(header).queryByRole('heading')).not.toBeInTheDocument();
        const headings = screen.getAllByRole('heading', { level: 1 });
        expect(headings).toHaveLength(1);
        expect(headings[0]).toHaveAccessibleName(heading);
      },
    );

    it('zeigt die Uhrzeit minutengenau, stellt sie zum Minutenwechsel und beim Zurückkommen neu', async () => {
      // Nur Datum und Timeouts sind gefälscht, und die Zeit läuft mit: so wartet findBy weiter
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
      vi.setSystemTime(viennaTime(2026, 10, 13, 10, 42, 30));
      renderAt('/', tokenFor('USER'));
      const header = await screen.findByRole('banner');
      // Die Uhr stellt ihren Timer in einem Effekt. Erst wenn er steht, kann die Zeit vorrücken;
      // ohne dieses Warten hinge der Test davon ab, welcher Test vor ihm lief
      await waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0));

      const clock = within(header).getByText('10:42');
      // Für Screenreader ausgeblendet: die Uhr des Geräts sagt dasselbe
      expect(clock).toHaveAttribute('aria-hidden', 'true');
      // Am Handy ab 360 px da (darunter braucht der Titel neben Glocke und Konto den Platz,
      // INT-14), ab md übernimmt der Titelblock der Seite. Die Schwelle ist in rem und misst den
      // Header, damit vergrößerte Schrift mitzählt (ohne CSS ein Rauchtest; die Breiten prüft
      // `e2e/header.spec.ts`)
      expect(clock).toHaveClass('hidden', 'max-md:@min-[22.5rem]/header:block');

      act(() => {
        vi.advanceTimersByTime(30_000);
      });
      expect(clock).toHaveTextContent('10:43');

      // Nach dem Standby stimmt die Uhr sofort wieder, nicht erst zur nächsten vollen Minute
      vi.setSystemTime(viennaTime(2026, 10, 13, 11, 5, 20));
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(clock).toHaveTextContent('11:05');
    });

    it('zeigt auf „Räume“ Datum und Uhrzeit im Titelblock und stellt beide über Mitternacht weiter', async () => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
      vi.setSystemTime(viennaTime(2026, 10, 13, 23, 59, 30));
      renderAt('/', tokenFor('USER'));
      const main = await screen.findByRole('main');
      await waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0));

      // Die Uhr im Titelblock gibt es ab md; am Handy steht sie im Header. Nur fürs Auge
      const clock = within(main).getByText('23:59');
      expect(clock).toHaveAttribute('aria-hidden', 'true');
      expect(clock).toHaveClass('schild', 'hidden', 'md:block');
      expect(within(main).getByText('Dienstag, 13. Oktober')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(30_000);
      });

      expect(clock).toHaveTextContent('00:00');
      expect(within(main).getByText('Mittwoch, 14. Oktober')).toBeInTheDocument();
      expect(within(main).queryByText('Dienstag, 13. Oktober')).not.toBeInTheDocument();
    });

    it('kürzt einen langen Namen, statt ihn über die Navigation laufen zu lassen', async () => {
      const name = 'Dr. Maximilian Oberhofer-Steinlechner';
      installFakeApi({ me: () => json(200, { ...users.ADMIN, name }) });
      renderAt('/', tokenFor('ADMIN'));
      const header = await screen.findByRole('banner');

      const shown = within(header).getByText(name);
      expect(shown).toHaveClass('truncate');
      // Der volle Name bleibt erreichbar; seit INT-14 ist der Block ein Link zum Konto
      expect(shown.closest('a')).toHaveAttribute('title', name);
      // Die Navigation gibt nicht nach (ohne CSS nur ein Rauchtest der Klassen)
      const nav = within(header).getByRole('navigation', { name: 'Hauptnavigation' });
      expect(nav).toHaveClass('shrink-0');
      expect(nav).not.toHaveClass('min-w-0');
    });

    // Ohne CSS nur ein Rauchtest: bei stark vergrößerter Schrift brechen die Namen um, an den
    // weichen Trennstrichen (INT-46; gemessen in e2e/large-text.spec.ts). Vorgelesen wird der Name
    // ohne sie
    it('schneidet die Namen in der Tab-Leiste nicht ab und trennt sie an Silben', async () => {
      renderAt('/', tokenFor('ADMIN'));
      const tabBar = await screen.findByRole('navigation', { name: 'Bereiche' });

      for (const label of ['Räume', 'Buchungen', 'Verwaltung', 'Statistik']) {
        const link = within(tabBar).getByRole('link', { name: label });
        const shown = within(link).getByText(tabLabelWithBreaks(label));
        expect(shown.textContent).toContain(SOFT_HYPHEN);
        expect(shown).toHaveAttribute('aria-hidden', 'true');
        expect(shown).toHaveClass('wrap-anywhere');
        expect(shown).not.toHaveClass('truncate');
      }
    });
  });

  describe('Seitenwechsel', () => {
    // Dokumenttitel und Hauptüberschrift der Seite sagen dasselbe
    it.each<[string, Role, string]>([
      ['/', 'USER', 'Räume'],
      ['/buchungen', 'USER', 'Meine Buchungen'],
      ['/verwaltung', 'ADMIN', 'Verwaltung'],
      ['/verwaltung/tags', 'ADMIN', 'Tags'],
      ['/verwaltung/buchungen', 'ADMIN', 'Alle Buchungen'],
      ['/verwaltung/gibt-es-nicht', 'ADMIN', 'Seite nicht gefunden'],
      ['/statistik', 'ADMIN', 'Statistik'],
      ['/gibt-es-nicht', 'USER', 'Seite nicht gefunden'],
      ['/verwaltung', 'STUDENT', 'Kein Zugriff'],
      ['/verwaltung/tags', 'STUDENT', 'Kein Zugriff'],
    ])('setzt auf %s als %s den Titel „%s“', async (path, role, title) => {
      renderAt(path, tokenFor(role));

      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe(`${title} – MCI Raumbuchung`));
    });

    // Die Titeltabelle kennt den Raum nicht; die Seite setzt seinen Namen, sobald er geladen ist
    it('nennt auf den Raumdetails den Raum in Überschrift und Dokumenttitel, im Header „Raum“', async () => {
      renderAt('/raeume/12', tokenFor('STUDENT'));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'I-2.01 Konferenz' }),
      ).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe('I-2.01 Konferenz – MCI Raumbuchung'));
      expect(within(screen.getByRole('banner')).getByText('Raum')).toBeInTheDocument();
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

      await signOut(user);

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
    ['/verwaltung/', 'Verwaltung'],
    ['/verwaltung/tags', 'Tags'],
    ['/verwaltung/buchungen', 'Alle Buchungen'],
    ['/verwaltung/nutzer', 'Nutzer'],
    ['/verwaltung/gebaeude', 'Seite nicht gefunden'],
    ['/statistik', 'Statistik'],
    ['/konto', 'Konto'],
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
    expect(pageTitleFor('/verwaltung/nutzer', 'USER')).toBe('Kein Zugriff');
  });

  it('nennt das eigene Konto für jede Rolle „Konto“, ohne es in die Navigation zu stellen', () => {
    expect(pageTitleFor('/konto', 'STUDENT')).toBe('Konto');
    expect(headerTitleFor('/konto', 'USER')).toBe('Konto');
    expect(navItemsFor('STUDENT').map((item) => item.to)).not.toContain('/konto');
  });

  it('erkennt Bereiche wie der Router auch in anderer Schreibweise', () => {
    expect(pageTitleFor('/Verwaltung', 'ADMIN')).toBe('Verwaltung');
    expect(pageTitleFor('/%76erwaltung/tags', 'ADMIN')).toBe('Tags');
    expect(pageTitleFor('/Verwaltung/Tags', 'ADMIN')).toBe('Tags');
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

describe('headerTitleFor', () => {
  it.each([
    ['/', 'Räume'],
    ['/buchungen', 'Buchungen'],
    ['/verwaltung/tags', 'Tags'],
    ['/verwaltung/buchungen', 'Alle Buchungen'],
    ['/verwaltung/nutzer', 'Nutzer'],
    ['/verwaltung/gebaeude', 'Nicht gefunden'],
    ['/statistik', 'Statistik'],
    ['/raeume/12', 'Raum'],
    ['/buchungen/7', 'Nicht gefunden'],
    ['/gibt-es-nicht', 'Nicht gefunden'],
  ])('nennt %s im Header am Handy „%s“', (pathname, title) => {
    expect(headerTitleFor(pathname, 'ADMIN')).toBe(title);
  });

  it('nennt Bereiche, die die Rolle nicht sehen darf, auch im Header „Kein Zugriff“', () => {
    expect(headerTitleFor('/statistik', 'STUDENT')).toBe('Kein Zugriff');
    expect(headerTitleFor('/Verwaltung', 'USER')).toBe('Kein Zugriff');
  });

  it('kürzt nur den Header: Hauptüberschrift und Dokumenttitel bleiben beim vollen Namen', () => {
    expect(headerTitleFor('/buchungen', 'USER')).toBe('Buchungen');
    expect(pageTitleFor('/buchungen', 'USER')).toBe('Meine Buchungen');
    expect(documentTitleFor('/gibt-es-nicht', 'USER')).toBe(
      'Seite nicht gefunden – MCI Raumbuchung',
    );
  });
});
