import { render, screen } from '@testing-library/react';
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
