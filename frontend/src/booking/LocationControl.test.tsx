import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';
import { AuthProvider } from '@/auth/AuthContext';
import { tokenStore } from '@/auth/tokenStore';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { installFakeApi, users } from '@/test/fakeApi';

/** Die ganze App wie in App.test.tsx, mit Anmeldung über ein gespeichertes Token. */
function renderAt(path: string, token?: string) {
  if (token) tokenStore.set(token);
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

async function signInWithForm(actor: UserEvent, user = users.USER) {
  await actor.type(await screen.findByLabelText(/^E-Mail/, { selector: 'input' }), user.email);
  await actor.type(screen.getByLabelText(/^Passwort/, { selector: 'input' }), 'demo1234');
  await actor.click(screen.getByRole('button', { name: 'Anmelden' }));
}

function locationButton() {
  return within(screen.getByRole('banner')).getByRole('button', {
    name: /^Standort \(Simulation\)/,
  });
}

describe('Standort im Header und beim Start (LocationControl, INT-29)', () => {
  beforeEach(() => {
    tokenStore.clear();
    clearNetworkChoice();
    installFakeApi();
    // jsdom kennt scrollTo nicht
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.clear();
    clearNetworkChoice();
  });

  it('fragt nach dem Anmelden, solange in diesem Tab nichts gewählt ist, und übernimmt die Wahl', async () => {
    const actor = userEvent.setup();
    renderAt('/login');
    // Auf der Anmeldung fragt die App nicht
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await signInWithForm(actor);
    const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));
    expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
    await actor.click(await dialog.findByRole('radio', { name: 'Im MCI-Netz von MCI I' }));
    await actor.click(dialog.getByRole('button', { name: 'Übernehmen' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sessionStorage.getItem('mrb.network')).toBe('1');
    // Der Header nennt die Wahl: Zeichen und Text, der Name sagt „Simulation“
    await waitFor(() =>
      expect(locationButton()).toHaveAccessibleName(
        'Standort (Simulation): Im MCI-Netz von MCI I, ändern',
      ),
    );
    expect(locationButton()).toHaveTextContent('MCI I');
    // Erst wenn der Dialog zu ist, sagt die Region im Header, was jetzt gilt
    await waitFor(() =>
      expect(
        within(screen.getByRole('banner'))
          .getAllByRole('status')
          .map((region) => region.textContent),
      ).toContain('Standort übernommen: Im MCI-Netz von MCI I (Simulation).'),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Räume' })).toBeInTheDocument();
  });

  it('fragt im selben Tab nicht noch einmal, auch nicht nach dem Neuladen', async () => {
    const actor = userEvent.setup();
    const first = renderAt('/', `token-${users.USER.id}`);
    await screen.findByRole('dialog', { name: 'Standort' });

    // Schließen ohne Wahl: „nicht im MCI-Netz“
    await actor.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sessionStorage.getItem('mrb.network')).toBe('none');
    expect(locationButton()).toHaveAccessibleName(
      'Standort (Simulation): Nicht im MCI-Netz, ändern',
    );
    expect(locationButton()).toHaveTextContent('Nicht im MCI-Netz');

    // Andere Seite, dann die App neu (wie nach dem Neuladen des Tabs): kein Dialog
    await actor.click(screen.getByRole('link', { name: 'Meine Buchungen' }));
    await screen.findByRole('heading', { level: 1, name: 'Meine Buchungen' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    first.unmount();
    renderAt('/', `token-${users.USER.id}`);
    await screen.findByRole('heading', { level: 1, name: 'Räume' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('vergisst die Wahl, wenn die Sitzung abläuft, und fragt die nächste Person neu', async () => {
    const actor = userEvent.setup();
    // Die vorige Person hatte „im Netz von MCI I“ gewählt; ihr Token gilt nicht mehr (401 von /me)
    saveNetworkChoice(1);
    renderAt('/', 'abgelaufen');
    expect(
      await screen.findByText('Deine Sitzung ist abgelaufen. Melde dich erneut an.'),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem('mrb.network')).toBeNull();

    // Eine andere Person meldet sich im selben Tab an: Sie übernimmt nichts, der Dialog fragt
    await signInWithForm(actor, users.STUDENT);
    const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));
    expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
    await actor.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(locationButton()).toHaveAccessibleName(
      'Standort (Simulation): Nicht im MCI-Netz, ändern',
    );
  });

  it('fragt nicht auf der Türanzeige', async () => {
    renderAt('/display/11');
    expect(await screen.findByText('I-1.04')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('mrb.network')).toBeNull();
  });

  it('setzt den Fokus nach der Frage beim Start auf den Inhalt, nicht auf body', async () => {
    const actor = userEvent.setup();
    renderAt('/', `token-${users.USER.id}`);
    await screen.findByRole('dialog', { name: 'Standort' });

    await actor.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });

  // Unter 768 px ist die Schaltfläche ausgeblendet (INT-14). jsdom kennt kein CSS: hier sagt
  // `checkVisibility` der Schaltfläche, dass sie nicht zu sehen ist (die echte Breite prüft E2E)
  it('setzt den Fokus auf den Inhalt, wenn die Schaltfläche im Header nicht zu sehen ist', async () => {
    const actor = userEvent.setup();
    saveNetworkChoice('none');
    renderAt('/', `token-${users.USER.id}`);
    await screen.findByRole('heading', { level: 1, name: 'Räume' });
    const button = locationButton();

    await actor.click(button);
    await screen.findByRole('dialog', { name: 'Standort' });
    // Inzwischen schmaler geworden (Fenster gedreht): die Schaltfläche ist weg
    Object.defineProperty(button, 'checkVisibility', { value: () => false, configurable: true });
    await actor.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
    expect(button).not.toHaveFocus();
  });

  it('öffnet über die Schaltfläche im Header und gibt den Fokus dorthin zurück', async () => {
    const actor = userEvent.setup();
    saveNetworkChoice('none');
    renderAt('/', `token-${users.USER.id}`);
    await screen.findByRole('heading', { level: 1, name: 'Räume' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await actor.click(locationButton());
    const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));
    expect(await dialog.findByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
    await actor.keyboard('{Escape}');
    await waitFor(() => expect(locationButton()).toHaveFocus());
    expect(sessionStorage.getItem('mrb.network')).toBe('none');
  });
});
