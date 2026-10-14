import { render, screen, waitFor } from '@testing-library/react';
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
});
