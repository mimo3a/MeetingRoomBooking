import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CloudOff, DoorClosed, DoorOpen, FlaskConical, ScrollText } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminRooms, fieldError } from '@/api/admin';
import { refreshAfterBookingChange } from '@/api/bookings';
import {
  deviceEventKeys,
  DOOR_LOG_SIZE,
  enterDoorPin,
  fetchRoomDeviceEvents,
  type DeviceEvent,
} from '@/api/doorSimulator';
import { AdminSection } from '@/admin/AdminSection';
import {
  deviceEventText,
  DOOR_PIN_LENGTH,
  doorRoomGroups,
  eventTime,
  openedOutcome,
  pinError,
  rejectedOutcome,
  type DoorOutcome,
} from '@/admin/doorSimulator';
import { adminRoomsKey } from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { SelectField } from '@/components/ui/SelectField';
import { Skeleton } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { TextField } from '@/components/ui/TextField';
import { loadErrorText } from '@/lib/loadError';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMinuteClock } from '@/lib/useMinuteClock';

/** Wie die übrigen Listen mit Live-Daten (CLAUDE.md: Polling 10–30 s); Geräte melden sich nach dem Check-in. */
const POLL_INTERVAL_MS = 10_000;

/**
 * Verwaltung → „Türsystem-Simulator“ (`/verwaltung/tuersystem`, nur Admin, INT-36): Raum wählen,
 * PIN eingeben, „An Tür eingeben“. Das Backend prüft den PIN wie ein echtes Türsystem und checkt
 * im Fenster mit Quelle „an der Tür“ ein (`POST /admin/simulator/door-entry`); das Ergebnis steht
 * ruhig unter der Schaltfläche (eine Live-Region, kein Toast). Daneben das Ereignislog des Raums
 * (`GET /admin/devices/events`, die letzten 20, neueste zuerst). Titel, Kontextzeile und Hinweis
 * sagen deutlich, dass es eine Simulation ist. Der gewählte Raum steht in der Adresse (`?raum=`);
 * ohne Wahl gilt der erste Raum mit Türsystem.
 */
