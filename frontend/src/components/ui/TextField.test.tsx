import { render, screen } from '@testing-library/react';
import { TextField } from '@/components/ui/TextField';

describe('TextField', () => {
  it('verknüpft Beschriftung, Hinweis und Fehler mit dem Feld', () => {
    render(
      <TextField
        label="E-Mail"
        type="email"
        hint="Deine MCI-Adresse"
        error="Bitte eine gültige E-Mail-Adresse eingeben."
      />,
    );

    const input = screen.getByLabelText('E-Mail');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Deine MCI-Adresse Bitte eine gültige E-Mail-Adresse eingeben.',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bitte eine gültige E-Mail-Adresse eingeben.',
    );
  });

  it('ist ohne Fehler nicht als ungültig markiert', () => {
    render(<TextField label="Name" />);

    const input = screen.getByLabelText('Name');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('kennzeichnet Pflichtfelder', () => {
    render(<TextField label="Passwort" type="password" required />);

    expect(screen.getByLabelText(/Passwort/)).toBeRequired();
  });
});
