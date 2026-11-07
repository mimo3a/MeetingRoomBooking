import { Link } from 'react-router-dom';
import { PasswordForm } from '@/account/PasswordForm';
import { roleLabel } from '@/auth/types';
import { useAuth } from '@/auth/useAuth';
import { PageTitle } from '@/components/PageTitle';

/**
 * Eigenes Konto (`/konto`, alle Angemeldeten, INT-14): Name, E-Mail und Rolle zum Lesen, darunter
 * das Passwort ändern. Erreichbar über Name und Rolle im Header (am Handy und Tablet das Zeichen
 * mit der Person); in der Navigation steht es nicht. Name, E-Mail und Rolle ändert die Verwaltung.
 */
export function AccountPage() {
  const { user, updateSession } = useAuth();
  if (!user) return null;

  return (
    <section aria-labelledby="account-heading">
      <PageTitle id="account-heading" title="Konto" context="Deine Angaben und dein Passwort" />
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
