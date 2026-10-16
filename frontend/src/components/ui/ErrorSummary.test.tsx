import { render, screen } from '@testing-library/react';
import { ErrorSummary } from '@/components/ui/ErrorSummary';

describe('ErrorSummary', () => {
  it('nennt ab zwei Fehlern die Zahl, höflich als Status', () => {
    render(<ErrorSummary count={3} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      '3 Fehler im Formular, der Fokus steht auf dem ersten.',
    );
  });

  it('bleibt bei einem Fehler leer, steht aber schon im Dokument', () => {
    const { rerender } = render(<ErrorSummary count={1} />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    rerender(<ErrorSummary count={0} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
