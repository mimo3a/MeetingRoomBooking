import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/Toaster';

describe('Toaster', () => {
  it('benennt seine Landmarke deutsch, wie die übrige App', () => {
    render(<Toaster />);

    // Sonner hängt das Tastenkürzel an (Alt+T springt zu den Hinweisen)
    expect(screen.getByRole('region', { name: /^Hinweise alt\+T$/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Notifications/ })).toBeNull();
  });

  it('nimmt Toasts aus der Tab-Reihenfolge, Tab läuft daran vorbei', async () => {
    // Sonner gibt jedem Toast tabIndex 0 und holt den Fokus beim Verlassen zurück: Tab lief am
    // Ende der Seite im Kreis zwischen letzter Schaltfläche und Toast (Bug INT-70)
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Letzte Schaltfläche</button>
        <Toaster />
      </>,
    );
    act(() => {
      toast.success('Tag „Flipchart“ angelegt');
    });
    const message = await screen.findByText('Tag „Flipchart“ angelegt');
    expect(message.closest('[data-sonner-toast]')).toHaveAttribute('tabindex', '-1');

    await user.tab();
    expect(screen.getByRole('button', { name: 'Letzte Schaltfläche' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });
});
