import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('zeigt Layout mit Skip-Link, Navigation und Startseite', () => {
    renderAt('/');

    expect(screen.getByRole('link', { name: 'Zum Inhalt springen' })).toHaveAttribute(
      'href',
      '#main',
    );
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getByRole('link', { name: 'Räume' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Räume' })).toBeInTheDocument();
  });

  it('zeigt Status nicht nur über Farbe, sondern mit Text', () => {
    renderAt('/');

    const legend = screen.getByRole('list', { name: 'Legende Raumstatus' });
    expect(within(legend).getByText('Frei')).toBeInTheDocument();
    expect(within(legend).getByText('Reserviert')).toBeInTheDocument();
    expect(within(legend).getByText('Belegt')).toBeInTheDocument();
  });

  it('zeigt eine Fehlerseite für unbekannte Pfade', () => {
    renderAt('/gibt-es-nicht');

    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });
});
