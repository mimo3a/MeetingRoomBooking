import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PageTitle, Today } from '@/components/PageTitle';
import { viennaTime } from '@/lib/zone';

describe('PageTitle', () => {
  it('setzt genau eine Hauptüberschrift mit dem Titel', () => {
    render(<PageTitle title="Räume" />);

    const headings = screen.getAllByRole('heading');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toBe(screen.getByRole('heading', { level: 1, name: 'Räume' }));
  });

  it('zeigt Kontextzeile und Randspalte neben der Überschrift', () => {
    render(
      <PageTitle
        title="Verwaltung"
        context="Gebäude, Stockwerke und Räume"
        aside={<button type="button">Gebäude anlegen</button>}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Verwaltung' })).toBeInTheDocument();
    expect(screen.getByText('Gebäude, Stockwerke und Räume')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gebäude anlegen' })).toBeInTheDocument();
    // Die Kontextzeile steht im Dokument vor der Überschrift, so wie man sie liest
    const context = screen.getByText('Gebäude, Stockwerke und Räume');
    const heading = screen.getByRole('heading', { level: 1 });
    expect(context.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('rendert ohne Kontext und Randspalte nur die Überschrift und hält den Platz der Kontextzeile', () => {
    const { container } = render(<PageTitle title="Kein Zugriff" />);

    expect(container).toHaveTextContent(/^Kein Zugriff$/);
    // Ab 768 px eine leere Zeile, damit die Überschrift auf jeder Seite gleich hoch steht
    const placeholder = container.querySelector('p');
    expect(placeholder).toBeEmptyDOMElement();
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(placeholder).toHaveClass('hidden', 'min-h-5', 'md:block');
  });

  it('beschriftet über die id den umgebenden Abschnitt', () => {
    render(
      <section aria-labelledby="stats-heading">
        <PageTitle id="stats-heading" title="Statistik" />
      </section>,
    );

    expect(screen.getByRole('region', { name: 'Statistik' })).toBeInTheDocument();
  });

  // Ohne CSS nur ein Rauchtest: unter md zeigt der Header des Layouts den Titel, die Überschrift
  // bleibt für Screenreader im Dokument und wird ab md in der Schildstimme sichtbar.
  it('blendet die Überschrift unter md nur optisch aus', () => {
    render(<PageTitle title="Räume" />);

    const heading = screen.getByRole('heading', { level: 1, name: 'Räume' });
    expect(heading).toHaveClass('sr-only', 'md:not-sr-only', 'schild');
    expect(heading).not.toHaveAttribute('hidden');
    expect(heading).not.toHaveAttribute('aria-hidden');
  });

  it('liest bei eigener sichtbarer Form den Titel als Ganzes vor', () => {
    render(
      <PageTitle
        title="I-1.04 Meeting"
        heading={
          <span>
            <span>I-1.04</span>
            <span>Meeting</span>
          </span>
        }
      />,
    );

    const heading = screen.getByRole('heading', { level: 1, name: 'I-1.04 Meeting' });
    expect(heading).toHaveTextContent('I-1.04 MeetingI-1.04Meeting');
  });

  it('zeigt mit showOnPhone die Überschrift auch am Handy', () => {
    render(<PageTitle title="I-1.04 Meeting" showOnPhone />);

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).not.toHaveClass('sr-only');
    expect(heading).toHaveClass('schild', 'text-display');
  });

  it('setzt den Rückweg vor die Überschrift', () => {
    render(
      <MemoryRouter>
        <PageTitle
          title="Raumdetails"
          back={{ to: '/?plaetze=8', label: 'Zurück zur Raumliste' }}
        />
      </MemoryRouter>,
    );

    const back = screen.getByRole('link', { name: 'Zurück zur Raumliste' });
    expect(back).toHaveAttribute('href', '/?plaetze=8');
    expect(back.compareDocumentPosition(screen.getByRole('heading', { level: 1 }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});

describe('Today', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('schreibt das heutige Datum aus: Wochentag, Tag, Monat', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(viennaTime(2026, 10, 13, 10, 42));

    const { container } = render(<Today />);

    expect(container).toHaveTextContent(/^Dienstag, 13\. Oktober$/);
  });

  // Eine installierte App bleibt über Nacht offen: das Datum darf nicht bei gestern stehen bleiben
  it('wechselt um Mitternacht und beim Zurückkommen auf das aktuelle Datum', () => {
    vi.useFakeTimers();
    vi.setSystemTime(viennaTime(2026, 10, 13, 23, 59, 30));
    const { container } = render(<Today />);
    expect(container).toHaveTextContent(/^Dienstag, 13\. Oktober$/);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(container).toHaveTextContent(/^Mittwoch, 14\. Oktober$/);

    // Im Standby laufen Timer nicht weiter: beim Zurückkommen stimmt das Datum sofort
    vi.setSystemTime(viennaTime(2026, 10, 16, 8, 15));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(container).toHaveTextContent(/^Freitag, 16\. Oktober$/);
  });
});
