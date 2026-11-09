import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { CloudOff, ScrollText } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { fetchAdminRooms } from '@/api/admin';
import { deviceEventKeys, fetchDeviceEvents } from '@/api/devices';
import { AdminSection } from '@/admin/AdminSection';
import { DeviceEventTable } from '@/admin/DeviceEventTable';
import { entryCount, logRoomGroups, logRoomParam, uniqueEvents } from '@/admin/deviceEvents';
import { adminRoomsKey } from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SelectField } from '@/components/ui/SelectField';
import { Skeleton } from '@/components/ui/Skeleton';
import { loadErrorText } from '@/lib/loadError';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMinuteClock } from '@/lib/useMinuteClock';

/** So viele Einträge lädt „Mehr laden“ auf einmal (Standard der API). */
export const LOG_PAGE_SIZE = 20;

/** Wie der Simulator und die übrigen Listen mit Live-Daten (CLAUDE.md: Polling 10–30 s). */
const POLL_INTERVAL_MS = 10_000;

const LIST_HEADING_ID = 'device-log-list-heading';

/**
 * Verwaltung → „Ereignislog“ (`/verwaltung/ereignislog`, nur Admin, INT-38): alles, was Tür, Licht
 * und Lüftung und das Türsystem getan haben (`GET /admin/devices/events`), neueste zuerst. Filter
 * „Raum“ mit allen Räumen mit Zugangsart „Digital“ (Wahl in der Adresse `?raum=`, ohne Wahl alle
 * Räume, dann mit Spalte „Raum“). Spalten Zeit, Gerät, Aktion, Auslöser in derselben Tabelle wie
 * im Türsystem-Simulator. Geblättert wird mit „Mehr laden“ (je 20, die API blättert nach Seiten);
 * danach steht der Fokus auf dem ersten neuen Eintrag. Alle 10 s und beim Zurückkommen neu.
 */
