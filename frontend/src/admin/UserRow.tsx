import { Ban } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AdminUser } from '@/api/users';
import { userIds } from '@/admin/users';
import { roleLabel } from '@/auth/types';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';

/**
 * Spalten einer Zeile: am Handy gestapelt (Person, darunter Rolle und Status, dann die Aktionen),
 * am Tablet links Person mit Rolle und Status, rechts die Aktionen, ab 1024 px vier Spalten wie
 * die Köpfe darüber (`UserListHeader`). Rolle und Status stehen in einem Behälter, der sich ab
 * 1024 px auflöst (`contents`), damit sie dort eigene Spalten sind.
 */
const rowGrid =
  'grid grid-cols-1 items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_9.5rem_8.5rem_16.5rem]';

/** Spaltenköpfe ab 1024 px, nur fürs Auge: jede Angabe der Zeile sagt selbst, was sie ist. */
export function UserListHeader() {
  return (
    <div
      aria-hidden="true"
      className={cn('hidden pb-2 text-meta font-medium text-ink-2 lg:grid', rowGrid)}
    >
      <span>Name und E-Mail</span>
      <span>Rolle</span>
      <span>Status</span>
      <span />
    </div>
  );
}

/**
 * Ein Konto: Name, E-Mail, ein Link zu seinen Buchungen, Rolle, Status und rechts „Bearbeiten“
 * und „Deaktivieren“ bzw. „Aktivieren“. Das eigene Konto ist markiert und hat kein Deaktivieren
 * (das Backend lehnt es ab, 409 `OWN_ACCOUNT`). Die Namen der Schaltflächen nennen die Person,
 * damit Screenreader in der Liste wissen, welche Zeile gemeint ist.
 */
export function UserRow({
  user,
  own,
  onEdit,
  onToggleActive,
}: {
  user: AdminUser;
  own: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
}) {
  return (
    <li className={cn('border-t border-line py-3 wrap-anywhere', rowGrid)}>
      <div className="min-w-0 md:col-start-1 md:row-start-1">
        <h3 className={cn('text-base font-semibold', user.active ? 'text-ink' : 'text-ink-2')}>
          <bdi>{user.name}</bdi>
          {/* Das Leerzeichen trennt Name und Hinweis auch im Namen der Überschrift */}
          {own && ' '}
          {own && <span className="ml-1 text-meta font-medium text-ink-2">Dein Konto</span>}
        </h3>
        <p className="text-meta text-ink-2">
          <bdi>{user.email}</bdi>
        </p>
        <Link
          to={`/verwaltung/buchungen?person=${user.id}`}
          state={{ personName: user.name }}
          aria-label={`Buchungen von ${user.name}`}
          className="hit-44 text-meta font-medium text-accent underline underline-offset-[0.15em] hover:text-accent-hover"
        >
          Buchungen
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label md:col-start-1 md:row-start-2 lg:contents">
        <p className="text-ink lg:col-start-2 lg:row-start-1">
          <span className="sr-only">Rolle: </span>
          {roleLabel[user.role]}
        </p>
        <p className="lg:col-start-3 lg:row-start-1">
          <span className="sr-only">Status: </span>
          {user.active ? (
            <span className="text-ink">Aktiv</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-ink-2">
              <Ban className="size-4 shrink-0" aria-hidden />
              Deaktiviert
            </span>
          )}
        </p>
      </div>

      {/* Bei großer Schrift am Handy stehen die Schaltflächen untereinander, jede volle Breite;
          ihre Beschriftung bricht zwischen den Wörtern um, statt die Seite seitlich scrollen zu
          lassen (bei 320 px und 150 % Schrift vorher 101 px). `wrap-normal`: Das `wrap-anywhere`
          der Zeile machte sie sonst schmal genug für eine Zeile, mit „Deaktivie|ren“. Innenabstand
          höchstens 6,25 % der Fensterbreite (wie die Ränder der Sheets): Bei 320 px und 200 % lief
          „Deaktivieren“ (187 px) sonst 13 px in den rechten Innenabstand und stand schief */}
      <div className="flex flex-wrap gap-2 wrap-normal md:col-start-2 md:row-span-2 md:row-start-1 lg:col-start-4 lg:row-span-1 lg:justify-end">
        <Button
          id={userIds.edit(user.id)}
          variant="secondary"
          wrap
          aria-label={`${user.name} bearbeiten`}
          onClick={onEdit}
          className="flex-1 px-[min(1.25rem,6.25vw)]! md:flex-none"
        >
          Bearbeiten
        </Button>
        {!own &&
          (user.active ? (
            <Button
              id={userIds.status(user.id)}
              variant="danger"
              aria-label={`${user.name} deaktivieren`}
              wrap
              onClick={onToggleActive}
              className="flex-1 px-[min(1.25rem,6.25vw)]! md:w-32 md:flex-none"
            >
              Deaktivieren
            </Button>
          ) : (
            <Button
              id={userIds.status(user.id)}
              variant="secondary"
              aria-label={`${user.name} aktivieren`}
              wrap
              onClick={onToggleActive}
              className="flex-1 px-[min(1.25rem,6.25vw)]! md:w-32 md:flex-none"
            >
              Aktivieren
            </Button>
          ))}
        {/* Hält die Spalte gleich breit, damit „Bearbeiten“ in jeder Zeile an derselben Stelle steht */}
        {own && <span aria-hidden="true" className="hidden shrink-0 md:block md:w-32" />}
      </div>
    </li>
  );
}

/** Platzhalter in der Form einer Zeile, solange die Liste zum ersten Mal lädt. */
export function UserRowSkeleton() {
  return (
    <li aria-hidden="true" className={cn('border-t border-line py-3', rowGrid)}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-3.5 w-52" />
      </div>
      <Skeleton className="h-4 w-28 md:col-start-1 md:row-start-2 lg:col-start-2 lg:row-start-1" />
      <Skeleton className="hidden h-4 w-16 lg:block" />
      <Skeleton className="h-11 w-full md:col-start-2 md:row-span-2 md:row-start-1 md:w-60 lg:col-start-4 lg:row-span-1 lg:justify-self-end" />
    </li>
  );
}
