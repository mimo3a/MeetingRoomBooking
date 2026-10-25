import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/components/ui/StatusBadge';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Geprüft wird, dass Zeichen, Wort und
// Zeit im Dokument stehen; wie sie aussehen, zeigt der Blick auf /ui.
describe('StatusBadge', () => {
  it.each([
    ['FREE', 'Frei', 'ring', 'text-free'],
    ['RESERVED', 'Reserviert', 'half', 'text-reserved'],
    ['OCCUPIED', 'Belegt', 'full', 'text-occupied'],
  ] as const)(
    'zeigt %s als Wort „%s“ mit eigenem Zeichen, nicht nur als Farbe',
    (status, word, glyph, tone) => {
      const { container } = render(<StatusBadge status={status} />);

      // Das Wort ist echter Text und trägt die Statusfarbe
      expect(screen.getByText(word)).toHaveClass(tone);
      // Je Status eine eigene Form; das Zeichen ist Schmuck, der Screenreader liest das Wort
      const glyphs = container.querySelectorAll('svg');
      expect(glyphs).toHaveLength(1);
      expect(glyphs[0]).toHaveAttribute('data-glyph', glyph);
      expect(glyphs[0]).toHaveAttribute('aria-hidden', 'true');
    },
  );

  it('füllt das Zeichen je Status anders: Ring, halb, ganz', () => {
    const { container } = render(
      <>
        <StatusBadge status="FREE" />
        <StatusBadge status="RESERVED" />
        <StatusBadge status="OCCUPIED" />
      </>,
    );

    const ring = container.querySelector('[data-glyph="ring"]')!;
    const half = container.querySelector('[data-glyph="half"]')!;
    const full = container.querySelector('[data-glyph="full"]')!;
    expect(ring.querySelector('circle')).toHaveAttribute('fill', 'none');
    expect(ring.querySelector('path')).not.toBeInTheDocument();
    expect(half.querySelector('circle')).toHaveAttribute('fill', 'none');
    expect(half.querySelector('path')).toHaveAttribute('fill', 'currentColor');
    expect(full.querySelector('circle')).toHaveAttribute('fill', 'currentColor');
  });

  it('zeigt die Zeit zum Status und trennt sie beim Vorlesen vom Wort', () => {
    const { container } = render(<StatusBadge status="FREE" detail="bis 11:00" />);

    expect(screen.getByText('bis 11:00')).toHaveClass('text-ink-2', 'tnum');
    expect(container.firstChild?.textContent).toBe('Frei bis 11:00');
  });

  it('zeigt ohne detail nur Zeichen und Wort', () => {
    const { container } = render(<StatusBadge status="OCCUPIED" />);

    expect(container.firstChild?.textContent).toBe('Belegt');
  });

  it('ist keine getönte Pille mehr', () => {
    const { container } = render(<StatusBadge status="RESERVED" detail="Check-in bis 10:45" />);

    expect(container.innerHTML).not.toMatch(/-soft|rounded-full/);
  });

  it('setzt bei size=lg das Wort in die Schildstimme und behält className', () => {
    const { container } = render(
      <StatusBadge status="FREE" size="lg" detail="bis 11:00" className="mt-2" />,
    );

    expect(screen.getByText('Frei')).toHaveClass('schild', 'text-2xl');
    expect(container.firstChild).toHaveClass('mt-2');
    expect(container.querySelector('svg')).toHaveAttribute('width', '20');
  });
});
