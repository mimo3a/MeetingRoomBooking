import { LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LocationSection } from '@/account/LocationSection';
import { PasswordForm } from '@/account/PasswordForm';
import { roleLabel } from '@/auth/types';
import { useAuth } from '@/auth/useAuth';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';

/**
 * Eigenes Konto (`/konto`, alle Angemeldeten, INT-14): Name, E-Mail und Rolle zum Lesen, der
 * simulierte Standort mit „Standort ändern“ (INT-29) und das Passwort ändern. „Abmelden“ steht hier
 * in der Randspalte des Titels (am Handy darunter), nicht im Header: Dort war neben Standort, Glocke
 * und Konto kein Platz mehr (Vorschlag, CLAUDE.md „Offene Fragen“). Erreichbar über Name und Rolle
 * im Header (am Handy und Tablet das Zeichen mit der Person); in der Navigation steht es nicht.
 * Name, E-Mail und Rolle ändert die Verwaltung.
 */
export function AccountPage() {
  const { user, updateSession, logout } = useAuth();
  if (!user) return null;

  return (
    <section aria-labelledby="account-heading">
      <PageTitle
        id="account-heading"
        title="Konto"
        context="Deine Angaben, dein Standort und dein Passwort"
        aside={
          // Dasselbe Abmelden wie früher im Header: Token, Standort und Cache weg, dann /login.
          // `wrap` und der Innenabstand höchstens 6,25 % der Breite (wie die Ränder der Sheets):
          // Bei 320 px und 200 % Schrift war „Abmelden“ sonst 287 px breit und ragte 31 px über die
          // Spalte (256 px) bis an den Rand des Bildschirms
          <Button
            variant="secondary"
            wrap
            className="px-[min(1.25rem,6.25vw)]!"
            leadingIcon={<LogOut className="size-5" aria-hidden />}
            onClick={logout}
          >
            Abmelden
          </Button>
        }
      />
      <div className="flex max-w-3xl flex-col gap-10 pt-6 md:pt-8">
        <section aria-labelledby="account-details-heading">
          <h2 id="account-details-heading" className="schild pb-3 text-2xl">
            Angaben
          </h2>
          <dl className="border-b border-line">
            {[
              ['Name', user.name],
              ['E-Mail', user.email],
              ['Rolle', roleLabel[user.role]],
            ].map(([term, value]) => (
              <div
                key={term}
                className="grid items-baseline gap-x-6 gap-y-0.5 border-t border-line py-3 sm:grid-cols-[8rem_minmax(0,1fr)]"
              >
                <dt className="text-sm font-medium text-ink-2">{term}</dt>
                <dd className="text-base wrap-anywhere text-ink">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-ink-2">
            {user.role === 'ADMIN' ? (
              <>
                Name und E-Mail änderst du in der Verwaltung unter{' '}
                <Link to="/verwaltung/nutzer">Nutzer</Link>. Deine Rolle kann nur ein anderer Admin
                ändern.
              </>
            ) : (
              'Name, E-Mail und Rolle ändert die Verwaltung. Stimmt etwas nicht, sag dort Bescheid.'
            )}
          </p>
        </section>

        <LocationSection />

        <section aria-labelledby="account-password-heading">
          <h2 id="account-password-heading" className="schild pb-1 text-2xl">
            Passwort ändern
          </h2>
          <p className="max-w-prose pb-5 text-sm text-ink-2">
            Danach bist du auf allen anderen Geräten abgemeldet. Hier bleibst du angemeldet.
          </p>
          <PasswordForm user={user} onChanged={updateSession} />
        </section>
      </div>
    </section>
  );
}
