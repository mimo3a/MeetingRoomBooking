import { Clock, Eye, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, type Location } from 'react-router-dom';
import { ApiError } from '@/api/client';
import type { Role } from '@/auth/types';
import { useAuth } from '@/auth/useAuth';
import { Wordmark } from '@/components/Wordmark';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Surface } from '@/components/ui/Surface';
import { TextField } from '@/components/ui/TextField';
import { areaFor, canSee } from '@/navigation';

/** Testzugänge aus den Demo-Daten (README). Nur im Entwicklungsbuild oder mit VITE_SHOW_DEMO_USERS=true. */
const demoUsers = [
  { label: 'Admin', email: 'admin@demo.mci.local' },
  { label: 'Mitarbeiterin', email: 'lena@demo.mci.local' },
  { label: 'Studentin', email: 'sara@demo.mci.local' },
];
const DEMO_PASSWORD = 'demo1234';
const showDemoUsers = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_USERS === 'true';

const timeFormat = new Intl.DateTimeFormat('de-AT', { hour: '2-digit', minute: '2-digit' });
const dateFormat = new Intl.DateTimeFormat('de-AT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Aktuelle Uhrzeit, minutengenau. Die Zeit ist das Leitmotiv der App (docs/design/README.md). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/**
 * Ziel nach der Anmeldung: die Seite, von der RequireAuth hergeschickt hat, mit Suche und Anker.
 * Sie kommt nur aus dem Router-State und bleibt ein interner Pfad. Darf die Rolle den Bereich laut
 * Navigation nicht sehen, geht es zu den Räumen statt auf die Sperrseite.
 */
function targetAfterLogin(state: unknown, role: Role): string {
  const from = (state as { from?: Partial<Location> } | null)?.from;
  const pathname = from?.pathname;
  // „//host“ und „/\host“ wären für den Browser eine fremde Adresse.
  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname.includes('\\')
  ) {
    return '/';
  }
  const area = areaFor(pathname);
  if (area && !canSee(area, role)) return '/';
  // Suche und Anker nur so, wie eine echte Adresse sie hat; alles andere könnte den Pfad verlängern.
  const search = typeof from?.search === 'string' && from.search.startsWith('?') ? from.search : '';
  const hash = typeof from?.hash === 'string' && from.hash.startsWith('#') ? from.hash : '';
  return `${pathname}${search}${hash}`;
}

interface FieldErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const { status, user, sessionEnd, login } = useAuth();
  const location = useLocation();
  const now = useNow();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  // Fehler, die kein Feld betreffen (Server, Netz): eine Meldung über den Feldern.
  const [formError, setFormError] = useState<string | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  // Die Meldung liest der Screenreader über role="alert" einmal vor, der Fokus bleibt, wo er war.
  // Ging er mit der gesperrten Schaltfläche verloren, kommt er dorthin zurück.
  useEffect(() => {
    if (formError && document.activeElement === document.body) {
      submitRef.current?.focus({ preventScroll: true });
    }
  }, [formError]);

  if (status === 'authenticated' && user) {
    return <Navigate to={targetAfterLogin(location.state, user.role)} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNoticeDismissed(true);
    setFormError(null);
    const next: FieldErrors = {};
    if (!email.trim()) next.email = 'Gib deine E-Mail-Adresse ein.';
    // Nur Leerzeichen gilt als leer; gesendet wird das Passwort unverändert.
    if (!password.trim()) next.password = 'Gib dein Passwort ein.';
    setErrors(next);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();

    setSubmitting(true);
    try {
      // Nach Erfolg leitet das <Navigate> oben weiter, sobald der Status wechselt.
      await login(email.trim(), password);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setErrors({
          password: 'E-Mail oder Passwort ist falsch. Prüfe beides und versuche es erneut.',
        });
        passwordRef.current?.focus();
      } else if (error instanceof ApiError) {
        setFormError('Die Anmeldung hat gerade nicht geklappt. Versuche es gleich noch einmal.');
      } else {
        setFormError('Keine Verbindung zum Server. Prüfe dein Netz und versuche es erneut.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setErrors({});
    setFormError(null);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-5xl flex-1 content-center gap-6 px-4 py-6 outline-none md:grid-cols-[1fr_minmax(0,26rem)] md:items-center md:gap-16 md:py-10"
      >
        <div className="flex flex-col gap-4 md:gap-6">
          <div className="flex items-center gap-2.5 text-base font-semibold text-ink">
            <Wordmark />
            MCI Raumbuchung
          </div>
          <div>
            <p className="tnum text-display font-semibold text-ink" aria-hidden="true">
              {timeFormat.format(now)}
            </p>
            <p className="mt-2 text-lg text-ink-2">{dateFormat.format(now)}</p>
          </div>
          <p className="hidden max-w-sm text-ink-2 md:block">
            Finde einen freien Raum, buche ihn und checke vor Ort ein.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Surface padding="lg" className="flex flex-col gap-6">
            <h1 className="text-xl font-semibold text-ink">Anmelden</h1>

            {sessionEnd === 'expired' && !noticeDismissed && (
              <Notice role="status" icon={<Clock className="size-4" />}>
                Deine Sitzung ist abgelaufen. Melde dich erneut an.
              </Notice>
            )}

            <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
              {formError && (
                <Notice role="alert" variant="danger">
                  {formError}
                </Notice>
              )}
              <TextField
                ref={emailRef}
                label="E-Mail"
                type="email"
                name="email"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />
              <TextField
                ref={passwordRef}
                label="Passwort"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                trailing={
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden />
                    ) : (
                      <Eye className="size-4" aria-hidden />
                    )}
                  </Button>
                }
              />
              <Button
                ref={submitRef}
                type="submit"
                size="lg"
                fullWidth
                loading={submitting}
                loadingLabel="Anmeldung läuft"
                className="mt-2"
              >
                Anmelden
              </Button>
              <p role="status" className="sr-only">
                {submitting ? 'Anmeldung läuft' : ''}
              </p>
            </form>
          </Surface>

          {/* Hilfe für Entwicklung und Demo: bewusst außerhalb der Karte, damit die nur das Anmelden zeigt */}
          {showDemoUsers && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
              <h2 id="demo-users" className="text-sm text-ink-2">
                Testzugang ausfüllen:
              </h2>
              <ul aria-labelledby="demo-users" className="flex flex-wrap gap-2">
                {demoUsers.map((demo) => (
                  <li key={demo.email}>
                    <Button variant="secondary" size="sm" onClick={() => fillDemo(demo.email)}>
                      {demo.label}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
