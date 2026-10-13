import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, type Location } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/useAuth';
import { Wordmark } from '@/components/Wordmark';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/ui/Surface';
import { TextField } from '@/components/ui/TextField';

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

interface FieldErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? '/';
  const now = useNow();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  if (status === 'authenticated') {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: FieldErrors = {};
    if (!email.trim()) next.email = 'Gib deine E-Mail-Adresse ein.';
    if (!password) next.password = 'Gib dein Passwort ein.';
    setErrors(next);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 401
          ? 'E-Mail oder Passwort ist falsch. Prüfe beides und versuche es erneut.'
          : 'Der Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.';
      setErrors({ password: message });
      passwordRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setErrors({});
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <main
        id="main"
        className="mx-auto grid w-full max-w-5xl flex-1 content-center gap-10 px-4 py-10 md:grid-cols-[1fr_minmax(0,26rem)] md:items-center md:gap-16"
      >
        <div className="flex flex-col gap-6">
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
          <p className="max-w-sm text-ink-2">
            Finde einen freien Raum, buche ihn und checke vor Ort ein.
          </p>
        </div>

        <Surface padding="lg" className="flex flex-col gap-6">
          <h1 className="text-xl font-semibold text-ink">Anmelden</h1>

          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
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
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              trailing={
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-9 px-0"
                  aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                  aria-pressed={showPassword}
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
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              loadingLabel="Wird angemeldet"
              className="mt-2"
            >
              Anmelden
            </Button>
          </form>

          {showDemoUsers && (
            <div className="border-t border-line pt-5">
              <h2 className="text-sm font-medium text-ink">Testzugänge</h2>
              <p className="mt-1 text-sm text-ink-2">
                Füllt E-Mail und Passwort aus den Demo-Daten aus.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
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
        </Surface>
      </main>
    </div>
  );
}
