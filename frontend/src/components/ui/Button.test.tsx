import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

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
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status', { name: 'Wird angemeldet' })).toBeInTheDocument();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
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
