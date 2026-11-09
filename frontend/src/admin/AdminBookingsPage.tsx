import { useQuery } from '@tanstack/react-query';
import { CalendarSearch, CloudOff, X } from 'lucide-react';
import { useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchAdminRooms } from '@/api/admin';
import { bookingKeys, fetchAdminBookings, type AdminBooking } from '@/api/bookings';
import { AdminBookingRow, AdminBookingRowSkeleton } from '@/admin/AdminBookingRow';
import { AdminSection } from '@/admin/AdminSection';
import {
  adminBookingFilter,
  isDefaultSearch,
  readAdminBookingSearch,
  roomOptionGroups,
} from '@/admin/adminBookingSearch';
import { adminRoomsKey } from '@/admin/tags';
import { useAuth } from '@/auth/useAuth';
import { BookingActionDialog } from '@/booking/BookingActionDialog';
import { useBookingActions } from '@/booking/useBookingActions';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { loadErrorText } from '@/lib/loadError';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { isoDate } from '@/lib/zone';

/** So oft wie die übrigen Listen mit Live-Daten (CLAUDE.md: Polling 10–30 s). */
const POLL_INTERVAL_MS = 15_000;
const LIST_HEADING_ID = 'admin-bookings-list-heading';

/** Router-State beim Filtern nach Person: ihr Name für die Anzeige, nicht in der Adresse. */
interface PersonState {
  personName?: string;
}

function bookingCount(count: number): string {
  return count === 1 ? '1 Buchung' : `${count} Buchungen`;
}

/**
 * Verwaltung → „Alle Buchungen“ (`/verwaltung/buchungen`, nur Admin): alle Buchungen aus
 * `GET /admin/bookings`, nach Beginn aufsteigend, seitenweise. Filter genau wie die API: Raum
 * (Auswahl aus allen Räumen der Verwaltung, auch deaktivierte), Zeitraum (Tage in Wien, ohne Angabe
 * ab heute) und Person (per ID; gewählt über den Namen in einer Zeile, weil es noch keine
 * Nutzerliste gibt). Alle Filter und die Seite stehen in der Adresse. Stornieren mit Rückfrage wie
 * unter „Meine Buchungen“ (`useBookingActions`), danach laden Listen, Raumsuche, Timelines und
 * Türanzeigen neu.
 */
