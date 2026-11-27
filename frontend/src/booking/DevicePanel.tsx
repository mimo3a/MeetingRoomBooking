import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CircleAlert,
  DoorClosedLocked,
  DoorOpen,
  Fan,
  Info,
  Lightbulb,
  LightbulbOff,
  type LucideIcon,
} from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { refreshAfterBookingChange, type MyBooking } from '@/api/bookings';
import {
  deviceKeys,
  fetchRoomDevices,
  isOverridable,
  switchDevice,
  type Device,
  type DeviceState,
  type RoomDevices,
  type SwitchableDevice,
} from '@/api/devices';
import type { AccessType } from '@/api/rooms';
import {
  bookingChangedMeanwhile,
  deviceName,
  devicePollInterval,
  noDevicesText,
  ROOM_HIDDEN_TEXT,
  roomHidden,
  stateDetail,
  stateOf,
  stateWord,
  switchFailure,
  switchHint,
} from '@/booking/deviceState';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { cn } from '@/lib/cn';
import { loadErrorText } from '@/lib/loadError';

/**
 * Geräte zur laufenden eingecheckten Buchung, auf der Karte „Aktuell“ in „Meine Buchungen“
 * (INT-38). In einem Raum mit Zugangsart „Digital“ das Panel mit Tür, Licht und Lüftung, je mit
 * Zeichen und Wort, Licht (INT-101) und Lüftung als Schalter. Bei Schlüsselbox und offenem Raum
 * gibt es keine Steuerung, dort steht stattdessen ein Hinweis zur Zugangsart. Eine Gruppe mit
 * Namen, keine Landmarke: Es können zwei Buchungen gleichzeitig laufen.
 */
export function BookingDevices({ booking }: { booking: MyBooking }) {
  const headingId = useId();
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-2 border-t border-line pt-4"
    >
      <p id={headingId} className="text-sm text-ink-2">
        Geräte im Raum
      </p>
      {booking.access.type === 'DIGITAL' ? (
        <DevicePanel
          roomId={booking.roomId}
          checkedInAt={booking.checkedInAt ? new Date(booking.checkedInAt) : null}
        />
      ) : (
        <NoDevices type={booking.access.type} />
      )}
    </div>
  );
}

/** Hinweis statt Panel: welche Zugangsart der Raum hat und dass Licht und Lüftung von Hand gehen. */
function NoDevices({ type }: { type: AccessType }) {
  const { title, text } = noDevicesText(type);
  return (
    <p className="flex items-start gap-2.5 text-label text-ink-2 wrap-anywhere">
      <Info className="mt-0.5 size-4.5 shrink-0 text-ink" aria-hidden />
      <span className="min-w-0">
        <span className="font-semibold text-ink">{title}</span> {text}
      </span>
    </p>
  );
}

const icons: Record<Device, { on: LucideIcon; off: LucideIcon }> = {
  DOOR: { on: DoorOpen, off: DoorClosedLocked },
  LIGHT: { on: Lightbulb, off: LightbulbOff },
  VENTILATION: { on: Fan, off: Fan },
};

/**
 * Das Panel eines DIGITAL-Raums (`GET /rooms/{id}/devices`). Es fragt alle 10 s nach, alle 2 s
 * solange ein Befehl unterwegs ist oder der Check-in gerade erst war (`devicePollInterval`); bei
 * verborgener Seite ruht das Polling (TanStack Query fragt im Hintergrund nicht nach), beim
 * Zurückkommen lädt es sofort. Licht und Lüftung schaltet die buchende Person selbst
 * (`POST /rooms/{id}/devices/light` bzw. `…/ventilation`, `SwitchRow`). Solange ein Umschalten
 * läuft, ruht das Polling. Verbirgt der Admin den Raum während der Buchung (404), steht statt
 * eines veralteten Stands warum, und das Panel fragt nicht weiter nach.
 */