export function DeviceEventsPage() {
  const now = useMinuteClock();
  const [params, updateParams] = useLatestSearchParams();
  const legendId = useId();
  const firstNew = useRef<HTMLTableCellElement>(null);
  const focusFirstNew = useRef(false);
  const [firstNewId, setFirstNewId] = useState<number | undefined>();

  const rooms = useQuery({ queryKey: adminRoomsKey, queryFn: fetchAdminRooms });
  const groups = rooms.data ? logRoomGroups(rooms.data) : [];
  const roomId = logRoomParam(params.get('raum'));
  const option = groups
    .flatMap((group) => group.options)
    .find((candidate) => candidate.value === roomId);
  // Solange die Räume laden, noch keine Ersatz-Wahl; scheitert das Laden, steht der Raum trotzdem da
  const roomKnown = roomId === null || option !== undefined || rooms.isPending;

  const log = useInfiniteQuery({
    queryKey: deviceEventKeys.log(roomId),
    queryFn: ({ pageParam }) =>
      fetchDeviceEvents({ room: roomId ?? undefined, page: pageParam, size: LOG_PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });

  const events = log.data ? uniqueEvents(log.data.pages) : [];
  const total = log.data?.pages[0]?.totalElements ?? 0;
  // Ein Raum aus einem Link, der nicht (mehr) digital ist: sein Name, sonst ein ehrlicher Ersatz
  const linked = rooms.data?.find((room) => room.id === roomId);
  const roomName = option?.label ?? linked?.name ?? events[0]?.roomName ?? 'Raum aus dem Link';
  const caption =
    roomId === null
      ? 'Ereignislog aller Räume, neueste zuerst'
      : `Ereignislog von ${roomName}, neueste zuerst`;

  // Nach „Mehr laden“ der erste neue Eintrag, sobald er gezeichnet ist
  useEffect(() => {
    if (!focusFirstNew.current || firstNewId === undefined) return;
    focusFirstNew.current = false;
    firstNew.current?.focus();
  }, [firstNewId, events.length]);

  function chooseRoom(value: string) {
    setFirstNewId(undefined);
    updateParams(
      (current) => {
        if (value) current.set('raum', value);
        else current.delete('raum');
        return current;
      },
      { replace: true },
    );
  }

  async function loadMore() {
    if (log.isFetchingNextPage) return;
    const known = new Set(events.map((event) => event.id));
    const result = await log.fetchNextPage();
    const added = uniqueEvents(result.data?.pages ?? []).find((event) => !known.has(event.id));
    if (!added) return;
    focusFirstNew.current = true;
    setFirstNewId(added.id);
  }

  return (
    <AdminSection id="device-log-heading" title="Ereignislog" context="Geräte und Türsystem">
      <div className="flex flex-col gap-8 md:gap-10">
        <form
          role="search"
          aria-label="Ereignislog filtern"
          onSubmit={(event) => event.preventDefault()}
          className="flex max-w-88 flex-col gap-1.5"
        >
          <SelectField
            label="Raum"
            value={roomId === null ? '' : String(roomId)}
            onChange={(event) => chooseRoom(event.target.value)}
            aria-describedby={legendId}
          >
            <option value="">Alle Räume</option>
            {!roomKnown && <option value={String(roomId)}>{roomName}</option>}
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((candidate) => (
                  <option key={candidate.value} value={String(candidate.value)}>
                    {candidate.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>
          <p id={legendId} className="text-meta text-ink-2">
            Geräte und Türsystem haben nur Räume mit Zugangsart „Digital“.
          </p>
        </form>

        <section aria-labelledby={LIST_HEADING_ID} className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-1">
            <h2 id={LIST_HEADING_ID} className="schild text-2xl">
              Einträge
            </h2>
            {log.data && (
              <p className="tnum text-sm text-ink-2">
                {entryCount(total)}
                {roomId !== null && (
                  <>
                    {' in '}
                    <bdi>{roomName}</bdi>
                  </>
                )}
                , neueste zuerst
              </p>
            )}
          </div>
          <p className="pb-3 text-sm text-ink-2">
            Auslöser: System nach der Buchungslage, Person von Hand (Lüftung, PIN an der Tür), Gerät
            bei einer abweichenden Rückmeldung.
          </p>

          {log.isError && log.data && (
            <p role="alert" className="mb-3 text-sm text-ink-2">
              Aktualisierung fehlgeschlagen. Das Log zeigt den letzten bekannten Stand.
            </p>
          )}

          {log.isPending && (
            <>
              <p role="status" className="sr-only">
                Ereignislog wird geladen
              </p>
              <div className="flex flex-col gap-3 border-t border-line pt-3">
                {Array.from({ length: 5 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            </>
          )}

          {log.isError && !log.data && (
            <EmptyState
              headingLevel={3}
              icon={<CloudOff className="size-6" />}
              title="Ereignislog konnte nicht geladen werden"
              description={loadErrorText(log.error)}
              action={
                <Button variant="secondary" onClick={() => log.refetch()}>
                  Erneut laden
                </Button>
              }
            />
          )}

          {log.data && events.length === 0 && (
            <EmptyState
              headingLevel={3}
              icon={<ScrollText className="size-6" />}
              title="Noch keine Ereignisse"
              description={
                roomId === null
                  ? 'Hier steht, was Türsystem und Geräte tun: PIN übergeben, Tür entriegelt, Licht an, Lüftung von Hand aus.'
                  : 'In diesem Raum hat sich an Türsystem und Geräten noch nichts getan. Das ändert sich mit der ersten Buchung.'
              }
            />
          )}

          {events.length > 0 && (
            <DeviceEventTable
              ref={firstNew}
              events={events}
              now={now}
              showRoom={roomId === null}
              firstNewId={firstNewId}
              caption={caption}
            />
          )}

          {log.hasNextPage && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-4">
              <Button
                variant="secondary"
                loading={log.isFetchingNextPage}
                loadingLabel="Weitere Einträge werden geladen"
                onClick={() => void loadMore()}
              >
                Mehr laden
              </Button>
              <p className="tnum text-label text-ink-2">
                {events.length} von {total} geladen
              </p>
            </div>
          )}
        </section>
      </div>
    </AdminSection>
  );
}
