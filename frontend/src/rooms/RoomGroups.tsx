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

/** Minuten seit Mitternacht als „HH:MM“ für das Jetzt-Schild der Skala. */
function clockText(minutes: number): string {
  const whole = Math.floor(minutes);
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * Stundenskala über den Leisten (nur zum Ansehen, INT-105, INT-106): auf jeder Breite, und sie
 * bleibt beim Scrollen unter dem Header stehen, damit man in jeder Zeile die Uhrzeit ablesen kann.
 * Zahlen mit kurzem Strich stehen auf den geraden Stunden, wo die Leisten kräftigere Striche haben;
 * die ungeraden kommen erst dazu, wenn die Spalte der Skala breit genug ist (Container-Abfrage,
 * nicht die Bildschirmbreite: ab 1280 px ist die Spalte schmal). Heute steht die aktuelle Uhrzeit als
 * Schild über der Jetzt-Linie. Unter 1280 px liegt die Leiste über die ganze Zeile, also auch die
 * Skala; ab 1280 px steht sie in der Spalte der Leisten, mit den Spaltennamen davor.
 */
function HourScale({ day }: { day: ListDay }) {
  const span = day.dayEnd - day.dayStart;
  const hours: number[] = [];
  for (let minutes = Math.ceil(day.dayStart / 60) * 60; minutes <= day.dayEnd; minutes += 60) {
    hours.push(minutes / 60);
  }
  const place = (fraction: number) =>
    fraction <= 0.02 ? '' : fraction >= 0.98 ? '-translate-x-full' : '-translate-x-1/2';
  const nowAt = day.now === undefined ? undefined : (day.now - day.dayStart) / span;
  return (
    <div
      aria-hidden="true"
      className={cn(
        'sticky top-[var(--header-block)] z-10 mt-4 border-b border-line-strong bg-canvas pt-2 pb-1.5 text-meta text-ink-2',
        roomRowGrid,
      )}
    >
      <span className="hidden self-end text-xs font-medium xl:block">Raum</span>
      <span className="hidden self-end text-xs font-medium xl:block">Jetzt</span>
      <span className="tnum @container relative col-span-full h-5 xl:col-span-1 xl:col-start-3">
        {hours.map((hour) => {
          const left = (hour * 60 - day.dayStart) / span;
          const odd = hour % 2 === 1;
          return (
            <span
              key={hour}
              className={cn(
                'absolute top-0 font-medium',
                odd ? 'hidden text-ink-3 @min-[40rem]:block' : 'text-ink',
                place(left),
              )}
              style={{ left: `${left * 100}%` }}
            >
              {String(hour).padStart(2, '0')}
              {/* Kurzer Strich von der Zahl hinunter zur Linie über den Leisten */}
              <span
                className={cn(
                  'absolute -bottom-1.5 h-1.5 w-px bg-line-strong',
                  left <= 0.02 ? 'left-0' : left >= 0.98 ? 'right-0' : 'left-1/2',
                )}
              />
            </span>
          );
        })}
        {nowAt !== undefined && (
          <span
            data-now-label=""
            className={cn(
              'absolute top-0 z-10 rounded-block bg-accent px-1 text-xs leading-5 font-semibold text-on-accent',
              place(nowAt),
            )}
            style={{ left: `${nowAt * 100}%` }}
          >
            {clockText(day.now!)}
          </span>
        )}
      </span>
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