function DevicePanel({ roomId, checkedInAt }: { roomId: number; checkedInAt: Date | null }) {
  const key = deviceKeys.room(roomId);
  // Teil-Schlüssel: jede Übersteuerung des Raums (Licht oder Lüftung)
  const switching = useIsMutating({ mutationKey: key }) > 0;
  const hintId = useId();
  const [failure, setFailure] = useState<string | null>(null);

  const devices = useQuery({
    queryKey: key,
    queryFn: () => fetchRoomDevices(roomId),
    refetchInterval: switching
      ? false
      : (query) =>
          roomHidden(query.state.error)
            ? false
            : devicePollInterval(query.state.data, checkedInAt, Date.now()),
    refetchOnWindowFocus: 'always',
  });

  if (devices.isPending) {
    return (
      <>
        <p role="status" className="sr-only">
          Gerätezustand wird geladen
        </p>
        <div className="grid gap-x-6 gap-y-2 md:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-11 w-full" />
          ))}
        </div>
      </>
    );
  }

  // Verborgener Raum: auch ein früher geladener Stand gilt nicht mehr
  const hidden = devices.isError && roomHidden(devices.error);
  if (!devices.data || hidden) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-label text-ink-2">
          {hidden ? (
            <>
              <span className="font-semibold text-ink">Gerätezustand nicht verfügbar.</span>{' '}
              {ROOM_HIDDEN_TEXT}
            </>
          ) : (
            <>
              <span className="font-semibold text-ink">Gerätezustand nicht geladen.</span>{' '}
              {loadErrorText(devices.error)}
            </>
          )}
        </p>
        <Button size="sm" variant="secondary" onClick={() => devices.refetch()}>
          Erneut laden
        </Button>
      </div>
    );
  }

  if (!devices.data.controlled) return <NoDevices type="DIGITAL" />;

  const data = devices.data;
  const anyOverridable = isOverridable(data, 'LIGHT') || isOverridable(data, 'VENTILATION');

  return (
    <>
      {devices.isError && (
        <p role="status" className="text-sm text-ink-2">
          Aktualisierung fehlgeschlagen. Hier steht der letzte bekannte Stand.
        </p>
      )}
      {/* Ab 768 px drei Spalten mit senkrechten Haarlinien wie die Angaben der Raumseite */}
      <ul className="grid md:grid-cols-3 md:divide-x md:divide-line md:py-1">
        <DeviceRow state={stateOf(data, 'DOOR')} />
        <SwitchRow
          roomId={roomId}
          device="LIGHT"
          data={data}
          hintId={hintId}
          onFailure={setFailure}
        />
        <SwitchRow
          roomId={roomId}
          device="VENTILATION"
          data={data}
          hintId={hintId}
          onFailure={setFailure}
        />
      </ul>
      <div>
        <p id={hintId} className="text-meta text-ink-2">
          {switchHint(anyOverridable)}
        </p>
        {/* Steht immer im Dokument (leer ohne Höhe), damit jede Ablehnung vorgelesen wird */}
        <div role="status" aria-label="Ergebnis beim Umschalten">
          {failure && (
            <p className="mt-2 flex items-start gap-2 text-sm text-ink">
              <CircleAlert className="mt-px size-4.5 shrink-0 text-danger" aria-hidden />
              <span className="min-w-0">{failure}</span>
            </p>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * Licht oder Lüftung mit Schalter. Der Schalter zeigt die Wahl sofort, bis der Server antwortet;
 * scheitert es, steht wieder der Stand des Servers da und unter dem Panel ruhig, warum
 * (`onFailure`). Eine Abfrage, die während des Umschaltens trotzdem unterwegs war (Fokus,
 * Verbindung wieder da), wird verworfen, damit eine ältere Antwort die Wahl nicht zurückdreht.
 */
function SwitchRow({
  roomId,
  device,
  data,
  hintId,
  onFailure,
}: {
  roomId: number;
  device: SwitchableDevice;
  data: RoomDevices;
  hintId: string;
  onFailure: (text: string | null) => void;
}) {
  const client = useQueryClient();
  const key = deviceKeys.room(roomId);
  const nameId = useId();
  const detailId = useId();

  const mutation = useMutation({
    mutationKey: deviceKeys.switch(roomId, device),
    mutationFn: (on: boolean) => switchDevice(roomId, device, on),
    onMutate: async () => {
      // Leer bis zur Antwort: Ein zweiter gleicher Fehler wird sonst nicht noch einmal vorgelesen
      onFailure(null);
      await client.cancelQueries({ queryKey: key });
    },
    onSuccess: async (answer) => {
      // Eine Abfrage, die während des Umschaltens losging (Fokus, Verbindung wieder da), kann den
      // Stand von vorher bringen und käme sonst nach dieser Antwort an: verwerfen
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<RoomDevices>(key, answer);
    },
    onError: (error) => {
      const current = client.getQueryData<RoomDevices>(key);
      onFailure(switchFailure(device, error, current ? stateOf(current, device).on : false));
      // Beendet, storniert, fremd oder Raum verborgen: Karte und Panel zeigen gleich den neuen Stand
      if (bookingChangedMeanwhile(error)) {
        void client.invalidateQueries({ queryKey: key });
        refreshAfterBookingChange(client);
      }
    },
  });

  const state = stateOf(data, device);
  // Die Wahl gilt sofort, bis der Server antwortet
  const on = mutation.isPending ? mutation.variables : state.on;
  const detail = mutation.isPending
    ? on
      ? 'Wird eingeschaltet …'
      : 'Wird ausgeschaltet …'
    : stateDetail(state);

  return (
    <DeviceRowFrame device={device} on={on} nameId={nameId} detail={detail} detailId={detailId}>
      <Switch
        checked={on}
        onCheckedChange={(next) => mutation.mutate(next)}
        disabled={!isOverridable(data, device)}
        busy={mutation.isPending}
        aria-labelledby={nameId}
        aria-describedby={cn(detail && detailId, hintId)}
        className="md:-ml-1"
      />
    </DeviceRowFrame>
  );
}

/** Ein Gerät nur zum Ansehen: Zeichen, Name, Zustand als Wort, darunter was gerade passiert. */
function DeviceRow({ state }: { state: DeviceState }) {
  const detailId = useId();
  const detail = stateDetail(state);
  return (
    <DeviceRowFrame device={state.device} on={state.on} detail={detail} detailId={detailId}>
      <p className="font-semibold text-ink md:text-lg">{stateWord(state.device, state.on)}</p>
    </DeviceRowFrame>
  );
}

/**
 * Ein Gerät: am Handy eine Zeile (Zeichen, Name, rechts Zustand oder Schalter, der Zusatz unter dem
 * Namen), ab 768 px eine Spalte mit dem Namen als Beschriftung und dem Zustand darunter, damit Name
 * und Zustand nicht über die halbe Breite auseinanderstehen. Im Dokument steht der Zustand vor dem
 * Zusatz, damit „Tür, Entriegelt“ zusammen vorgelesen wird; das Raster stellt den Zusatz darunter.
 */
function DeviceRowFrame({
  device,
  on,
  nameId,
  detail,
  detailId,
  children,
}: {
  device: Device;
  on: boolean;
  nameId?: string;
  detail: string | undefined;
  detailId: string;
  children: ReactNode;
}) {
  const Icon = on ? icons[device].on : icons[device].off;
  return (
    <li className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-1.5 md:grid-cols-[auto_minmax(0,1fr)] md:content-start md:gap-y-1 md:px-5 md:py-0 md:first:pl-0 md:last:pr-0">
      <Icon
        className={cn('col-start-1 row-start-1 size-5 shrink-0', on ? 'text-ink' : 'text-ink-2')}
        aria-hidden
      />
      <p
        id={nameId}
        className="col-start-2 row-start-1 font-medium text-ink md:text-sm md:font-normal md:text-ink-2"
      >
        {deviceName[device]}
      </p>
      <div className="col-start-3 row-start-1 justify-self-end md:col-start-2 md:row-start-2 md:justify-self-start">
        {children}
      </div>
      {detail && (
        <p
          id={detailId}
          className="col-start-2 col-end-4 row-start-2 text-meta text-ink-2 wrap-anywhere md:col-end-3 md:row-start-3"
        >
          {detail}
        </p>
      )}
    </li>
  );
}
