import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type FormEvent } from 'react';
import { Link, MemoryRouter } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Wo unten Klassen geprüft werden, ist das
// nur ein Rauchtest, dass die Regel an der Komponente hängt. Ob sie im Browser wirkt (Farben,
// Übergänge, Trefferfläche, reduzierte Bewegung), zeigt erst der Blick auf /ui.
describe('Button', () => {
  it('ist standardmäßig type=button und löst onClick aus', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Speichern</Button>);

    const button = screen.getByRole('button', { name: 'Speichern' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('blockiert im Ladezustand Klicks und benennt den Zustand', async () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Wird angemeldet" onClick={onClick}>
        Anmelden
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Wird angemeldet' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status', { name: 'Wird angemeldet' })).toBeInTheDocument();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('behält im Ladezustand den Fokus, statt ihn an die Seite zu verlieren', async () => {
    function Save() {
      const [loading, setLoading] = useState(false);
      return (
        <Button loading={loading} loadingLabel="Wird gespeichert" onClick={() => setLoading(true)}>
          Speichern
        </Button>
      );
    }
    render(<Save />);

    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    const button = screen.getByRole('button', { name: 'Wird gespeichert' });
    expect(button).not.toBeDisabled();
    expect(button).toHaveFocus();
    // Auch später (Fehler, Tab zurück) lässt sie sich fokussieren
    button.blur();
    button.focus();
    expect(button).toHaveFocus();
  });

  it('sendet im Ladezustand kein Formular ab, auch nicht mit Enter im Feld', async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Name" />
        <Button type="submit" loading loadingLabel="Wird gespeichert">
          Speichern
        </Button>
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Wird gespeichert' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Raum{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    ['primary', 'bg-accent', 'text-on-accent'],
    ['secondary', 'bg-surface', 'text-ink'],
    ['ghost', 'bg-transparent', 'text-ink'],
    ['danger', 'bg-surface', 'text-danger'],
  ] as const)(
    'behält im Ladezustand das Aussehen der Variante %s und wird nicht grau',
    (variant, background, text) => {
      render(
        <Button variant={variant} loading loadingLabel="Wird gebucht">
          Buchen
        </Button>,
      );

      const button = screen.getByRole('button', { name: 'Wird gebucht' });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toHaveClass(background, text, 'cursor-progress');
      expect(button).not.toHaveClass('cursor-pointer');
      expect(button).not.toHaveClass('disabled:bg-surface-2');
      expect(button).not.toHaveClass('disabled:text-ink-3');
      expect(button).not.toHaveClass('disabled:border-transparent');
    },
  );

  it('blendet die Beschriftung im Ladezustand aus, ohne Unschärfe, und lässt sie an ihrem Platz', () => {
    render(
      <Button loading loadingLabel="Wird gebucht">
        Buchen
      </Button>,
    );

    const label = screen.getByText('Buchen');
    expect(label).toHaveClass('opacity-0');
    expect(label).toHaveAttribute('aria-hidden', 'true');
    expect(label.className).not.toMatch(/blur/);
  });

  it('wird nur grau, wenn sie deaktiviert ist und nicht lädt', () => {
    render(<Button disabled>Nicht verfügbar</Button>);

    const button = screen.getByRole('button', { name: 'Nicht verfügbar' });
    expect(button).toBeDisabled();
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).toHaveClass(
      'disabled:cursor-not-allowed',
      'disabled:border-transparent',
      'disabled:bg-surface-2',
      'disabled:text-ink-3',
    );
  });

  it.each([
    ['primary', 'active:bg-accent-hover'],
    ['secondary', 'active:bg-surface-2'],
    ['ghost', 'active:bg-surface-2'],
    ['danger', 'active:bg-danger-soft'],
  ] as const)('hat für die Variante %s eine gedrückte Farbe', (variant, pressed) => {
    render(<Button variant={variant}>Buchen</Button>);

    const button = screen.getByRole('button', { name: 'Buchen' });
    expect(button).toHaveClass('pressable', pressed);
    // Die Übergänge gehören allein `pressable`, sonst läuft das Druckfeedback mit falscher Dauer.
    expect(button.className).not.toMatch(/(^|\s)(transition|duration-)/);
  });

  it('gibt secondary mit der ruhigen Fläche einen dunkleren Rahmen', () => {
    render(<Button variant="secondary">Ansehen</Button>);

    // `line-strong` erreicht auf `surface-2` keine 3:1, `ink-3` schon (docs/design/tokens.md).
    expect(screen.getByRole('button', { name: 'Ansehen' })).toHaveClass(
      'border-line-strong',
      'hover:border-ink-3',
      'active:border-ink-3',
    );
  });

  it('zeigt danger umrandet auf Weiß und nie rot gefüllt', () => {
    render(<Button variant="danger">Stornieren</Button>);

    const button = screen.getByRole('button', { name: 'Stornieren' });
    expect(button).toHaveClass('border', 'border-danger', 'bg-surface', 'text-danger');
    expect(button).not.toHaveClass('bg-danger');
    expect(button).not.toHaveClass('text-on-danger');
  });

  it.each([
    ['sm', 'h-9'],
    ['md', 'h-11'],
    ['lg', 'md:h-13'],
  ] as const)('ist bei size=%s 36, 44 oder 52 px hoch', (size, height) => {
    render(<Button size={size}>Buchen</Button>);

    expect(screen.getByRole('button', { name: 'Buchen' })).toHaveClass(height);
  });

  // Die Hauptaktion wie gezeichnet: am Handy 56 px mit 17 px Schrift, ab 768 px 52 px mit 15 px
  it('ist bei size=lg am Handy 56 px hoch und trägt die Schriftgrößen des Entwurfs', () => {
    render(<Button size="lg">Anmelden</Button>);

    const button = screen.getByRole('button', { name: 'Anmelden' });
    expect(button).toHaveClass('h-14', 'text-[1.0625rem]', 'md:h-13', 'md:text-label');
    expect(button).not.toHaveClass('text-base');
  });

  it('vergrößert bei size=sm nur die Trefferfläche', () => {
    render(
      <>
        <Button size="sm">Klein</Button>
        <Button>Mittel</Button>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Klein' })).toHaveClass('hit-44', 'h-9');
    expect(screen.getByRole('button', { name: 'Mittel' })).not.toHaveClass('hit-44');
  });

  // Bei großer Schrift am Handy (150 %, 320 px) ragte „Zum Kalender hinzufügen“ über den Rand
  // (INT-41); `wrap` lässt umbrechen und hält trotzdem mindestens die Höhe der Größe
  it.each([
    ['sm', 'min-h-9'],
    ['md', 'min-h-11'],
    ['lg', 'min-h-14'],
  ] as const)(
    'bricht mit wrap bei size=%s um, nie breiter als die Zeile, mindestens %s',
    (size, minHeight) => {
      render(
        <Button size={size} wrap>
          Zum Kalender hinzufügen
        </Button>,
      );

      const button = screen.getByRole('button', { name: 'Zum Kalender hinzufügen' });
      expect(button).toHaveClass('max-w-full', minHeight);
      expect(button).not.toHaveClass('whitespace-nowrap', 'h-9', 'h-11', 'h-14');
    },
  );

  it('bleibt ohne wrap einzeilig', () => {
    render(<Button size="sm">Stornieren</Button>);

    expect(screen.getByRole('button', { name: 'Stornieren' })).toHaveClass(
      'whitespace-nowrap',
      'h-9',
    );
  });

  it('ist mit iconOnly quadratisch und ohne seitlichen Innenabstand', () => {
    render(
      <Button variant="ghost" size="sm" iconOnly aria-label="Passwort anzeigen">
        <svg aria-hidden="true" />
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Passwort anzeigen' });
    expect(button).toHaveClass('size-9', 'hit-44');
    expect(button.className).not.toMatch(/(^|\s)px-/);
  });

  it('rendert mit asChild das Kind als Schaltfläche, z. B. einen Link', () => {
    render(
      <MemoryRouter>
        <Button asChild variant="secondary">
          <Link to="/buchungen">Zu meinen Buchungen</Link>
        </Button>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Zu meinen Buchungen' })).toHaveAttribute(
      'href',
      '/buchungen',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
