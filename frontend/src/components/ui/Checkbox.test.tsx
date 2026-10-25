import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Checkbox } from '@/components/ui/Checkbox';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Wo unten Klassen geprüft werden, ist das
// nur ein Rauchtest, dass die Regel an der Komponente hängt; ob das Kästchen mit Fokus sichtbar
// bleibt, prüft e2e/keyboard.spec.ts im Browser.
describe('Checkbox', () => {
  it('ist ein natives Kästchen mit der Beschriftung als Namen, Leertaste schaltet', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Barrierefrei" />);

    const box = screen.getByRole('checkbox', { name: 'Barrierefrei' });
    await user.tab();
    expect(box).toHaveFocus();
    await user.keyboard(' ');
    expect(box).toBeChecked();
  });

  it('legt das unsichtbare Feld über die ganze Beschriftung, damit sie beim Fokus ins Bild scrollt', () => {
    render(<Checkbox variant="chip" label="Whiteboard" />);

    const box = screen.getByRole('checkbox', { name: 'Whiteboard' });
    // Als 1-px-Punkt (`sr-only`) hing es an einem Vorfahren außerhalb des scrollenden Sheets und
    // blieb mit Fokus unter der Fußzeile (Bug INT-67)
    expect(box.className).not.toMatch(/\bsr-only\b/);
    expect(box).toHaveClass('absolute', 'inset-0', 'opacity-0');
    expect(box.closest('label')).toHaveClass('relative');
  });
});
