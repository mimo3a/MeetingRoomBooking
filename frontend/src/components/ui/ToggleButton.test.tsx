import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToggleButton } from '@/components/ui/ToggleButton';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Wo unten Klassen geprüft werden, ist das
// nur ein Rauchtest, dass die Regel an der Komponente hängt.
describe('ToggleButton', () => {
  it('trägt den Zustand als aria-pressed, nicht nur als Farbe', () => {
    render(
      <div role="group" aria-label="Gebäude">
        <ToggleButton pressed>MCI I</ToggleButton>
        <ToggleButton pressed={false}>MCI II</ToggleButton>
      </div>,
    );

    expect(screen.getByRole('button', { name: 'MCI I', pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'MCI II', pressed: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'MCI II' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('bricht mit wrap lange Beschriftungen um, statt über den Rand zu ragen', () => {
    render(
      <>
        <ToggleButton pressed={false} wrap>
          Managementcenterinnsbruckerweiterungsbau
        </ToggleButton>
        <ToggleButton pressed={false}>Tag</ToggleButton>
      </>,
    );

    const long = screen.getByRole('button', { name: 'Managementcenterinnsbruckerweiterungsbau' });
    expect(long).toHaveClass('min-h-11', 'max-w-full', 'wrap-anywhere');
    expect(long).not.toHaveClass('whitespace-nowrap', 'h-11', 'shrink-0');
    expect(screen.getByRole('button', { name: 'Tag' })).toHaveClass('h-11', 'whitespace-nowrap');
  });

  it('ist gewählt in ink gefüllt und sonst wie eine sekundäre Schaltfläche', () => {
    render(
      <>
        <ToggleButton pressed>MCI I</ToggleButton>
        <ToggleButton pressed={false}>MCI II</ToggleButton>
      </>,
    );

    expect(screen.getByRole('button', { name: 'MCI I' })).toHaveClass(
      'border-ink',
      'bg-ink',
      'text-surface',
    );
    const unpressed = screen.getByRole('button', { name: 'MCI II' });
    expect(unpressed).toHaveClass('border-line-strong', 'bg-surface', 'text-ink');
    expect(unpressed).not.toHaveClass('bg-ink');
  });

  // Im Kontrastmodus ersetzt der Browser Füllung und Schrift; ohne eigene Regel sähen beide gleich aus
  it('zeigt die Wahl auch im Kontrastmodus (forced-colors), in den Auswahlfarben des Systems', () => {
    render(
      <>
        <ToggleButton pressed>MCI I</ToggleButton>
        <ToggleButton pressed={false}>MCI II</ToggleButton>
      </>,
    );

    expect(screen.getByRole('button', { name: 'MCI I' })).toHaveClass(
      'forced-colors:forced-color-adjust-none',
      'forced-colors:bg-[color:Highlight]',
      'forced-colors:text-[color:HighlightText]',
      'forced-colors:border-[color:Highlight]',
    );
    expect(screen.getByRole('button', { name: 'MCI II' }).className).not.toMatch(/forced-colors:/);
  });

  it('teilt sich mit `compact` eine Reihe: fast ohne Innenabstand, ohne Mindestbreite', () => {
    render(
      <>
        <ToggleButton pressed={false} compact>
          120 Min
        </ToggleButton>
        <ToggleButton pressed={false}>MCI II</ToggleButton>
      </>,
    );

    const compact = screen.getByRole('button', { name: '120 Min' });
    expect(compact).toHaveClass('h-11', 'min-w-0', 'px-0.5');
    // Nie beide Sätze zugleich: welcher gewinnt, hinge sonst von der Reihenfolge im CSS ab
    expect(compact).not.toHaveClass('min-w-11');
    expect(compact).not.toHaveClass('px-4');
    expect(screen.getByRole('button', { name: 'MCI II' })).toHaveClass('min-w-11', 'px-4');
  });

  it('ist standardmäßig type=button, 44 px hoch und meldet den Klick', async () => {
    const onClick = vi.fn();
    render(
      <ToggleButton pressed={false} onClick={onClick}>
        60 Min
      </ToggleButton>,
    );

    const button = screen.getByRole('button', { name: '60 Min' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('h-11', 'min-w-11', 'pressable');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('bleibt mit aria-disabled erreichbar und zeigt, dass die Wahl gerade nicht geht', () => {
    render(
      <ToggleButton pressed={false} aria-disabled="true">
        120 Min
      </ToggleButton>,
    );

    const button = screen.getByRole('button', { name: '120 Min' });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveClass('aria-disabled:line-through', 'aria-disabled:text-ink-3');
    button.focus();
    expect(button).toHaveFocus();
  });
});
