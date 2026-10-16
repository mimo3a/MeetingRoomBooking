import { render, screen } from '@testing-library/react';
import { EmptyState } from '@/components/ui/EmptyState';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Wo unten Klassen geprüft werden, ist das
// nur ein Rauchtest, dass die Regel an der Komponente hängt.
describe('EmptyState', () => {
  it('zeigt Titel als Überschrift, Text und die eine Handlung', () => {
    render(
      <EmptyState
        title="Noch keine Buchungen"
        description="Such dir einen freien Raum aus, die Buchung erscheint dann hier."
        action={<a href="/">Räume ansehen</a>}
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Noch keine Buchungen' })).toBeVisible();
    expect(screen.getByText(/Such dir einen freien Raum aus/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Räume ansehen' })).toBeInTheDocument();
  });

  it('steht linksbündig und zeigt das Icon schlicht, ohne Kachel', () => {
    const { container } = render(
      <EmptyState icon={<svg data-testid="icon" />} title="Dieser Bereich ist für Admins" />,
    );

    expect(container.firstChild).toHaveClass('items-start', 'text-left');
    expect((container.firstChild as HTMLElement).className).not.toMatch(/center/);
    const iconBox = screen.getByTestId('icon').parentElement;
    expect(iconBox).toHaveAttribute('aria-hidden', 'true');
    expect(iconBox).toHaveClass('text-ink-2');
    expect(iconBox?.className).not.toMatch(/(^|\s)(bg-|rounded-|size-)/);
  });

  it('nimmt in einem Abschnitt mit h2 die Ebene darunter', () => {
    render(
      <section aria-labelledby="liste">
        <h2 id="liste">Alle Tags</h2>
        <EmptyState headingLevel={3} title="Noch keine Tags" />
      </section>,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Noch keine Tags' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Noch keine Tags' })).toBeNull();
  });

  it('kommt ohne Icon, Text und Handlung aus', () => {
    const { container } = render(<EmptyState title="Keine Räume gefunden" />);

    expect(screen.getByRole('heading', { name: 'Keine Räume gefunden' })).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden]')).not.toBeInTheDocument();
    expect(container.querySelector('p')).not.toBeInTheDocument();
  });
});
