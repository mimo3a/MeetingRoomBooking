import { render, screen } from '@testing-library/react';
import { TextField } from '@/components/ui/TextField';

// Die Tests laden kein CSS (vite.config.ts: `css: false`). Wo unten Klassen geprüft werden, ist das
// nur ein Rauchtest, dass die Regel an der Komponente hängt. Ob sie im Browser wirkt (Fokusrahmen,
// deaktiviert, nur lesbar), zeigt erst der Blick auf /ui.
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
    expect(screen.getByText('Bitte eine gültige E-Mail-Adresse eingeben.')).toBeInTheDocument();
  });

  it('meldet den Fehler ruhig über das Feld, nicht als eigene Warnung', () => {
    render(
      <>
        <TextField label="E-Mail" error="Gib deine E-Mail-Adresse ein." />
        <TextField label="Passwort" error="Gib dein Passwort ein." />
      </>,
    );

    // Zwei Fehler wären sonst zwei Warnungen, die sich beim Vorlesen gegenseitig unterbrechen
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Passwort')).toHaveAccessibleDescription('Gib dein Passwort ein.');
  });

  it('ist ohne Fehler nicht als ungültig markiert', () => {
    render(<TextField label="Name" />);

    const input = screen.getByLabelText('Name');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('setzt bei Pflichtfeldern required, aber kein Sternchen', () => {
    render(<TextField label="Passwort" type="password" required />);

    // Exakter Name: an der Beschriftung hängt nichts außer dem Text selbst.
    expect(screen.getByLabelText('Passwort')).toBeRequired();
    expect(screen.getByText('Passwort')).toHaveTextContent(/^Passwort$/);
    expect(screen.queryByText(/\*/)).not.toBeInTheDocument();
  });

  it('kennzeichnet optionale Felder in der Beschriftung', () => {
    render(<TextField label="Titel" optional />);

    const input = screen.getByLabelText('Titel (optional)');
    expect(input).not.toBeRequired();
    expect(screen.getByText('(optional)')).toHaveClass('text-ink-2');
  });

  it('ist am Handy 48 px und ab 768 px 44 px hoch', () => {
    render(<TextField label="Name" />);

    expect(screen.getByLabelText('Name')).toHaveClass('h-12', 'md:h-11', 'rounded-control');
  });

  it('zeigt „optional“ nicht an einem Pflichtfeld', () => {
    render(<TextField label="Titel" optional required />);

    expect(screen.getByLabelText('Titel')).toBeRequired();
    expect(screen.queryByText('(optional)')).not.toBeInTheDocument();
  });

  it('nutzt den globalen Fokusrahmen und schaltet ihn nicht ab', () => {
    render(<TextField label="Name" />);

    const input = screen.getByLabelText('Name');
    expect(input.className).not.toMatch(/outline-none|ring-/);
    expect(input).toHaveClass('focus-visible:border-focus');
  });

  it('lässt im Fehlerfall den roten Rahmen auch bei Fokus stehen', () => {
    render(<TextField label="Name" error="Gib deinen Namen ein." />);

    const input = screen.getByLabelText('Name');
    expect(input).toHaveClass('border-danger');
    expect(input).not.toHaveClass('focus-visible:border-focus');
  });

  it('hat einen sichtbaren deaktivierten Zustand', () => {
    render(<TextField label="Raum" defaultValue="3.07" disabled />);

    const input = screen.getByLabelText('Raum');
    expect(input).toBeDisabled();
    expect(input).toHaveClass(
      'disabled:cursor-not-allowed',
      'disabled:border-line',
      'disabled:bg-surface-2',
      'disabled:text-ink-3',
    );
  });

  it('hat einen sichtbaren Nur-Lese-Zustand und bleibt fokussierbar', () => {
    render(<TextField label="Raum" defaultValue="3.07" readOnly />);

    const input = screen.getByLabelText('Raum');
    expect(input).toHaveAttribute('readonly');
    expect(input).not.toBeDisabled();
    expect(input).toHaveClass('read-only:bg-surface-2', 'read-only:border-ink-3');
    input.focus();
    expect(input).toHaveFocus();
  });
});
