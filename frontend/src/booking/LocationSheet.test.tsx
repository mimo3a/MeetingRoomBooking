import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '@/auth/tokenStore';
import { LocationSheet } from '@/booking/LocationSheet';
import { clearNetworkChoice, saveNetworkChoice } from '@/booking/network';
import { BOOKING_RULES } from '@/booking/rules';
import { installFakeApi, json, users } from '@/test/fakeApi';

function renderLocation() {
  const onClose = vi.fn();
  const onChosen = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <LocationSheet open onClose={onClose} onChosen={onChosen} />
    </QueryClientProvider>,
  );
  return { onClose, onChosen };
}

/** Der Dialog, sobald die Gebäude geladen sind. */
async function openLocation() {
  const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));
  await dialog.findByRole('radio', { name: 'Im MCI-Netz von MCI IV' });
  return dialog;
}

describe('Standort-Dialog (LocationSheet, INT-29)', () => {
  beforeEach(() => {
    installFakeApi();
    tokenStore.set(`token-${users.USER.id}`);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.clear();
    clearNetworkChoice();
  });

  it('fragt „Wo bist du gerade?“, als Simulation gekennzeichnet, mit „Nicht im MCI-Netz“ vorgewählt', async () => {
    renderLocation();
    const dialog = await openLocation();

    // Name, Kennzeichnung und Erklärung
    const sheet = screen.getByRole('dialog', { name: 'Standort' });
    expect(sheet).toHaveAccessibleDescription(
      'Im Betrieb erkennt das MCI-Intranet den Standort selbst. In dieser Simulation wählst du ihn hier; er gilt in diesem Tab, bis du dich abmeldest. Ändern kannst du ihn später auf der Seite „Konto“ und beim Buchen.',
    );
    expect(dialog.getByText('Simulation')).toBeInTheDocument();

    // Eine Gruppe mit „Nicht im MCI-Netz“ zuerst und je aktivem Gebäude eine Wahl
    const group = dialog.getByRole('group', { name: 'Wo bist du gerade?' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['none', '1', '4']);
    const outside = dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' });
    expect(outside).toBeChecked();
    // Je Wahl die Folge für den Vorlauf, mit der Zahl aus den Regeln
    expect(outside).toHaveAccessibleDescription(
      `Buchungen frühestens ${BOOKING_RULES.minLeadMinutesRemote} Minuten im Voraus.`,
    );
    expect(
      dialog.getByRole('radio', { name: 'Im MCI-Netz von MCI I' }),
    ).toHaveAccessibleDescription(
      `Gehzeit als Vorlauf für Räume in MCI I, sonst ${BOOKING_RULES.minLeadMinutesRemote} Minuten.`,
    );
  });

  it('speichert erst mit „Übernehmen“ und meldet die Wahl', async () => {
    const actor = userEvent.setup();
    const { onClose, onChosen } = renderLocation();
    const dialog = await openLocation();

    await actor.click(dialog.getByRole('radio', { name: 'Im MCI-Netz von MCI I' }));
    expect(sessionStorage.getItem('mrb.network')).toBeNull();
    expect(onChosen).not.toHaveBeenCalled();

    await actor.click(dialog.getByRole('button', { name: 'Übernehmen' }));
    expect(sessionStorage.getItem('mrb.network')).toBe('1');
    expect(onChosen).toHaveBeenCalledWith(1);
    expect(onClose).toHaveBeenCalled();
  });

  it.each([
    ['Escape', async (actor: ReturnType<typeof userEvent.setup>) => actor.keyboard('{Escape}')],
    [
      'Schließen',
      async (actor: ReturnType<typeof userEvent.setup>) =>
        actor.click(screen.getByRole('button', { name: 'Schließen' })),
    ],
    [
      'Abbrechen',
      async (actor: ReturnType<typeof userEvent.setup>) =>
        actor.click(screen.getByRole('button', { name: 'Abbrechen' })),
    ],
  ])(
    'speichert „nicht im MCI-Netz“, wenn jemand ohne Wahl mit %s schließt',
    async (_way, close) => {
      const actor = userEvent.setup();
      const { onClose, onChosen } = renderLocation();
      const dialog = await openLocation();
      // Eine angetippte, aber nicht übernommene Wahl zählt nicht
      await actor.click(dialog.getByRole('radio', { name: 'Im MCI-Netz von MCI I' }));

      await close(actor);
      expect(onClose).toHaveBeenCalled();
      expect(onChosen).not.toHaveBeenCalled();
      // Damit fragt dieser Tab nicht noch einmal
      expect(sessionStorage.getItem('mrb.network')).toBe('none');
    },
  );

  it('wählt eine gespeicherte Wahl vor und lässt sie beim Schließen, wie sie ist', async () => {
    const actor = userEvent.setup();
    saveNetworkChoice(4);
    renderLocation();
    const dialog = await openLocation();

    expect(dialog.getByRole('radio', { name: 'Im MCI-Netz von MCI IV' })).toBeChecked();
    await actor.click(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' }));
    await actor.click(dialog.getByRole('button', { name: 'Abbrechen' }));
    expect(sessionStorage.getItem('mrb.network')).toBe('4');
  });

  it('zählt ein gespeichertes Gebäude, das es nicht mehr gibt, als „Nicht im MCI-Netz“', async () => {
    // Gebäude 9 wurde deaktiviert und fehlt in `GET /buildings`
    saveNetworkChoice(9);
    renderLocation();
    const dialog = await openLocation();

    expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();
    expect(dialog.queryByRole('radio', { checked: true, name: /MCI I/ })).not.toBeInTheDocument();
  });

  it('sagt, wenn die Gebäude nicht laden, lädt auf Wunsch neu und lässt „Nicht im MCI-Netz“ wählen', async () => {
    const actor = userEvent.setup();
    let failing = true;
    installFakeApi({
      other: ({ url }) =>
        failing && url.pathname.endsWith('/buildings')
          ? json(500, { title: 'Internal Server Error' })
          : undefined,
    });
    const { onChosen } = renderLocation();
    const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));

    expect(
      await dialog.findByText(/Die Gebäude lassen sich gerade nicht laden/),
    ).toBeInTheDocument();
    expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toBeChecked();

    failing = false;
    await actor.click(dialog.getByRole('button', { name: 'Erneut laden' }));
    await dialog.findByRole('radio', { name: 'Im MCI-Netz von MCI I' });
    await waitFor(() =>
      expect(
        dialog.queryByText(/Die Gebäude lassen sich gerade nicht laden/),
      ).not.toBeInTheDocument(),
    );
    // „Erneut laden“ ist weg: Der Fokus steht auf der gewählten Wahl, nicht auf dem Dialog selbst
    await waitFor(() =>
      expect(dialog.getByRole('radio', { name: 'Nicht im MCI-Netz' })).toHaveFocus(),
    );
    await actor.click(dialog.getByRole('button', { name: 'Übernehmen' }));
    expect(onChosen).toHaveBeenCalledWith('none');
  });

  it('setzt den Fokus nach „Erneut laden“ auf eine gespeicherte Wahl, sobald es sie gibt', async () => {
    const actor = userEvent.setup();
    saveNetworkChoice(4);
    let failing = true;
    installFakeApi({
      other: ({ url }) =>
        failing && url.pathname.endsWith('/buildings')
          ? json(500, { title: 'Internal Server Error' })
          : undefined,
    });
    renderLocation();
    const dialog = within(await screen.findByRole('dialog', { name: 'Standort' }));
    await dialog.findByText(/Die Gebäude lassen sich gerade nicht laden/);

    failing = false;
    await actor.click(dialog.getByRole('button', { name: 'Erneut laden' }));
    const chosen = await dialog.findByRole('radio', { name: 'Im MCI-Netz von MCI IV' });
    expect(chosen).toBeChecked();
    await waitFor(() => expect(chosen).toHaveFocus());
  });
});
