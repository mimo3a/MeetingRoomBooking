import { render, screen } from '@testing-library/react';
import { DayTrack, type DayTrackBlock } from '@/components/ui/DayTrack';

// Der Tag reicht ohne weitere Angabe von 07:00 bis 22:00, also 900 Minuten.
const blocks: DayTrackBlock[] = [
  { from: 480, to: 570, kind: 'past', label: 'Vorbei 08:00 bis 09:30' },
  { from: 600, to: 690, kind: 'occupied', label: 'Belegt 10:00 bis 11:30' },
  { from: 780, to: 840, kind: 'mine', label: 'Meine Buchung 13:00 bis 14:00' },
  { from: 900, to: 1020, kind: 'reserved', label: 'Reserviert 15:00 bis 17:00' },
];

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Lage und Breite stehen als style am
// Element und lassen sich prüfen; Farben und Schraffur sind Klassen, ihr Aussehen zeigt /ui.
describe('DayTrack', () => {
  it('setzt Lage und Breite eines Blocks als Anteil des Tages in Prozent', () => {
    render(<DayTrack blocks={blocks} />);

    // 10:00 ist 180 von 900 Minuten nach Tagesbeginn, 90 Minuten sind ein Zehntel des Tages
    expect(screen.getByRole('img', { name: 'Belegt 10:00 bis 11:30' })).toHaveStyle({
      left: '20%',
      width: '10%',
    });
    expect(screen.getByRole('img', { name: 'Vorbei 08:00 bis 09:30' })).toHaveStyle({
      left: '6.667%',
      width: '10%',
    });
    expect(screen.getByRole('img', { name: 'Reserviert 15:00 bis 17:00' })).toHaveStyle({
      left: '53.333%',
      width: '13.333%',
    });
  });

  it('gibt jedem Block seinen Namen, auch als Tooltip', () => {
    render(<DayTrack blocks={blocks} />);

    const images = screen.getAllByRole('img');
    expect(images.map((image) => image.getAttribute('aria-label'))).toEqual(
      blocks.map((block) => block.label),
    );
    expect(images[2]).toHaveAttribute('title', 'Meine Buchung 13:00 bis 14:00');
  });

  it('unterscheidet die vier Arten, reserviert mit Schraffur', () => {
    render(<DayTrack blocks={blocks} />);

    const reserved = screen.getByRole('img', { name: 'Reserviert 15:00 bis 17:00' });
    expect(reserved).toHaveClass('hatch');
    expect(reserved).toHaveAttribute('data-kind', 'reserved');
    expect(screen.getByRole('img', { name: 'Belegt 10:00 bis 11:30' })).toHaveClass(
      'bg-occupied-solid',
    );
    expect(screen.getByRole('img', { name: 'Meine Buchung 13:00 bis 14:00' })).toHaveClass(
      'bg-accent',
    );
    expect(screen.getByRole('img', { name: 'Vorbei 08:00 bis 09:30' })).toHaveClass('bg-past');
    for (const image of screen.getAllByRole('img')) {
      if (image !== reserved) expect(image).not.toHaveClass('hatch');
    }
  });

  it('zeichnet die Jetzt-Linie an der Stelle der aktuellen Zeit', () => {
    // 10:42 ist 222 von 900 Minuten nach Tagesbeginn
    const { container } = render(<DayTrack blocks={blocks} now={642} />);

    const line = container.querySelector('[data-now]');
    expect(line).toHaveStyle({ left: '24.667%' });
    expect(line).toHaveClass('bg-accent', 'w-0.5');
    expect(line).toHaveAttribute('aria-hidden', 'true');
  });

  it('zeigt ohne now und außerhalb des Tages keine Jetzt-Linie', () => {
    const { container, rerender } = render(<DayTrack blocks={blocks} />);
    expect(container.querySelector('[data-now]')).not.toBeInTheDocument();

    rerender(<DayTrack blocks={blocks} now={400} />);
    expect(container.querySelector('[data-now]')).not.toBeInTheDocument();

    rerender(<DayTrack blocks={blocks} now={1321} />);
    expect(container.querySelector('[data-now]')).not.toBeInTheDocument();
  });

  it('rechnet mit einem anderen Tagesbeginn und -ende', () => {
    render(
      <DayTrack
        blocks={[{ from: 600, to: 720, kind: 'occupied', label: 'Belegt 10:00 bis 12:00' }]}
        dayStart={480}
        dayEnd={1080}
      />,
    );

    // 08:00 bis 18:00 sind 600 Minuten: Beginn nach 120, Dauer 120
    expect(screen.getByRole('img', { name: 'Belegt 10:00 bis 12:00' })).toHaveStyle({
      left: '20%',
      width: '20%',
    });
  });

  it('schneidet ab, was über den Tag hinausragt, und lässt weg, was außerhalb liegt', () => {
    render(
      <DayTrack
        blocks={[
          { from: 360, to: 480, kind: 'past', label: 'Vorbei 06:00 bis 08:00' },
          { from: 1260, to: 1380, kind: 'reserved', label: 'Reserviert 21:00 bis 23:00' },
          { from: 300, to: 400, kind: 'past', label: 'Vorbei 05:00 bis 06:40' },
        ]}
      />,
    );

    expect(screen.getByRole('img', { name: 'Vorbei 06:00 bis 08:00' })).toHaveStyle({
      left: '0%',
      width: '6.667%',
    });
    expect(screen.getByRole('img', { name: 'Reserviert 21:00 bis 23:00' })).toHaveStyle({
      left: '93.333%',
      width: '6.667%',
    });
    expect(screen.queryByRole('img', { name: 'Vorbei 05:00 bis 06:40' })).not.toBeInTheDocument();
  });

  it('ist bei size=md 32 px und bei size=sm 24 px hoch', () => {
    const { container, rerender } = render(<DayTrack blocks={[]} />);
    expect(container.firstChild).toHaveClass('h-8', 'bg-surface-2');

    rerender(<DayTrack blocks={[]} size="sm" />);
    expect(container.firstChild).toHaveClass('h-6');
  });

  describe('readable (Raumliste, INT-105)', () => {
    it('schreibt die Beginnzeit in jeden Block, für Screenreader nur einmal im Namen', () => {
      render(<DayTrack blocks={blocks} readable />);

      const occupied = screen.getByRole('img', { name: 'Belegt 10:00 bis 11:30' });
      expect(occupied).toHaveTextContent('10:00');
      // Ob die Zeit zu sehen ist, entscheidet die Breite des Blocks (Container-Abfrage im CSS)
      expect(occupied.firstElementChild).toHaveAttribute('aria-hidden', 'true');
      expect(occupied.firstElementChild).toHaveClass('hidden', '@min-[2.25rem]:block');
      expect(screen.getByRole('img', { name: 'Reserviert 15:00 bis 17:00' })).toHaveTextContent(
        '15:00',
      );
    });

    it('steht auf der Schraffur auf einer gelben Fläche', () => {
      render(<DayTrack blocks={blocks} readable />);

      expect(
        screen.getByRole('img', { name: 'Reserviert 15:00 bis 17:00' }).firstElementChild,
      ).toHaveClass('bg-reserved-solid', 'text-ink');
    });

    it('hinterlegt den vergangenen Teil des Tages bis jetzt', () => {
      const { container } = render(<DayTrack blocks={[]} now={12 * 60} readable />);

      // 12:00 ist 300 von 900 Minuten nach Tagesbeginn
      expect(container.querySelector('[data-past]')).toHaveStyle({ width: '33.333%' });
    });

    it('hinterlegt nichts vor Tagesbeginn und ohne Uhrzeit', () => {
      const { container, rerender } = render(<DayTrack blocks={[]} now={6 * 60} readable />);
      expect(container.querySelector('[data-past]')).toBeNull();

      rerender(<DayTrack blocks={[]} readable />);
      expect(container.querySelector('[data-past]')).toBeNull();
    });

    it('zeichnet kräftigere Striche zu den geraden Stunden, ohne readable nur die Stunden', () => {
      const { container, rerender } = render(<DayTrack blocks={[]} readable />);
      const track = container.firstChild as HTMLElement;
      expect(track.style.backgroundImage).toContain('var(--line-strong)');

      rerender(<DayTrack blocks={blocks} />);
      expect(track.style.backgroundImage).not.toContain('var(--line-strong)');
      expect(screen.getByRole('img', { name: 'Belegt 10:00 bis 11:30' })).toBeEmptyDOMElement();
    });
  });
});
