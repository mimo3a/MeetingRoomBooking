import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { Room } from '@/api/rooms';
import { Button } from '@/components/ui/Button';
import { dayTrackKindClass } from '@/components/ui/dayTrackKinds';
import { cn } from '@/lib/cn';
import { roomCountLabel } from '@/rooms/roomFacts';
import type { ListDay } from '@/rooms/roomDay';
import { roomRowGrid, RoomRow } from '@/rooms/RoomRow';
import type { ListStatus } from '@/rooms/roomStatus';
import { kindWord } from '@/timeline/labels';

interface BuildingGroup {
  id: number;
  name: string;
  rooms: Room[];
  freeCount: number;
}

/** Status aus der Liste der Seite; fehlt er, der des Servers ohne Zeit. */
function statusOf(room: Room, statuses: ReadonlyMap<number, ListStatus>): ListStatus {
  return statuses.get(room.id) ?? { kind: room.status, detail: null };
}

/**
 * Ordnet die Treffer nach Gebäude (alphabetisch), darin nach Stockwerk (von unten nach oben). Im
 * selben Stockwerk bleibt die Reihenfolge der API (Gehzeit). Das Stockwerk steht in jeder Zeile.
 */
function groupRooms(rooms: Room[], statuses: ReadonlyMap<number, ListStatus>): BuildingGroup[] {
  const buildings = new Map<number, BuildingGroup>();
  for (const room of rooms) {
    let building = buildings.get(room.buildingId);
    if (!building) {
      building = { id: room.buildingId, name: room.buildingName, rooms: [], freeCount: 0 };
      buildings.set(room.buildingId, building);
    }
    building.rooms.push(room);
    if (statusOf(room, statuses).kind === 'FREE') building.freeCount += 1;
  }
  const groups = [...buildings.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  for (const building of groups) {
    // Stabil: gleiche Ebene behält die Reihenfolge der API
    building.rooms.sort((a, b) => a.floorLevel - b.floorLevel);
  }
  return groups;
}

/**
 * Ein Gebäude als aufklappbare Gruppe: Überschrift mit Schaltfläche (`aria-expanded`), darunter die
 * Zeilen. Zugeklappt wird der Inhalt nicht gerendert, Tab springt also direkt zum nächsten Gebäude.
 * Eine Gruppe, keine Landmarke: eine Region je Gebäude füllte die Liste der Landmarken.
 */
function BuildingPanel({
  id,
  title,
  meta,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  meta: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    // Container: Bei großer Schrift am Handy (schmaler als 15 rem) steht die Zahl der Räume unter
    // dem Namen, sonst brach „MCI I“ bei 320 px und 150 % mitten im Wort um (INT-46)
    <div role="group" aria-labelledby={`${id}-title`} className="@container pt-5 first:pt-1">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-content`}
          onClick={onToggle}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-control text-left @max-[15rem]:flex-wrap"
        >
          <ChevronDown
            className={cn(
              'size-5 shrink-0 text-ink-2 transition-transform duration-fast ease-out-strong motion-reduce:transition-none',
              !open && '-rotate-90',
            )}
            aria-hidden
          />
          <span
            id={`${id}-title`}
            className="schild min-w-0 flex-1 text-2xl text-ink wrap-anywhere"
          >
            {title}
          </span>{' '}
          {/* Untereinander eingerückt wie der Name (Winkel 1,25 rem und Abstand 0,5 rem) */}
          <span className="tnum shrink-0 text-sm font-normal text-ink-2 @max-[15rem]:basis-full @max-[15rem]:pl-7">
            {meta}
          </span>
        </button>
      </h2>
      {open && (
        <ul id={`${id}-content`} aria-labelledby={`${id}-title`} className="mt-1">
          {children}
        </ul>
      )}
    </div>
  );
}

/** Legende der Tagesleisten: nur die Arten, die vorkommen, und die Jetzt-Linie, wenn sie zu sehen ist. */
function TrackLegend({ day }: { day: ListDay }) {
  const showNow = day.now !== undefined;
  if (day.kinds.length === 0 && !showNow) return <span />;
  return (
    <ul
      aria-label="Legende der Tagesleisten"
      className="flex flex-wrap gap-x-5 gap-y-1.5 text-meta text-ink-2"
    >
      {day.kinds.map((kind) => (
        <li key={kind} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'inline-block h-3 w-6 rounded-block forced-color-adjust-none',
              dayTrackKindClass[kind],
            )}
          />
          {kindWord[kind]}
        </li>
      ))}
      {showNow && (
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-0.5 bg-accent forced-color-adjust-none"
          />
          Jetzt
        </li>
      )}
    </ul>
  );
}

/** Kopfzeile ab 1280 px: Spaltennamen und die Stunden über den Leisten (nur zum Ansehen). */
function HourScale({ day }: { day: ListDay }) {
  const span = day.dayEnd - day.dayStart;
  const hours: number[] = [];
  for (let minutes = day.dayStart; minutes <= day.dayEnd; minutes += 60) hours.push(minutes / 60);
  return (
    <div
      aria-hidden="true"
      className={cn(
        'mt-4 hidden border-b border-line-strong pb-1.5 text-xs text-ink-2 xl:grid',
        roomRowGrid,
      )}
    >
      <span className="font-medium">Raum</span>
      <span className="font-medium">Jetzt</span>
      <span className="tnum relative h-4">
        {hours.map((hour, index) => (
          <span
            key={hour}
            className={cn(
              'absolute top-0',
              index > 0 && (index === hours.length - 1 ? '-translate-x-full' : '-translate-x-1/2'),
              // Bis 1536 px ist die Spalte schmal: nur jede zweite Stunde, sonst stoßen sie aneinander
              index % 2 === 1 && 'max-2xl:hidden',
            )}
            style={{ left: `${((hour * 60 - day.dayStart) / span) * 100}%` }}
          >
            {String(hour).padStart(2, '0')}
          </span>
        ))}
      </span>
      <span />
    </div>
  );
}

const buildingKey = (id: number) => `building-${id}`;

/**
 * Raumliste als Zeilen je Gebäude, wie auf der Zeichenfläche „Räume“: zu Beginn alles offen, damit
 * „Wo kann ich jetzt hin?“ ohne Klick beantwortet ist. Ein Gebäude lässt sich zuklappen; eine
 * Schaltfläche klappt alle auf einmal zu oder auf (sie wechselt nur ihren Text, der Fokus bleibt).
 * Beim Polling bleibt der Zustand erhalten; bei einem Filterwechsel setzt die Seite ihn über `key`
 * zurück.
 */
export function RoomGroups({
  rooms,
  statuses,
  day,
  onBook,
  bookAll = false,
}: {
  rooms: Room[];
  /** Status je Raum wie auf Raumseite und Türanzeige (`listStatus`), mit Zeit und „geschlossen“. */
  statuses: ReadonlyMap<number, ListStatus>;
  /** Tag der Liste mit den Blöcken je Raum; fehlt, solange keine Timeline geladen ist. */
  day?: ListDay;
  /** „Buchen“ in einer Zeile: öffnet den Buchungsdialog für diesen Raum. */
  onBook?: (room: Room) => void;
  /**
   * Jeder Raum der Liste ist buchbar (Suche mit Zeitfenster oder an einem anderen Tag); sonst nur
   * die, die jetzt frei sind.
   */
  bookAll?: boolean;
}) {
  // Grundzustand für alle Gebäude plus Ausnahmen, die jemand einzeln umgeschaltet hat. So sind auch
  // Gebäude, die erst mit einer späteren Antwort dazukommen, richtig auf oder zu.
  const [state, setState] = useState<{ allOpen: boolean; toggled: ReadonlySet<string> }>({
    allOpen: true,
    toggled: new Set(),
  });
  const isOpen = (key: string) => state.allOpen !== state.toggled.has(key);
  const groups = groupRooms(rooms, statuses);
  const anyOpen = groups.some((building) => isOpen(buildingKey(building.id)));
  const listSearch = useLocation().search;

  function toggle(key: string) {
    setState((current) => {
      const toggled = new Set(current.toggled);
      if (!toggled.delete(key)) toggled.add(key);
      return { ...current, toggled };
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {day ? <TrackLegend day={day} /> : <span />}
        {/* Eine Schaltfläche, die ihren Text wechselt: Der Fokus bleibt auf ihr, und nichts wird
            deaktiviert (Bug INT-69: ein Fokus auf einer deaktivierten fiel auf die Seite) */}
        {/* Am Handy nicht: dort kostete sie eine eigene Zeile; Gebäude klappen einzeln zu */}
        <Button
          variant="ghost"
          size="sm"
          className="-mr-3.5 max-md:hidden"
          onClick={() => setState({ allOpen: !anyOpen, toggled: new Set() })}
          leadingIcon={
            anyOpen ? (
              <ChevronsDownUp className="size-[18px]" aria-hidden />
            ) : (
              <ChevronsUpDown className="size-[18px]" aria-hidden />
            )
          }
        >
          {anyOpen ? 'Alle zuklappen' : 'Alle aufklappen'}
        </Button>
      </div>

      {day && <HourScale day={day} />}

      <div className="flex flex-col">
        {groups.map((building) => {
          const key = buildingKey(building.id);
          return (
            <BuildingPanel
              key={building.id}
              id={key}
              title={building.name}
              meta={`${roomCountLabel(building.rooms.length)}, ${building.freeCount} frei`}
              open={isOpen(key)}
              onToggle={() => toggle(key)}
            >
              {building.rooms.map((room) => {
                const blocks = day?.blocks.get(room.id);
                const status = statusOf(room, statuses);
                const bookable = onBook && (bookAll || status.kind === 'FREE');
                return (
                  <li key={room.id}>
                    <RoomRow
                      room={room}
                      status={status}
                      listSearch={listSearch}
                      onBook={bookable ? () => onBook(room) : undefined}
                      day={
                        day && blocks
                          ? { blocks, dayStart: day.dayStart, dayEnd: day.dayEnd, now: day.now }
                          : undefined
                      }
                    />
                  </li>
                );
              })}
            </BuildingPanel>
          );
        })}
      </div>
    </div>
  );
}
