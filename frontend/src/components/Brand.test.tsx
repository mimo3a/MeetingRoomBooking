import { render, screen } from '@testing-library/react';
import { Brand, BrandLine } from '@/components/Brand';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Wo unten Klassen geprüft werden, ist das
// nur ein Rauchtest, dass die Regel an der Komponente hängt; ob die Farben stimmen, zeigt der Browser.
function markOf(container: HTMLElement) {
  const mark = container.querySelector('svg');
  return { mark, line: mark?.querySelector('path'), dot: mark?.querySelector('circle') };
}

describe('Brand', () => {
  it('zeigt das Zeichen und den Schriftzug „MCI Raumbuchung“', () => {
    const { container } = render(<Brand />);

    expect(container).toHaveTextContent('MCI Raumbuchung');
    expect(screen.getByText('MCI')).toHaveClass('schild');
    const { mark, line, dot } = markOf(container);
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    // Das M als blaue Linie, der Punkt im MCI-Orange
    expect(line).toHaveClass('stroke-accent');
    expect(dot).toHaveClass('fill-brand');
  });

  it('kehrt mit `inverted` für blauen Grund um: weiße Linie, weiße Schrift, der Punkt bleibt orange', () => {
    const { container } = render(<Brand inverted />);

    expect(container.firstElementChild).toHaveClass('text-on-accent');
    expect(container.firstElementChild).not.toHaveClass('text-ink');
    const { line, dot } = markOf(container);
    expect(line).toHaveClass('stroke-on-accent');
    expect(dot).toHaveClass('fill-brand');
  });

  it('zeigt mit `compact` nur das Zeichen', () => {
    const { container } = render(<Brand compact />);

    expect(container).toHaveTextContent('');
    expect(screen.queryByText('MCI')).not.toBeInTheDocument();
    expect(screen.queryByText('Raumbuchung')).not.toBeInTheDocument();
    expect(markOf(container).mark).toBeInTheDocument();
  });

  it('gibt einem Link, der sie umschließt, den Namen „MCI Raumbuchung“', () => {
    render(
      <a href="/">
        <Brand />
      </a>,
    );

    expect(screen.getByRole('link', { name: 'MCI Raumbuchung' })).toBeInTheDocument();
  });

  it('blendet mit `responsive` den Schriftzug stufenweise ein: ab md „MCI“, ab lg „Raumbuchung“', () => {
    render(<Brand responsive />);

    expect(screen.getByText('MCI')).toHaveClass('hidden', 'md:inline');
    expect(screen.getByText('Raumbuchung')).toHaveClass('hidden', 'lg:inline');
  });

  it('blendet ohne `responsive` nichts aus', () => {
    render(<Brand />);

    expect(screen.getByText('MCI')).not.toHaveClass('hidden');
    expect(screen.getByText('Raumbuchung')).not.toHaveClass('hidden');
  });

  // Bei stark vergrößerter Schrift am Handy bricht der Schriftzug um, statt die Seite zu verbreitern
  it('darf umbrechen', () => {
    const { container } = render(<Brand />);

    expect(container.firstElementChild).toHaveClass('flex-wrap');
  });
});

describe('BrandLine', () => {
  it('ist Schmuck in der Markenfarbe, 3 px hoch über die Variable', () => {
    const { container } = render(<BrandLine />);

    const line = container.firstElementChild;
    expect(line).toHaveAttribute('aria-hidden', 'true');
    expect(line).toHaveClass('bg-brand', 'h-[var(--brand-line)]');
    expect(line).toBeEmptyDOMElement();
  });
});
