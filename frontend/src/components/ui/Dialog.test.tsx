import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Sheet } from '@/components/ui/Sheet';

// Die Tests laden kein CSS (vite.config.ts: `css: false`): geprüft wird nur, dass die Regel am
// Element hängt. Dass ein langer Name im Browser wirklich umbricht, prüft e2e/long-names.spec.ts.
const longName = 'Hochleistungsvideokonferenzanlagemitdeckenmikrofon';

describe('Dialog und Sheet mit langen Namen', () => {
  it('bricht im Dialog lange Wörter im Titel und im Inhalt um', () => {
    render(
      <Dialog
        open
        onOpenChange={() => {}}
        title={`Tag „${longName}“ löschen?`}
        actions={<Button>Löschen</Button>}
      >
        <p>{longName}</p>
      </Dialog>,
    );

    expect(screen.getByRole('alertdialog')).toHaveClass('wrap-anywhere');
  });

  it('bricht im Sheet lange Wörter in Titel und Beschreibung um', () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Gebäude bearbeiten" description={longName}>
        <p>Inhalt</p>
      </Sheet>,
    );

    expect(screen.getByText(longName).parentElement).toHaveClass('min-w-0', 'wrap-anywhere');
  });
});

describe('Dialog und Sheet im Kontrastmodus', () => {
  // Im Kontrastmodus (forced-colors) fällt der Schatten weg und die Fläche hat die Farbe der Seite;
  // ohne Rahmen war ein Dialog nicht vom Sheet darunter zu trennen (Bug INT-71). Im Browser prüft
  // es e2e/forced-colors.spec.ts.
  it('gibt dem Dialog dort einen Rahmen', () => {
    render(
      <Dialog
        open
        onOpenChange={() => {}}
        title="Änderungen verwerfen?"
        actions={<Button>Ok</Button>}
      />,
    );

    expect(screen.getByRole('alertdialog')).toHaveClass('forced-colors:border');
  });

  it('gibt dem Sheet dort einen Rahmen', () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Raum buchen">
        <p>Inhalt</p>
      </Sheet>,
    );

    expect(screen.getByRole('dialog', { name: 'Raum buchen' })).toHaveClass('forced-colors:border');
  });
});

describe('Dialog ohne Beschreibung', () => {
  it('sagt den Titel nur einmal an (Bug INT-73)', () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Stornieren?" actions={<Button>Ok</Button>} />,
    );

    const dialog = screen.getByRole('alertdialog', { name: 'Stornieren?' });
    expect(dialog).not.toHaveAttribute('aria-describedby');
    expect(dialog).toHaveAccessibleDescription('');
  });
});

/** Ein Dialog wie „Änderungen verwerfen?“: ohne Radix-Auslöser, der Fokus geht zurück ins Feld. */
function AskBeforeLeaving() {
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={field} aria-label="Adresse" />
      <button type="button" onClick={() => setOpen(true)}>
        Schließen
      </button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Änderungen verwerfen?"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          field.current?.focus();
        }}
        actions={<Button onClick={() => setOpen(false)}>Weiter bearbeiten</Button>}
      />
    </>
  );
}

describe('Dialog beim Schließen', () => {
  it('Tab gleich nach Escape geht vom Fokusziel aus weiter, nicht verloren (Bug INT-75)', async () => {
    // Vorher setzte der Dialog den Fokus erst nach dem Ausblenden ins Feld; ein Tab in dieser Zeit
    // ging verloren, der Fokus stand danach wieder im Feld statt dahinter
    const user = userEvent.setup();
    render(<AskBeforeLeaving />);
    await user.click(screen.getByRole('button', { name: 'Schließen' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Weiter bearbeiten' })).toHaveFocus(),
    );

    await user.keyboard('{Escape}');
    expect(dialog).toBeInTheDocument(); // blendet noch aus
    await user.keyboard('{Tab}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Schließen' })).toHaveFocus();
  });
});
