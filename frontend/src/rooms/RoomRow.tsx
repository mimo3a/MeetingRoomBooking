import { Link } from 'react-router-dom';
import type { Room } from '@/api/rooms';
import { DayTrack, type DayTrackBlock } from '@/components/ui/DayTrack';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { ListStatusBadge } from '@/rooms/ListStatusBadge';
import { floorLabel, walkShortLabel } from '@/rooms/roomFacts';
import type { RoomsListState } from '@/rooms/roomFilters';
import type { ListStatus } from '@/rooms/roomStatus';
import { splitRoomName } from '@/timeline/labels';

/**
 * Spalten einer Zeile, wie auf den Zeichenflächen: am Handy Name und Status, darunter Angaben und
 * Tagesleiste über die volle Breite; ab 768 px rechts zusätzlich die Aktion; ab 1280 px alles in
 * einer Zeile (Angaben, Status, Tagesleiste, Aktion). Die Kopfzeile mit den Stunden nimmt dieselben
 * Spalten (`RoomGroups`).
 */
export const roomRowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto_auto] md:gap-x-6 xl:grid-cols-[minmax(0,17rem)_9.5rem_minmax(0,1fr)_6rem]';

export interface RoomRowDay {
  blocks: DayTrackBlock[];
  dayStart: number;
  dayEnd: number;
  /** Jetzt in Minuten seit Mitternacht; nur, wenn die Liste heute zeigt. */
  now?: number;
}

/**
 * „Erdgeschoss · 6 Plätze · Whiteboard · 2 Min Gehzeit · barrierefrei“. Am Handy ohne die
 * Ausstattung (wie auf der Zeichenfläche), sonst bräuchte die Zeile drei Zeilen; dort hilft der Filter.
 */
function MetaLine({ room }: { room: Room }) {
  const parts: { text: string; phone: boolean }[] = [
    { text: floorLabel(room.floorLevel, room.floorName), phone: true },
    { text: room.seats === 1 ? '1 Platz' : `${room.seats} Plätze`, phone: true },
    { text: room.tags.map((tag) => tag.name).join(', '), phone: false },
    { text: walkShortLabel(room.walkMinutes), phone: true },
    { text: room.accessible ? 'barrierefrei' : '', phone: true },
  ].filter((part) => part.text);
  return (
    <p className="tnum text-meta text-ink-2">
      {parts.map((part, index) => (
        <span key={part.text} className={cn(!part.phone && 'max-md:hidden')}>
          {index > 0 && ' · '}
          {/* Isoliert: ein Stockwerk oder Tag in arabischer Schrift zöge sonst die Nachbarn mit */}
          <bdi>{part.text}</bdi>
        </span>
      ))}
    </p>
  );
}

/**
 * Ein Raum als Zeile der Liste, wie eine Zeile einer Abfahrtstafel: Code in der Schildstimme, Name,
 * Angaben als Text, Status mit Zeit und der Tag als Leiste. Die ganze Zeile ist ein Ziel: der Link
 * im Namen spannt sich über sie, der Fokusrahmen liegt um die Zeile (ein Tab-Stopp je Raum). „Buchen“
 * bzw. „Ansehen“ rechts ist Teil dieses Links und führt zur Raumseite, wo gebucht wird; es ist keine
 * eigene Schaltfläche, deshalb sekundär (eine primäre Handlung je Ansicht).
 */
export function RoomRow({
  room,
  status,
  day,
  listSearch,
}: {
  room: Room;
  status: ListStatus;
  /** Tag der Liste; ohne ihn (Timeline fehlt) steht keine Leiste da. */
  day?: RoomRowDay;
  /** Filter der Liste: „Zurück zur Raumliste“ auf der Raumseite stellt sie wieder her. */
  listSearch: string;
}) {
  const headingId = `room-${room.id}`;
  const { code, label } = splitRoomName(room.name);
  const listState: RoomsListState = { roomsSearch: listSearch };
  const bookable = status.kind === 'FREE';

  return (
    <article
      aria-labelledby={headingId}
      className={cn('group relative border-t border-line py-3 wrap-anywhere', roomRowGrid)}
    >
      <div className="min-w-0">
        <h3 id={headingId} className="flex flex-wrap items-baseline gap-x-2 text-ink">
          <Link
            to={`/raeume/${room.id}`}
            state={listState}
            className="underline-offset-[0.15em] after:absolute after:inset-0 after:rounded-control group-hover:underline focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
          >
            {code ? (
              <>
                {/* Abstand rechts am Code, nicht links am Namen: Bricht der Name am Handy in die
                    nächste Zeile um, stünde er sonst 8 px eingerückt unter dem Code */}
                <span className="mr-2 schild text-xl">{code}</span>
                {/* Das Leerzeichen trennt Code und Name im vorgelesenen Namen */}
                {label && ' '}
                {label && <span className="text-base font-medium">{label}</span>}
              </>
            ) : (
              <span className="text-base font-semibold">{label}</span>
            )}
          </Link>
        </h3>
        <MetaLine room={room} />
      </div>

      <ListStatusBadge status={status} className="justify-self-start" />

      {day && (
        <DayTrack
          role="group"
          aria-label="Belegung"
          blocks={day.blocks}
          now={day.now}
          dayStart={day.dayStart}
          dayEnd={day.dayEnd}
          size="sm"
          className="col-span-full md:h-8 xl:col-span-1 xl:col-start-3 xl:row-start-1"
        />
      )}

      {/* Sichtbar ab 768 px; am Handy ist die Zeile selbst das Ziel (wie auf der Zeichenfläche) */}
      <span
        aria-hidden="true"
        className={cn(
          'hidden h-9 place-items-center justify-self-end rounded-control border border-line-strong bg-surface px-3.5 text-sm font-semibold whitespace-nowrap text-ink md:inline-grid',
          'transition-[background-color,border-color] duration-fast ease-out-strong group-hover:border-ink-3 group-hover:bg-surface-2',
          'md:col-start-3 md:row-start-1 xl:col-start-4 xl:w-full',
        )}
      >
        {bookable ? 'Buchen' : 'Ansehen'}
      </span>
    </article>
  );
}

/** Platzhalter in der Form einer Zeile, solange die Liste zum ersten Mal lädt. */
export function RoomRowSkeleton() {
  return (
    <div className={cn('border-t border-line py-3', roomRowGrid)}>
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <Skeleton className="h-8 w-20" />
      <Skeleton className="col-span-full h-6 md:h-8 xl:col-span-1 xl:col-start-3 xl:row-start-1" />
      <Skeleton className="hidden h-9 w-24 justify-self-end md:block md:col-start-3 md:row-start-1 xl:col-start-4" />
    </div>
  );
}
