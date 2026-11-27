import { Link } from 'react-router-dom';
import type { Room } from '@/api/rooms';
import { Button } from '@/components/ui/Button';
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
 *
 * Am Handy ist der Status höchstens 8 rem breit (`fit-content`), „öffnet morgen um 07:00“ bricht
 * dann zwischen den Wörtern um: Mit der ganzen Zeit daneben blieb dem Namen nach Schluss schon bei
 * 320 px und Standardschrift zu wenig, „Besprechun|g“ (INT-46). Große Schrift: Ist die Zeile
 * schmaler als 16 rem (320 px ab 115 %, 390 px ab 140 %), steht der Status unter dem Namen, der dann
 * die volle Breite hat; daneben brach der Name ab 150 % mitten im Wort um, bei 200 % Buchstabe für
 * Buchstabe. Das längste Wort der Namen im Seed („Gruppenraum“) ist 6,8 rem breit, dazu 1 rem
 * Abstand und 8 rem Status. Die Zeile ist dafür ein Container; die Schwelle in rem wächst mit der
 * Schrift, egal ob Seite oder Browser sie vergrößert.
 */
export const roomRowGrid =
  '@container grid grid-cols-[minmax(0,1fr)_fit-content(8rem)] items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto_auto] md:gap-x-6 xl:grid-cols-[minmax(0,17rem)_9.5rem_minmax(0,1fr)_6rem]';

/** Name und Status einer Zeile über die volle Breite, wenn die Zeile schmaler als 16 rem ist. */
const stackedCell = '@max-[16rem]:col-[1/-1]';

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
 * im Namen spannt sich über sie und führt zur Raumseite, der Fokusrahmen liegt um die Zeile.
 *
 * Rechts (ab 768 px) steht für buchbare Räume „Buchen“ als eigene Schaltfläche über dem Link
 * (`onBook`, INT-27): sie öffnet den Buchungsdialog mit der ersten freien Stunde des Listentags,
 * heute ab jetzt; ein zweiter Tab-Stopp nur dort, wo man buchen kann. Sekundär, weil eine Ansicht
 * nur eine primäre Handlung hat. Sonst steht dort „Ansehen“ als Teil des Links. Am Handy ist die
 * Zeile selbst das Ziel (wie auf der Zeichenfläche); gebucht wird dort auf der Raumseite.
 */
export function RoomRow({
  room,
  status,
  day,
  listSearch,
  onBook,
}: {
  room: Room;
  status: ListStatus;
  /** Tag der Liste; ohne ihn (Timeline fehlt) steht keine Leiste da. */
  day?: RoomRowDay;
  /** Filter der Liste: „Zurück zur Raumliste“ auf der Raumseite stellt sie wieder her. */
  listSearch: string;
  /** Öffnet den Buchungsdialog; fehlt, wenn der Raum am Listentag nicht buchbar ist. */
  onBook?: () => void;
}) {
  const headingId = `room-${room.id}`;
  const { code, label } = splitRoomName(room.name);
  const listState: RoomsListState = { roomsSearch: listSearch };

  return (
    <article
      aria-labelledby={headingId}
      className={cn('group relative border-t border-line py-3 wrap-anywhere', roomRowGrid)}
    >
      <div className={cn('min-w-0', stackedCell)}>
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

      <ListStatusBadge status={status} className={cn('justify-self-start', stackedCell)} />

      {day && (
        <DayTrack
          role="group"
          aria-label="Belegung"
          blocks={day.blocks}
          now={day.now}
          dayStart={day.dayStart}
          dayEnd={day.dayEnd}
          size="sm"
          readable
          className="col-span-full md:h-8 xl:col-span-1 xl:col-start-3 xl:row-start-1"
        />
      )}

      {/* Sichtbar ab 768 px; am Handy ist die Zeile selbst das Ziel (wie auf der Zeichenfläche).
          „Buchen“ liegt über dem Link (z-10), sonst finge der Link den Klick ab */}
      {onBook ? (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Buchen, ${room.name}`}
          onClick={onBook}
          className="z-10 justify-self-end max-md:hidden md:col-start-3 md:row-start-1 xl:col-start-4 xl:w-full"
        >
          Buchen
        </Button>
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            'hidden h-9 place-items-center justify-self-end rounded-control border border-line-strong bg-surface px-3.5 text-sm font-semibold whitespace-nowrap text-ink md:inline-grid',
            'transition-[background-color,border-color] duration-fast ease-out-strong group-hover:border-ink-3 group-hover:bg-surface-2',
            'md:col-start-3 md:row-start-1 xl:col-start-4 xl:w-full',
          )}
        >
          Ansehen
        </span>
      )}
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