export function DoorSimulatorPage() {
  const now = useMinuteClock();
  const queryClient = useQueryClient();
  const [params, updateParams] = useLatestSearchParams();
  const doorHeadingId = useId();
  const logHeadingId = useId();
  const roomHintId = useId();
  const pinRef = useRef<HTMLInputElement>(null);
  // Sperre gegen doppeltes Enter: `isPending` kommt erst mit dem nächsten Zeichnen an
  const sending = useRef(false);
  const [pin, setPin] = useState('');
  const [pinMessage, setPinMessage] = useState<string | undefined>();
  const [outcome, setOutcome] = useState<{ roomId: number; outcome: DoorOutcome } | null>(null);

  const rooms = useQuery({ queryKey: adminRoomsKey, queryFn: fetchAdminRooms });
  const groups = rooms.data ? doorRoomGroups(rooms.data) : [];
  const options = groups.flatMap((group) => group.options);
  const requested = Number(params.get('raum'));
  const roomId = options.some((option) => option.value === requested)
    ? requested
    : options[0]?.value;
  const roomName = options.find((option) => option.value === roomId)?.label ?? '';

  const events = useQuery({
    queryKey: deviceEventKeys.room(roomId ?? 0),
    queryFn: () => fetchRoomDeviceEvents(roomId!),
    enabled: roomId !== undefined,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });

  const entry = useMutation({
    mutationFn: ({ room, value }: { room: number; value: string }) => enterDoorPin(room, value),
    onSettled: (_data, _error, { room }) => {
      sending.current = false;
      // Auch abgelehnte Eingaben stehen im Log
      void queryClient.invalidateQueries({ queryKey: deviceEventKeys.room(room) });
    },
    onSuccess: (result, { room }) => {
      setOutcome({ roomId: room, outcome: openedOutcome(result, new Date()) });
      // Status des Raums, „Alle Buchungen“ und Türanzeigen zeigen jetzt „eingecheckt“
      refreshAfterBookingChange(queryClient);
    },
    onError: (error, { room }) => {
      const message = fieldError(error, 'pin');
      if (message) {
        setOutcome(null);
        setPinMessage(message);
        pinRef.current?.focus();
        return;
      }
      setOutcome({ roomId: room, outcome: rejectedOutcome(error) });
    },
  });

  function chooseRoom(value: string) {
    updateParams(
      (current) => {
        current.set('raum', value);
        return current;
      },
      { replace: true },
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current || roomId === undefined) return;
    const message = pinError(pin);
    setPinMessage(message);
    if (message) {
      setOutcome(null);
      pinRef.current?.focus();
      return;
    }
    sending.current = true;
    // Die Region leert sich bis zur Antwort: Eine Live-Region sagt nur Änderungen an, ein gleiches
    // Ergebnis (zweimal falscher PIN) bliebe sonst stumm, und das alte stünde während des Sendens da
    setOutcome(null);
    entry.mutate({ room: roomId, value: pin.trim() });
  }

  // Das Ergebnis gehört zur Tür, an der eingegeben wurde
  const shown = outcome && outcome.roomId === roomId ? outcome.outcome : null;
  const log = events.data?.content ?? [];

  return (
    <AdminSection
      id="door-simulator-heading"
      title="Türsystem-Simulator"
      context="Simulation ohne echtes Türsystem"
    >
      <div className="flex flex-col gap-8 md:gap-10">
        <Notice icon={<FlaskConical className="size-4.5" />} className="max-w-3xl">
          <strong className="font-semibold">Simulation.</strong> Hier ist kein echtes Türsystem
          angebunden. „An Tür eingeben“ tut so, als hätte jemand den PIN am Tastenfeld der Tür
          eingegeben, und löst denselben Check-in aus, den ein echtes Türsystem melden würde.
        </Notice>

        {rooms.isPending && (
          <>
            <p role="status" className="sr-only">
              Räume werden geladen
            </p>
            <Skeleton className="h-72 w-full max-w-88" />
          </>
        )}

        {rooms.isError && (
          <EmptyState
            icon={<CloudOff className="size-6" />}
            title="Räume konnten nicht geladen werden"
            description={loadErrorText(rooms.error)}
            action={
              <Button variant="secondary" onClick={() => rooms.refetch()}>
                Erneut laden
              </Button>
            }
          />
        )}

        {rooms.data && roomId === undefined && (
          <EmptyState
            icon={<DoorClosed className="size-6" />}
            title="Kein Raum mit Türsystem"
            description="Den Simulator gibt es nur für Räume mit Zugangsart „Digital“. Stell die Zugangsart eines Raums unter „Gebäude & Räume“ um."
            action={
              <Button variant="secondary" asChild wrap>
                <Link to="/verwaltung">Zu Gebäude & Räume</Link>
              </Button>
            }
          />
        )}

        {roomId !== undefined && (
          // Am Handy eine Spalte, nie breiter als die Seite: Sonst gibt bei großer Schrift „An Tür
          // eingeben“ die Breite vor (ohne `wrap` 320 px und 150 %: 32 px seitlich; mit `wrap` bei
          // 200 % noch das Wort „eingeben“ samt Innenabständen)
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
            <Surface padding="lg">
              <section aria-labelledby={doorHeadingId} className="flex flex-col gap-4">
                <h2 id={doorHeadingId} className="schild text-2xl">
                  An der Tür
                </h2>
                <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <SelectField
                      label="Raum"
                      value={String(roomId)}
                      onChange={(event) => chooseRoom(event.target.value)}
                      aria-describedby={roomHintId}
                    >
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
                    <p id={roomHintId} className="text-meta text-ink-2">
                      Nur Räume mit Zugangsart „Digital“ haben ein Türsystem.
                    </p>
                  </div>
                  <TextField
                    ref={pinRef}
                    label="PIN"
                    value={pin}
                    onChange={(event) => {
                      setPin(event.target.value);
                      if (pinMessage) setPinMessage(undefined);
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={DOOR_PIN_LENGTH}
                    hint={`${DOOR_PIN_LENGTH} Ziffern, wie die buchende Person sie unter „Meine Buchungen“ sieht.`}
                    error={pinMessage}
                  />
                  {/* `wrap`: Bei großer Schrift am Handy bricht die Beschriftung um, statt aus der
                      Schaltfläche und über den Rand zu ragen (320 px und 150 %: 26 px hinaus) */}
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    wrap
                    loading={entry.isPending}
                    loadingLabel="PIN wird eingegeben"
                  >
                    An Tür eingeben
                  </Button>
                </form>
                {/* Steht immer im Dokument, damit das Ergebnis jeder Eingabe vorgelesen wird */}
                <div role="status" aria-label="Ergebnis an der Tür">
                  {shown && <OutcomeView outcome={shown} />}
                </div>
              </section>
            </Surface>

            <section aria-labelledby={logHeadingId} className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3">
                <h2 id={logHeadingId} className="schild text-2xl">
                  Ereignislog
                </h2>
                <p className="text-sm text-ink-2">
                  Die letzten {DOOR_LOG_SIZE} Einträge von <bdi>{roomName}</bdi>, neueste zuerst
                </p>
              </div>

              {events.isError && events.data && (
                <p role="alert" className="mb-3 text-sm text-ink-2">
                  Aktualisierung fehlgeschlagen. Das Log zeigt den letzten bekannten Stand.
                </p>
              )}

              {events.isPending && (
                <>
                  <p role="status" className="sr-only">
                    Ereignislog wird geladen
                  </p>
                  <div className="flex flex-col gap-3 border-t border-line pt-3">
                    {Array.from({ length: 4 }, (_, index) => (
                      <Skeleton key={index} className="h-6 w-full" />
                    ))}
                  </div>
                </>
              )}

              {events.isError && !events.data && (
                <EmptyState
                  headingLevel={3}
                  icon={<CloudOff className="size-6" />}
                  title="Ereignislog konnte nicht geladen werden"
                  description={loadErrorText(events.error)}
                  action={
                    <Button variant="secondary" onClick={() => events.refetch()}>
                      Erneut laden
                    </Button>
                  }
                />
              )}

              {events.data && log.length === 0 && (
                <EmptyState
                  headingLevel={3}
                  icon={<ScrollText className="size-6" />}
                  title="Noch keine Ereignisse"
                  description="Hier stehen die Vorgänge am Türsystem und an den Geräten des Raums, etwa PIN übergeben, PIN eingegeben, Tür entriegelt oder Licht an."
                />
              )}

              {log.length > 0 && <EventTable events={log} roomName={roomName} now={now} />}
            </section>
          </div>
        )}
      </div>
    </AdminSection>
  );
}

/** Ergebnis der letzten Eingabe: Zeichen (Tür offen oder zu), Überschrift, ein Satz. */
function OutcomeView({ outcome }: { outcome: DoorOutcome }) {
  const Icon = outcome.opened ? DoorOpen : DoorClosed;
  return (
    <div className="flex items-start gap-3 border-t border-line pt-4 wrap-anywhere">
      <Icon
        className={outcome.opened ? 'size-6 shrink-0 text-free' : 'size-6 shrink-0 text-danger'}
        aria-hidden
      />
      <div className="min-w-0">
        <p className="font-semibold text-ink">{outcome.title}</p>
        <p className="tnum mt-0.5 text-label text-ink-2">{outcome.text}</p>
      </div>
    </div>
  );
}

/** Das Log als Tabelle: Zeit, Vorgang, Ergebnis. Am Handy steht ein anderer Tag über der Uhrzeit. */
function EventTable({
  events,
  roomName,
  now,
}: {
  events: DeviceEvent[];
  roomName: string;
  now: Date;
}) {
  return (
    <table className="w-full border-b border-line text-left">
      <caption className="sr-only">
        Ereignislog von {roomName}, die letzten {DOOR_LOG_SIZE} Einträge, neueste zuerst
      </caption>
      <thead>
        <tr className="border-t border-line text-sm text-ink-2">
          {/* Feste Breiten für Zeit und Ergebnis, damit die Spalten beim Nachladen nicht springen */}
          <th scope="col" className="w-26 py-2 pr-4 font-medium md:w-32">
            Zeit
          </th>
          <th scope="col" className="py-2 pr-4 font-medium">
            Vorgang
          </th>
          <th scope="col" className="w-28 py-2 font-medium md:w-36">
            Ergebnis
          </th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => {
          const text = deviceEventText(event);
          const at = eventTime(new Date(event.at), now);
          return (
            <tr key={event.id} className="border-t border-line align-top">
              <td className="tnum py-3 pr-4 text-label whitespace-nowrap text-ink-2">
                <time dateTime={event.at}>
                  {at.day && <span className="block">{at.day}</span>}
                  {at.time}
                </time>
              </td>
              <td className="py-3 pr-4 wrap-anywhere text-ink">{text.action}</td>
              <td className="py-3 font-medium text-ink">{text.result}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