export function AdminBookingsPage() {
  const now = useMinuteClock();
  const { user: me } = useAuth();
  const today = isoDate(now);
  const [params, updateParams] = useLatestSearchParams();
  const { state } = useLocation();
  const search = readAdminBookingSearch(params, today);
  const query = adminBookingFilter(search);
  const filter = 'filter' in query ? query.filter : null;
  const listHeading = useRef<HTMLHeadingElement>(null);

  const rooms = useQuery({ queryKey: adminRoomsKey, queryFn: fetchAdminRooms });
  const bookings = useQuery({
    queryKey: bookingKeys.admin(filter ?? {}),
    queryFn: () => fetchAdminBookings(filter ?? {}),
    enabled: filter !== null,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
    // Beim Blättern und Filtern bleibt die alte Seite stehen, bis die neue da ist
    placeholderData: (previous) => previous,
  });

  const actions = useBookingActions({
    now,
    fallbackFocus: () => listHeading.current,
  });

  /** Ändert Filter in der Adresse; jede Änderung außer dem Blättern beginnt wieder bei Seite 1. */
  function change(values: Record<string, string | null>, keepPage = false, personName?: string) {
    updateParams(
      (current) => {
        for (const [name, value] of Object.entries(values)) {
          if (value === null) current.delete(name);
          else current.set(name, value);
        }
        if (!keepPage) current.delete('seite');
        return current;
      },
      { replace: true, state: personName ? ({ personName } satisfies PersonState) : state },
    );
  }

  function goToPage(page: number) {
    change({ seite: page > 0 ? String(page + 1) : null }, true);
    listHeading.current?.focus({ preventScroll: true });
    listHeading.current?.scrollIntoView?.({ block: 'start' });
  }

  /**
   * Person wählen bzw. wieder alle zeigen: Die Schaltfläche verschwindet dabei (gefiltert sind die
   * Namen keine Schaltflächen mehr, „Alle Personen zeigen“ steht nur im Filter). Der Fokus geht
   * deshalb wie beim Blättern auf die Überschrift der Liste, statt auf `body` zu fallen.
   */
  function choosePerson(chosen: AdminBooking | null) {
    change({ person: chosen ? String(chosen.userId) : null }, false, chosen?.userName ?? undefined);
    listHeading.current?.focus({ preventScroll: true });
  }

  const page = bookings.data;
  const list = page?.content ?? [];
  const personName =
    (state as PersonState | null)?.personName ??
    list.find((booking) => booking.userId === search.user)?.userName ??
    undefined;
  const groups = rooms.data ? roomOptionGroups(rooms.data) : [];
  const roomKnown =
    search.room === undefined ||
    groups.some((group) => group.options.some((option) => option.value === search.room));

  // Die eigene Buchung des Admins fragt wie unter „Meine Buchungen“, ohne „gebucht von“ ihm selbst
  function askCancel(booking: AdminBooking) {
    const own = me !== null && booking.userId === me.id;
    actions.ask('cancel', { ...booking, owner: own ? undefined : booking.userName });
  }

  return (
    <AdminSection
      id="admin-bookings-heading"
      title="Alle Buchungen"
      context="Buchungen aller Personen"
    >
      <div className="flex flex-col gap-8 md:gap-10">
        <form
          role="search"
          aria-label="Buchungen filtern"
          onSubmit={(event) => event.preventDefault()}
          className="flex flex-col gap-4"
        >
          {/* Am Handy eine Spalte, die schmaler als die längste Raumauswahl sein darf: sonst gab die
              Auswahl bei 320 px und 200 % Schrift die Breite vor, 37 px seitlich (INT-46) */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,22rem)_minmax(0,12rem)_minmax(0,12rem)_auto] lg:items-start">
            <SelectField
              label="Raum"
              value={search.room === undefined ? '' : String(search.room)}
              onChange={(event) => change({ raum: event.target.value || null })}
              className="md:col-span-2 lg:col-span-1"
            >
              <option value="">Alle Räume</option>
              {!roomKnown && <option value={String(search.room)}>Raum aus dem Link</option>}
              {groups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={String(option.value)}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
            <TextField
              label="Von"
              type="date"
              value={search.fromDay}
              onChange={(event) => change({ von: event.target.value })}
              hint={search.fromDay ? undefined : 'Leer: auch alle früheren Buchungen.'}
            />
            <TextField
              label="Bis"
              type="date"
              value={search.toDay}
              min={search.fromDay || undefined}
              onChange={(event) => change({ bis: event.target.value || null })}
              error={'error' in query ? query.error : undefined}
            />
            {!isDefaultSearch(search, today) && (
              // `wrap`: bei 320 px und 200 % Schrift sonst 31 px über dem Rand (INT-46)
              <Button
                variant="ghost"
                wrap
                className="self-start lg:mt-6.5"
                onClick={() => {
                  change({ raum: null, person: null, von: null, bis: null });
                  listHeading.current?.focus({ preventScroll: true });
                }}
              >
                Filter zurücksetzen
              </Button>
            )}
          </div>
          {search.user !== undefined ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="text-label text-ink">
                Nur Buchungen von{' '}
                <span className="font-semibold">
                  <bdi>{personName ?? 'einer Person'}</bdi>
                </span>
              </p>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<X className="size-4" aria-hidden />}
                onClick={() => choosePerson(null)}
              >
                Alle Personen zeigen
              </Button>
            </div>
          ) : (
            <p className="text-sm text-ink-2">
              Nach einer Person filtern: Wähle ihren Namen in einer Buchung.
            </p>
          )}
        </form>

        <section aria-labelledby={LIST_HEADING_ID}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3">
            {/* Fokusziel nach dem Blättern und nach dem Stornieren, nur per Skript erreichbar */}
            <h2 id={LIST_HEADING_ID} ref={listHeading} tabIndex={-1} className="schild text-2xl">
              Buchungen
            </h2>
            {/* Ohne gültigen Zeitraum keine Zahl: Sie gehörte zur vorigen Abfrage */}
            {filter && page && (
              <p className="tnum text-sm text-ink-2" role="status">
                {bookingCount(page.totalElements)}
              </p>
            )}
          </div>

          {bookings.isError && page && (
            <p role="alert" className="mb-3 text-sm text-ink-2">
              Aktualisierung fehlgeschlagen. Die Liste zeigt den letzten bekannten Stand.
            </p>
          )}

          {filter && bookings.isPending && (
            <>
              <p role="status" className="sr-only">
                Buchungen werden geladen
              </p>
              <ul className="border-b border-line">
                {Array.from({ length: 4 }, (_, index) => (
                  <AdminBookingRowSkeleton key={index} />
                ))}
              </ul>
            </>
          )}

          {!filter && (
            <EmptyState
              headingLevel={3}
              icon={<CalendarSearch className="size-6" />}
              title="Zeitraum passt nicht"
              description="Der letzte Tag liegt vor dem ersten. Ändere „Von“ oder „Bis“."
            />
          )}

          {filter && !page && bookings.isError && (
            <EmptyState
              headingLevel={3}
              icon={<CloudOff className="size-6" />}
              title="Buchungen konnten nicht geladen werden"
              description={loadErrorText(bookings.error)}
              action={
                <Button variant="secondary" onClick={() => bookings.refetch()}>
                  Erneut laden
                </Button>
              }
            />
          )}

          {filter && page && list.length === 0 && (
            <EmptyState
              headingLevel={3}
              icon={<CalendarSearch className="size-6" />}
              title={page.totalElements > 0 ? 'Diese Seite ist leer' : 'Keine Buchungen gefunden'}
              description={
                page.totalElements > 0
                  ? 'Inzwischen gibt es weniger Buchungen. Geh zurück zur ersten Seite.'
                  : 'Für diese Filter gibt es keine Buchungen. Ändere Raum, Zeitraum oder Person.'
              }
              action={
                page.totalElements > 0 ? (
                  <Button variant="secondary" onClick={() => goToPage(0)}>
                    Zur ersten Seite
                  </Button>
                ) : undefined
              }
            />
          )}

          {filter && list.length > 0 && (
            <ul className="border-b border-line">
              {list.map((booking) => (
                <AdminBookingRow
                  key={booking.id}
                  booking={booking}
                  now={now}
                  onCancel={askCancel}
                  onPerson={
                    search.user === undefined && booking.userId !== null ? choosePerson : undefined
                  }
                />
              ))}
            </ul>
          )}

          {filter && page && page.totalPages > 1 && (
            <nav aria-label="Seiten" className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-4">
              {/* `wrap`: Bei 320 px und 200 % Schrift ragte „Vorherige Seite“ 18 px über den Rand */}
              <Button
                variant="secondary"
                wrap
                disabled={page.page === 0}
                onClick={() => goToPage(page.page - 1)}
              >
                Vorherige Seite
              </Button>
              <p className="tnum text-label text-ink-2">
                Seite {page.page + 1} von {page.totalPages}
              </p>
              <Button
                variant="secondary"
                wrap
                disabled={page.page + 1 >= page.totalPages}
                onClick={() => goToPage(page.page + 1)}
              >
                Nächste Seite
              </Button>
            </nav>
          )}
        </section>
      </div>

      <BookingActionDialog {...actions.dialog} />
    </AdminSection>
  );
}
