import { Clock, Eye, EyeOff } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, type Location } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { DemoLoginButtons } from '@/auth/DemoLoginButtons';
import { DEMO_PASSWORD, demoLoginsEnabled, type DemoAccount } from '@/auth/demoLogins';
import type { Role } from '@/auth/types';
import { useAuth } from '@/auth/useAuth';
import { Brand, BrandLine } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { ErrorSummary } from '@/components/ui/ErrorSummary';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { dateFormat, timeFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { wallClock } from '@/lib/zone';
import { areaFor, canSee } from '@/navigation';

// Tageslinie von 07 bis 22 Uhr, dieselbe Skala wie die Zeitleiste der Räume. Die drei Abschnitte
// sind ein Bild für einen Tag mit Buchungen, keine echten Daten: [von, bis] in Minuten seit Mitternacht.
const DAY_START = 7 * 60;
const DAY_END = 22 * 60;
const daySegments: ReadonlyArray<readonly [from: number, to: number]> = [
  [480, 570],
  [690, 750],
  [840, 990],
];
const dayShare = (minutes: number) => `${((minutes / (DAY_END - DAY_START)) * 100).toFixed(3)}%`;

/** Die einzige Grafik der Seite, rein dekorativ. Der Strich „Jetzt“ wandert mit der Wiener Uhrzeit. */
function DayLine({ now }: { now: Date }) {
  const { hour, minute } = wallClock(now);
  const minutes = hour * 60 + minute;
  return (
    <div aria-hidden="true" className="relative h-1.5 bg-on-accent/20">
      {daySegments.map(([from, to]) => (
        <span
          key={from}
          className="absolute inset-y-0 bg-on-accent"
          style={{ left: dayShare(from - DAY_START), width: dayShare(to - from) }}
        />
      ))}
      {minutes >= DAY_START && minutes <= DAY_END && (
        <span
          data-now=""
          className="absolute -inset-y-2 w-0.5 -translate-x-1/2 bg-on-accent"
          style={{ left: dayShare(minutes - DAY_START) }}
        />
      )}
    </div>
  );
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
  // Die Zeit ist das Leitmotiv der App (docs/design/README.md)
  const now = useMinuteClock();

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

  if (status === 'authenticated' && user) {
    return <Navigate to={targetAfterLogin(location.state, user.role)} replace />;
  }

  /** Schnell-Login (INT-102): dieselbe Anmeldung wie das Formular, Fehler als Meldung über den Feldern. */
  async function loginAsDemo(account: DemoAccount) {
    setNoticeDismissed(true);
    setFormError(null);
    setErrors({});
    setSubmitting(true);
    try {
      await login(account.email, DEMO_PASSWORD);
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? 'Die Anmeldung hat gerade nicht geklappt. Versuche es gleich noch einmal.'
          : 'Keine Verbindung zum Server. Prüfe dein Netz und versuche es erneut.',
      );
    } finally {
      setSubmitting(false);
    }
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

  return (
    <div className="flex min-h-dvh flex-col bg-canvas pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <BrandLine />

      {/* Wie bisher liegt die ganze Seite in <main>; der blaue Block ist keine eigene Landmarke.
          Bis 1023 px eine Spalte (Handy und Tablet), ab 1024 px zwei. */}
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col outline-none lg:grid lg:grid-cols-2"
      >
        {/* In einer Spalte richtet sich der blaue Block nach der Bildschirmhöhe (svh: kein Sprung,
            wenn die Adressleiste beim Scrollen verschwindet): rund 200 px bei 640 px Höhe, 300 px
            bei 844 px. So bleiben bei 360 × 640 beide Felder und „Anmelden“ ohne Scrollen sichtbar.
            Der Fokusrahmen wäre in MCI-Blau auf dem Block unsichtbar: hier ist er weiß. */}
        <div className="flex min-h-[clamp(12.5rem,calc(49svh_-_7.1rem),18.75rem)] flex-col justify-between gap-4 bg-accent px-4 py-[clamp(1rem,2.85svh,1.5rem)] text-on-accent [--focus:var(--on-accent)] md:px-6 lg:min-h-0 lg:justify-start lg:gap-12 lg:p-16">
          <Brand inverted />
          <div className="contents lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:gap-10">
            <div className="flex flex-col gap-2">
              <p
                className="schild -ml-1 text-[length:clamp(4.5rem,11.4svh,6rem)] lg:-ml-1.5 lg:text-[10rem]"
                aria-hidden="true"
              >
                {timeFormat.format(now)}
              </p>
              <p className="text-lg leading-6 font-medium lg:text-xl lg:leading-[1.3]">
                {dateFormat.format(now)}
              </p>
            </div>
            <DayLine now={now} />
          </div>
          <p className="hidden text-lg leading-normal lg:block">
            Finde einen freien Raum, buche ihn und checke vor Ort ein.
          </p>
        </div>

        <div className="flex flex-1 flex-col md:p-6 lg:justify-center lg:p-16">
          <div className="flex w-full flex-1 flex-col md:max-w-[25rem] md:flex-none md:gap-8">
            <div className="flex flex-col gap-8 px-4 py-6 md:p-0">
              <div className="flex flex-col gap-4">
                <h1 className="schild text-[2rem] text-ink md:text-4xl">Anmelden</h1>

                {sessionEnd === 'expired' && !noticeDismissed && (
                  <Notice role="status" icon={<Clock className="size-4.5" />}>
                    Deine Sitzung ist abgelaufen. Melde dich erneut an.
                  </Notice>
                )}
              </div>

              <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8">
                <div className="flex flex-col gap-6">
                  {/* Eine Meldung ohne Feld liest der Screenreader über role="alert" einmal vor;
                      der Fokus bleibt auf „Anmelden“ (die Schaltfläche bleibt beim Laden
                      fokussierbar). Fehler an Feldern hängen still am Feld, der Fokus springt hin. */}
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
                          <EyeOff className="size-5 text-ink-2" aria-hidden />
                        ) : (
                          <Eye className="size-5 text-ink-2" aria-hidden />
                        )}
                      </Button>
                    }
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  loadingLabel="Anmeldung läuft"
                >
                  Anmelden
                </Button>
                <p role="status" className="sr-only">
                  {submitting ? 'Anmeldung läuft' : ''}
                </p>
                <ErrorSummary count={Object.keys(errors).length} />
              </form>

              {demoLoginsEnabled() && <DemoLoginButtons onLogin={loginAsDemo} busy={submitting} />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
