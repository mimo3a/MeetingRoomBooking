import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Room } from '@/api/rooms';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { RoomCard } from '@/rooms/RoomCard';
import { floorLabel, roomCountLabel } from '@/rooms/roomFacts';
import type { ListStatus } from '@/rooms/roomStatus';

interface FloorGroup {
  id: number;
  name: string;
  level: number;
  rooms: Room[];
}

interface BuildingGroup {
  id: number;
  name: string;
  floors: FloorGroup[];
  roomCount: number;
  freeCount: number;
}

/**
 * Ordnet die Treffer nach Gebäude (alphabetisch) und Stockwerk (von unten nach oben). Innerhalb
 * eines Stockwerks bleibt die Reihenfolge der API (Gehzeit).
 */
function groupRooms(rooms: Room[], statuses: ReadonlyMap<number, ListStatus>): BuildingGroup[] {
  const buildings = new Map<number, BuildingGroup>();
  for (const room of rooms) {
    let building = buildings.get(room.buildingId);
    if (!building) {
      building = {
        id: room.buildingId,
        name: room.buildingName,
        floors: [],
        roomCount: 0,
        freeCount: 0,
      };
      buildings.set(room.buildingId, building);
    }
    let floor = building.floors.find((candidate) => candidate.id === room.floorId);
    if (!floor) {
      floor = {
        id: room.floorId,
        name: floorLabel(room.floorLevel, room.floorName),
        level: room.floorLevel,
        rooms: [],
      };
      building.floors.push(floor);
    }
    floor.rooms.push(room);
    building.roomCount += 1;
    if (statusOf(room, statuses).kind === 'FREE') building.freeCount += 1;
  }
  const groups = [...buildings.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  for (const building of groups) {
    building.floors.sort((a, b) => a.level - b.level);
  }
  return groups;
}

/** Status aus der Liste der Seite; fehlt er, der des Servers ohne Zeit. */
function statusOf(room: Room, statuses: ReadonlyMap<number, ListStatus>): ListStatus {
  return statuses.get(room.id) ?? { kind: room.status, detail: null };
}

const buildingKey = (id: number) => `building-${id}`;
const floorKey = (id: number) => `floor-${id}`;

/**
 * Aufklappbarer Bereich: Überschrift mit Schaltfläche (`aria-expanded`), darunter der Inhalt.
 * Zugeklappt wird der Inhalt nicht gerendert, Tab springt also direkt zum nächsten Bereich.
 */
function Panel({
  id,
  level,
  title,
  meta,
  open,
  onToggle,
  children,
}: {
  id: string;
  level: 'building' | 'floor';
  title: string;
  meta: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const Heading = level === 'building' ? 'h2' : 'h3';
  return (
    // Eine Gruppe, keine Landmarke: eine Region je Gebäude und Stockwerk füllte die Liste der
    // Landmarken der Screenreader. Die Überschrift bleibt das Sprungziel.
    <div role="group" aria-labelledby={`${id}-title`}>
      <Heading>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-content`}
          onClick={onToggle}
          className={cn(
            '-mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center gap-2 rounded-control px-2 text-left',
            'transition-[background-color] duration-fast ease-out-strong hover:bg-surface-2',
          )}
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
            className={cn(
              'min-w-0 flex-1 text-ink wrap-anywhere',
              level === 'building' ? 'schild text-2xl' : 'text-base font-semibold',
            )}
          >
            {title}
          </span>{' '}
          <span className="tnum shrink-0 text-sm font-normal text-ink-2">{meta}</span>
        </button>
      </Heading>
      {open && <div id={`${id}-content`}>{children}</div>}
    </div>
  );
}

/**
 * Raumliste als aufklappbare Bereiche: Gebäude, darin Stockwerke, darin die Raumkarten. Ohne
 * Filter ist zu Beginn alles zugeklappt (Überblick über die Gebäude), mit Filter alles aufgeklappt
 * (`defaultExpanded`), damit die Treffer sofort sichtbar sind. „Alle aufklappen“ und „Alle
 * zuklappen“ schalten sämtliche Bereiche auf einmal. Beim Polling bleibt der Zustand erhalten;
 * bei einem Filterwechsel setzt die Seite ihn über `key` zurück.
 */
export function RoomGroups({
  rooms,
  statuses,
  defaultExpanded = false,
}: {
  rooms: Room[];
  /** Status je Raum wie auf Raumseite und Türanzeige (`listStatus`), mit Zeit und „geschlossen“. */
  statuses: ReadonlyMap<number, ListStatus>;
  defaultExpanded?: boolean;
}) {
  // Grundzustand für alle Bereiche plus Ausnahmen, die jemand einzeln umgeschaltet hat. So sind
  // auch Gebäude und Stockwerke, die erst mit einer späteren Antwort dazukommen, richtig auf/zu.
  const [state, setState] = useState<{ allOpen: boolean; toggled: ReadonlySet<string> }>({
    allOpen: defaultExpanded,
    toggled: new Set(),
  });
  const isOpen = (key: string) => state.allOpen !== state.toggled.has(key);
  const groups = groupRooms(rooms, statuses);
  const allKeys = groups.flatMap((building) => [
    buildingKey(building.id),
    ...building.floors.map((floor) => floorKey(floor.id)),
  ]);
  const openCount = allKeys.filter(isOpen).length;

  function toggle(key: string) {
    setState((current) => {
      const toggled = new Set(current.toggled);
      if (!toggled.delete(key)) toggled.add(key);
      return { ...current, toggled };
    });
  }

  // „Alle aufklappen“ ist danach deaktiviert (ebenso „Alle zuklappen“): Ein Fokus darauf fiele auf
  // `body`, und Tab begänne wieder oben auf der Seite (Bug INT-69). Wer eine der beiden gedrückt
  // hat, steht danach auf der anderen, die dann geht.
  const expandAllButton = useRef<HTMLButtonElement>(null);
  const collapseAllButton = useRef<HTMLButtonElement>(null);
  const focusAfterRender = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current.focus();
    focusAfterRender.current = null;
  });

  function setAll(allOpen: boolean) {
    const pressed = allOpen ? expandAllButton.current : collapseAllButton.current;
    if (pressed && document.activeElement === pressed) {
      focusAfterRender.current = allOpen ? collapseAllButton.current : expandAllButton.current;
    }
    setState({ allOpen, toggled: new Set() });
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap justify-end gap-2">
        <Button
          ref={expandAllButton}
          variant="ghost"
          size="sm"
          disabled={openCount === allKeys.length}
          onClick={() => setAll(true)}
          leadingIcon={<ChevronsUpDown className="size-4" aria-hidden />}
        >
          Alle aufklappen
        </Button>
        <Button
          ref={collapseAllButton}
          variant="ghost"
          size="sm"
          disabled={openCount === 0}
          onClick={() => setAll(false)}
          leadingIcon={<ChevronsDownUp className="size-4" aria-hidden />}
        >
          Alle zuklappen
        </Button>
      </div>

      <div className="flex flex-col divide-y divide-line border-t border-line">
        {groups.map((building) => (
          <div key={building.id} className="py-2">
            <Panel
              id={buildingKey(building.id)}
              level="building"
              title={building.name}
              meta={`${roomCountLabel(building.roomCount)}, ${building.freeCount} frei`}
              open={isOpen(buildingKey(building.id))}
              onToggle={() => toggle(buildingKey(building.id))}
            >
              <div className="flex flex-col gap-1 pb-3">
                {building.floors.map((floor) => (
                  <Panel
                    key={floor.id}
                    id={floorKey(floor.id)}
                    level="floor"
                    title={floor.name}
                    meta={roomCountLabel(floor.rooms.length)}
                    open={isOpen(floorKey(floor.id))}
                    onToggle={() => toggle(floorKey(floor.id))}
                  >
                    <ul
                      aria-labelledby={`${floorKey(floor.id)}-title`}
                      className="grid gap-3 pt-1 pb-3 lg:grid-cols-2"
                    >
                      {floor.rooms.map((room) => (
                        <li key={room.id}>
                          <RoomCard room={room} status={statusOf(room, statuses)} />
                        </li>
                      ))}
                    </ul>
                  </Panel>
                ))}
              </div>
            </Panel>
          </div>
        ))}
      </div>
    </div>
  );
}
