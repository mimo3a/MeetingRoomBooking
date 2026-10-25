import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Sheet } from '@/components/ui/Sheet';

/** Ein Sheet, das wie in der App über `open` aufgeht, ohne Radix-Trigger. */
function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Filter öffnen
      </button>
      <button type="button">Danach</button>
      <Sheet open={open} onOpenChange={setOpen} title="Filter">
        <input aria-label="Plätze" />
      </Sheet>
    </>
  );
}

describe('Sheet', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sagt den Titel nur einmal an: ohne Beschreibung keine Beschreibung, und ohne Warnung', () => {
    // Vorher stand der Titel zusätzlich als versteckte Beschreibung da: „Raum buchen, Dialog,
    // Raum buchen“ (Bug INT-73)
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { unmount } = render(
      <Sheet open onOpenChange={() => {}} title="Raum buchen">
        <p>Inhalt</p>
      </Sheet>,
    );
    const sheet = screen.getByRole('dialog', { name: 'Raum buchen' });
    expect(sheet).not.toHaveAttribute('aria-describedby');
    expect(sheet).toHaveAccessibleDescription('');
    unmount();

    render(
      <Sheet open onOpenChange={() => {}} title="Raum bearbeiten" description="I-0.12 Besprechung">
        <p>Inhalt</p>
      </Sheet>,
    );
    expect(screen.getByRole('dialog', { name: 'Raum bearbeiten' })).toHaveAccessibleDescription(
      'I-0.12 Besprechung',
    );
    expect(
      consoleWarn.mock.calls.filter(([message]) => String(message).includes('Description')),
    ).toHaveLength(0);
  });

  it('legt keine Landmarken an: Kopf und Fußzeile sind weder „banner“ noch „contentinfo“', () => {
    // Vorher waren Kopf und Fußzeile `header` und `footer`; Chrome machte daraus in jedem Sheet
    // die Landmarken „banner“ und „contentinfo“, die zur Seite gehören (Nacharbeit zu Bug INT-62)
    render(
      <Sheet
        open
        onOpenChange={() => {}}
        title="Raum buchen"
        footer={<button type="button">Abbrechen</button>}
      >
        <p>Inhalt</p>
      </Sheet>,
    );
    const sheet = screen.getByRole('dialog', { name: 'Raum buchen' });
    expect(within(sheet).queryByRole('banner')).not.toBeInTheDocument();
    expect(within(sheet).queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(within(sheet).getByRole('heading', { name: 'Raum buchen' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Abbrechen' })).toBeInTheDocument();
  });

  it('öffnet ohne Warnung zu Refs (Scrim nimmt die Ref des Portals an)', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Sheet open onOpenChange={() => {}} title="Filter">
        <p>Inhalt</p>
      </Sheet>,
    );

    expect(screen.getByRole('dialog', { name: 'Filter' })).toBeInTheDocument();
    const refWarnings = consoleError.mock.calls.filter(([message]) =>
      String(message).includes('cannot be given refs'),
    );
    expect(refWarnings).toHaveLength(0);
  });

  it('gibt den Fokus beim Schließen an die Schaltfläche zurück, die es geöffnet hat', async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'Filter öffnen' });

    await user.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'Filter' });
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('Tab gleich nach Escape geht von der Schaltfläche aus weiter, nicht verloren (Bug INT-75)', async () => {
    // Radix gibt den Fokus erst nach dem Hinausgleiten zurück. Ein Tab in dieser Zeit lief vorher
    // noch im schließenden Sheet, danach sprang der Fokus auf „Filter öffnen“ zurück
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'Filter öffnen' });

    await user.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'Filter' });
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard('{Escape}');
    expect(dialog).toBeInTheDocument(); // gleitet noch hinaus
    await user.keyboard('{Tab}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Danach' })).toHaveFocus();
  });
});
