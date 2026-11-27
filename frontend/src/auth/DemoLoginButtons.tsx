import { useRef, useState, type FormEvent } from 'react';
import {
  DEMO_ACCOUNTS,
  demoPassphraseHash,
  isUnlockedToday,
  passphraseMatches,
  rememberUnlock,
  type DemoAccount,
} from '@/auth/demoLogins';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextField } from '@/components/ui/TextField';

interface DemoLoginButtonsProps {
  /** Meldet mit dem Konto an; Fehler zeigt die Anmeldeseite wie bei der normalen Anmeldung. */
  onLogin: (account: DemoAccount) => Promise<void>;
  /** Während einer Anmeldung sind alle Buttons gesperrt. */
  busy: boolean;
}

/**
 * Schnell-Login mit den Demo-Konten (INT-102). Ein Button je Konto; ist ein Zugangspasswort
 * eingerichtet, fragt der erste Klick am Tag es in einem Dialog ab.
 */
export function DemoLoginButtons({ onLogin, busy }: DemoLoginButtonsProps) {
  const hash = demoPassphraseHash();
  const [pending, setPending] = useState<DemoAccount | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  function choose(account: DemoAccount, button: HTMLButtonElement) {
    if (!hash || isUnlockedToday()) {
      void onLogin(account);
      return;
    }
    triggerRef.current = button;
    setPassphrase('');
    setError(null);
    setPending(account);
  }

  async function confirm(event?: FormEvent) {
    event?.preventDefault();
    if (!pending) return;
    if (!passphrase.trim()) {
      setError('Gib das Zugangspasswort ein.');
      fieldRef.current?.focus();
      return;
    }
    setChecking(true);
    const ok = await passphraseMatches(passphrase, hash);
    setChecking(false);
    if (!ok) {
      setError('Das Zugangspasswort stimmt nicht.');
      fieldRef.current?.focus();
      return;
    }
    rememberUnlock();
    const account = pending;
    setPending(null);
    await onLogin(account);
  }

  return (
    <section aria-labelledby="demo-logins-heading" className="flex flex-col gap-3">
      <h2 id="demo-logins-heading" className="text-base font-semibold text-ink">
        Schnell anmelden (Demo)
      </h2>
      <p className="text-meta text-ink-2">Testkonten mit Beispieldaten. Nur Testdaten eintragen.</p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.email}>
            {/* Sichtbarer Text = Name des Buttons (WCAG 2.5.3), davor nur für Screenreader „Anmelden als“ */}
            <Button
              variant="secondary"
              fullWidth
              wrap
              disabled={busy}
              onClick={(event) => choose(account, event.currentTarget)}
            >
              <span className="flex flex-col items-start leading-tight">
                <span>
                  <span className="sr-only">Anmelden als</span> {account.name}
                </span>{' '}
                <span className="text-meta font-normal text-ink-2">{account.role}</span>
              </span>
            </Button>
          </li>
        ))}
      </ul>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title="Zugangspasswort"
        description="Einmal pro Tag auf diesem Gerät, danach melden die Buttons direkt an."
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPending(null)}>
              Abbrechen
            </Button>
            <Button onClick={() => void confirm()} loading={checking} loadingLabel="Wird geprüft">
              {pending ? `Als ${pending.name} anmelden` : 'Anmelden'}
            </Button>
          </>
        }
      >
        <form noValidate onSubmit={(event) => void confirm(event)}>
          <TextField
            ref={fieldRef}
            label="Zugangspasswort"
            type="password"
            name="demo-passphrase"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={passphrase}
            onChange={(event) => {
              setPassphrase(event.target.value);
              setError(null);
            }}
            error={error ?? undefined}
          />
        </form>
      </Dialog>
    </section>
  );
}
