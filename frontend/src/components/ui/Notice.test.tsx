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
});
