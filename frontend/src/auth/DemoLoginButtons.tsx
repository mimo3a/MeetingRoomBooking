import { ChevronRight } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import {
  DEMO_ACCOUNTS,
  demoPassphraseHash,
  isUnlockedToday,
  passphraseMatches,
  rememberUnlock,
  type DemoAccount,
  type DemoGroup,
} from '@/auth/demoLogins';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { cn } from '@/lib/cn';

interface DemoLoginButtonsProps {
  /** Meldet mit dem Konto an; Fehler zeigt die Anmeldeseite wie bei der normalen Anmeldung. */
  onLogin: (account: DemoAccount) => Promise<void>;
  /** Während einer Anmeldung sind alle Buttons gesperrt. */
  busy: boolean;
}

/** Monogramm je Rollengruppe (INT-104): gleiche Rechte, gleiche Farbe; der Text nennt die Rolle. */
const MONOGRAM: Record<DemoGroup, string> = {
  staff: 'bg-accent-soft text-accent',
  student: 'border border-line-strong bg-surface text-ink',
  admin: 'bg-ink text-canvas',
};

/**
 * Schnell-Login mit den Demo-Konten (INT-102, Gestaltung INT-104). Eine Liste, eine Zeile je Konto:
 * Monogramm, Name und darunter, was man mit dem Konto ausprobieren kann. Ist ein Zugangspasswort
 * eingerichtet, fragt der erste Klick am Tag es in einem Dialog ab.
 */
export function DemoLoginButtons({ onLogin, busy }: DemoLoginButtonsProps) {
  const hash = demoPassphraseHash();
  const [pending, setPending] = useState<DemoAccount | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  /** Konto, mit dem gerade angemeldet wird: dort dreht sich der Spinner statt des Winkels */
  const [chosen, setChosen] = useState<string | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  function choose(account: DemoAccount, button: HTMLButtonElement) {
    if (!hash || isUnlockedToday()) {
      setChosen(account.email);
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
    setChosen(account.email);
    await onLogin(account);
  }

  return (
    <section
      aria-labelledby="demo-logins-heading"
      className="flex flex-col gap-4 border-t border-line pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="demo-logins-heading" className="text-lg leading-7 font-semibold text-ink">
          Mit Testkonto anmelden
        </h2>
        <p className="text-sm text-ink-2">
          Ein Tipp genügt. Alle Konten haben Beispielbuchungen, trag bitte nur erfundene Daten ein.
        </p>
      </div>
      <ul className="divide-y divide-line rounded-card border border-line bg-surface">
        {DEMO_ACCOUNTS.map((account) => {
          const loading = busy && chosen === account.email;
          return (
            <li key={account.email} className="first:*:rounded-t-card last:*:rounded-b-card">
              {/* Sichtbarer Text = Name des Buttons (WCAG 2.5.3), davor nur für Screenreader „Anmelden als“ */}
              <button
                type="button"
                disabled={busy}
                aria-busy={loading || undefined}
                onClick={(event) => choose(account, event.currentTarget)}
                className={cn(
                  'flex min-h-16 w-full cursor-pointer items-center gap-3 px-3 py-3 text-left',
                  'transition-[background-color] duration-fast ease-out-strong [-webkit-tap-highlight-color:transparent]',
                  'hover:bg-surface-2 active:bg-surface-2 focus-visible:outline-offset-[-3px]',
                  'disabled:cursor-not-allowed',
                  busy && !loading && 'opacity-60',
                  loading && 'cursor-progress bg-surface-2',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-control text-base font-semibold',
                    MONOGRAM[account.group],
                  )}
                >
                  {account.name.charAt(0)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base leading-6 font-semibold text-ink">
                    <span className="sr-only">Anmelden als</span> {account.name}
                    <span className="sr-only">,</span>
                  </span>{' '}
                  <span className="text-sm text-ink-2">{account.hint}</span>
                </span>
                {loading ? (
                  <Spinner size={20} className="text-accent" />
                ) : (
                  <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                )}
              </button>
            </li>
          );
        })}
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
