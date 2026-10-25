import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Notice } from '@/components/ui/Notice';

describe('Notice', () => {
  it('gibt die Rolle der aufrufenden Stelle weiter und versteckt das Icon vor Screenreadern', () => {
    render(
      <Notice role="alert" variant="danger">
        Die Anmeldung hat gerade nicht geklappt.
      </Notice>,
    );

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent('Die Anmeldung hat gerade nicht geklappt.');
    expect(notice.querySelector('svg')?.parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('hat ohne Rolle keine Live-Region, damit ruhige Hinweise nicht vorgelesen werden müssen', () => {
    render(<Notice>Nur zur Info.</Notice>);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('Nur zur Info.')).toBeInTheDocument();
  });

  // Die Tests laden kein CSS; die Klassen zeigen nur, dass die Regel an der Komponente hängt.
  it('liegt als ruhige Fläche ohne Rahmen da, das Icon gedämpft', () => {
    render(<Notice role="status">Deine Sitzung ist abgelaufen.</Notice>);

    const notice = screen.getByRole('status');
    expect(notice).toHaveClass('bg-surface-2', 'rounded-card', 'text-ink');
    expect(notice.className).not.toMatch(/(^|\s)border/);
    expect(notice.querySelector('svg')?.parentElement).toHaveClass('text-ink-2');
  });

  it('zeigt einen Fehler mit rotem Icon auf getönter Fläche, der Text bleibt in ink', () => {
    render(
      <Notice role="alert" variant="danger">
        Keine Verbindung zum Server.
      </Notice>,
    );

    const notice = screen.getByRole('alert');
    expect(notice).toHaveClass('bg-danger-soft', 'text-ink');
    expect(notice).not.toHaveClass('text-danger');
    expect(notice.querySelector('svg')?.parentElement).toHaveClass('text-danger');
  });

  it('nimmt ein eigenes Icon statt des Standard-Icons', () => {
    render(<Notice icon={<svg data-testid="eigenes-icon" />}>Du bist im MCI I.</Notice>);

    expect(screen.getByTestId('eigenes-icon').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(
      screen.getByText('Du bist im MCI I.').parentElement?.querySelectorAll('svg'),
    ).toHaveLength(1);
  });
});
