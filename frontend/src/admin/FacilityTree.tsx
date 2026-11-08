import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import type { AdminBuilding, AdminFloor, AdminRoom } from '@/api/admin';
import {
  accessTypeLabel,
  floorTitle,
  levelText,
  seatsLabel,
  treeIds,
  type BuildingNode,
  type FloorNode,
} from '@/admin/facilities';
import { roomCountLabel } from '@/rooms/roomFacts';
import { splitRoomName } from '@/timeline/labels';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

export interface FacilityTreeActions {
  onToggle: (buildingId: number) => void;
  onEditBuilding: (building: AdminBuilding) => void;
  onAddFloor: (building: AdminBuilding) => void;
  onEditFloor: (building: AdminBuilding, floor: AdminFloor) => void;
  onAddRoom: (building: AdminBuilding, floor: AdminFloor) => void;
  onEditRoom: (room: AdminRoom) => void;
}

interface FacilityTreeProps extends FacilityTreeActions {
  nodes: BuildingNode[];
  expanded: ReadonlySet<number>;
}

/** „Deaktiviert“ als Wort, nie nur als blassere Zeile. */
function InactiveMark() {
  return <span className="text-sm font-medium text-ink-2">Deaktiviert</span>;
}

/**
 * Name einer Zeile mit mehreren Teilen für Screenreader, mit Kommas dazwischen. Als `aria-label`,
 * weil Browser zwischen Flex-Elementen eigene Leerzeichen einfügen („MCI I , Adresse“); er
 * beginnt mit dem sichtbaren Namen (WCAG 2.5.3).
 */
function spokenName(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(', ');
}

/**
 * Baum Gebäude → Stockwerk → Raum als Zeilen mit Haarlinien (Muster „Disclosure“ wie in der
 * Raumliste, kein `role="tree"`): Jedes Gebäude ist eine Überschrift mit Schaltfläche
 * (`aria-expanded`, `aria-controls`), Tab und Enter bzw. Leertaste reichen zur Bedienung. Darin die
 * Stockwerke von unten nach oben mit ihren Räumen; jeder Raum ist eine Schaltfläche, die sein
 * Formular öffnet. „Stockwerk anlegen“ und „Raum anlegen“ stehen am Ende ihrer Gruppe, dort, wo
 * das Neue erscheint. Zugeklappt wird der Inhalt nicht gerendert.
 *
 * Große Schrift am Handy (INT-46): Die Einrückungen sind höchstens 8,75 bzw. 6,25 % der
 * Fensterbreite (bei 320 px 28 und 20 px wie gezeichnet); sie wuchsen sonst mit der Schrift (200 %:
 * 56 und 40 px), und Raumnamen brachen mitten im Wort um. „Stockwerk anlegen“ und „Raum anlegen“
 * brechen um (`wrap`), Plätze und Zugangsart einer Raumzeile ebenso; vorher scrollte die Seite bei
 * 320 px seitlich (150 %: 47 px, 200 %: 169 px).
 */
export function FacilityTree({ nodes, expanded, ...actions }: FacilityTreeProps) {
  return (
    <ul className="border-b border-line">
      {nodes.map((node) => (
        <BuildingItem
          key={node.building.id}
          node={node}
          open={expanded.has(node.building.id)}
          {...actions}
        />
      ))}
    </ul>
  );
}

function BuildingItem({
  node,
  open,
  onToggle,
  onEditBuilding,
  onAddFloor,
  ...actions
}: FacilityTreeActions & { node: BuildingNode; open: boolean }) {
  const { building, floors, roomCount } = node;
  const contentId = treeIds.buildingContent(building.id);
  return (
    <li className="border-t border-line">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
        <h2 className="min-w-0 flex-[1_1_12rem]">
          <button
            id={treeIds.buildingToggle(building.id)}
            type="button"
            aria-expanded={open}
            aria-controls={contentId}
            // Reihenfolge wie sichtbar: Name, „Deaktiviert“, Adresse, Zahl der Räume
            aria-label={spokenName(
              building.name,
              !building.active && 'deaktiviert',
              building.address,
              roomCountLabel(roomCount),
            )}
            onClick={() => onToggle(building.id)}
            className={cn(
              // Die Fläche unter dem Mauszeiger beginnt an der Haarlinie, nicht 8 px links davon
              'flex min-h-14 w-full cursor-pointer items-center gap-2.5 rounded-control pr-2 text-left',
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
            {/* Am Handy stehen Adresse und Zahl der Räume unter dem Namen, ab 640 px die Zahl rechts.
                `min-w-0` an jedem Flex-Element mit Text: sonst bricht ein langes Wort nicht um,
                sondern schiebt die Zeile über den Rand. Die Leerzeichen zwischen den Teilen
                zeichnet Flex nicht, im Text der Seite trennen sie aber die Wörter („MCI I
                Universitätsstraße“ statt „MCI IUniversitätsstraße“); axe vergleicht diesen Text
                mit dem `aria-label` (WCAG 2.5.3, Beschriftung im Namen) */}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 py-1.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2.5">
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
                <span className="schild min-w-0 text-2xl wrap-anywhere hyphens-auto text-ink">
                  {building.name}
                </span>
                {!building.active && (
                  <>
                    {' '}
                    <InactiveMark />
                  </>
                )}
              </span>{' '}
              <span className="min-w-0 text-sm wrap-anywhere hyphens-auto text-ink-2">
                {building.address}
                <span className="tnum sm:hidden">
                  {building.address && ' · '}
                  {roomCountLabel(roomCount)}
                </span>
              </span>
            </span>{' '}
            <span className="tnum hidden shrink-0 text-sm text-ink-2 sm:block">
              {roomCountLabel(roomCount)}
            </span>
          </button>
        </h2>
        {/* Eine Form für alle „Bearbeiten“ im Baum: umrandet, klein, rechtsbündig */}
        <Button
          id={treeIds.buildingEdit(building.id)}
          variant="secondary"
          size="sm"
          aria-label={`${building.name} bearbeiten`}
          onClick={() => onEditBuilding(building)}
        >
          Bearbeiten
        </Button>
      </div>

      {open && (
        <div id={contentId} className="pb-3">
          {floors.length === 0 && (
            <p className="border-t border-line py-3 pl-[min(1.75rem,8.75vw)] text-sm text-ink-2">
              Noch keine Stockwerke.
            </p>
          )}
          {floors.map((floorNode) => (
            <FloorGroup
              key={floorNode.floor.id}
              building={building}
              node={floorNode}
              {...actions}
            />
          ))}
          <div className="border-t border-line pt-2 pl-[min(1.25rem,6.25vw)]">
            <Button
              id={treeIds.addFloor(building.id)}
              variant="ghost"
              wrap
              leadingIcon={<Plus className="size-5" aria-hidden />}
              onClick={() => onAddFloor(building)}
            >
              {/* Sichtbar mit weichem Trennstrich: Bei 320 px und 200 % passt „Stockwerk“ neben dem
                  Zeichen nicht in die Zeile. Vorgelesen wird der Name ohne (wie die Tab-Leiste);
                  als `aria-label` neben dem Text mit Trennstrich meldete axe, dass der sichtbare
                  Text nicht im Namen steht (label-content-name-mismatch) */}
              <span aria-hidden="true">Stock&shy;werk anlegen</span>
              <span className="sr-only">Stockwerk anlegen in {building.name}</span>
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function FloorGroup({
  building,
  node,
  onEditFloor,
  onAddRoom,
  onEditRoom,
}: Pick<FacilityTreeActions, 'onEditFloor' | 'onAddRoom' | 'onEditRoom'> & {
  building: AdminBuilding;
  node: FloorNode;
}) {
  const { floor, rooms } = node;
  const title = floorTitle(floor);
  const headingId = `floor-${floor.id}-title`;
  return (
    // Eine Gruppe, keine Landmarke: eine Region je Stockwerk füllte die Liste der Landmarken der
    // Screenreader mit Dutzenden Einträgen. Die Überschrift (h3) bleibt das Sprungziel.
    <div role="group" aria-labelledby={headingId} className="border-t border-line">
      {/* Am Handy rücken die Aktionen unter den Titel */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 py-1.5 pl-[min(1.75rem,8.75vw)]">
        <h3
          id={headingId}
          className="min-w-0 flex-[1_1_12rem] text-sm font-semibold wrap-anywhere hyphens-auto text-ink-2"
        >
          {title}{' '}
          <span className="tnum font-normal">
            · {levelText(floor.level)} · {roomCountLabel(rooms.length)}
          </span>
        </h3>
        <div className="-ml-3 flex flex-wrap gap-2 md:ml-0">
          <Button
            id={treeIds.addRoom(floor.id)}
            variant="ghost"
            wrap
            leadingIcon={<Plus className="size-5" aria-hidden />}
            aria-label={`Raum anlegen in ${building.name}, ${title}`}
            onClick={() => onAddRoom(building, floor)}
          >
            Raum anlegen
          </Button>
          <Button
            id={treeIds.floorEdit(floor.id)}
            variant="secondary"
            size="sm"
            className="self-center"
            aria-label={`${title} in ${building.name} bearbeiten`}
            onClick={() => onEditFloor(building, floor)}
          >
            Bearbeiten
          </Button>
        </div>
      </div>
      {rooms.length > 0 ? (
        <ul aria-labelledby={headingId}>
          {rooms.map((room) => (
            <RoomRow key={room.id} room={room} onEdit={() => onEditRoom(room)} />
          ))}
        </ul>
      ) : (
        <p className="border-t border-line py-3 pl-[min(1.75rem,8.75vw)] text-sm text-ink-2">
          Noch keine Räume.
        </p>
      )}
    </div>
  );
}

/**
 * Ein Raum als Zeile: Code in der Schildstimme, Name, rechts Plätze und Zugangsart. Die ganze
 * Zeile ist die Schaltfläche, die das Formular öffnet; ihr Name beginnt mit dem Raumnamen.
 */
function RoomRow({ room, onEdit }: { room: AdminRoom; onEdit: () => void }) {
  // Dieselbe Zerlegung wie Raumseite, Raumliste und Zeitplan: „I-1.04“ allein ist ein Code
  const { code, label } = splitRoomName(room.name);
  return (
    <li className="border-t border-line">
      <button
        id={treeIds.room(room.id)}
        type="button"
        onClick={onEdit}
        aria-label={spokenName(
          room.name,
          !room.active && 'deaktiviert',
          seatsLabel(room.seats),
          accessTypeLabel(room.accessType),
          'bearbeiten',
        )}
        className={cn(
          'flex min-h-12 w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-0.5 py-2 pr-2 pl-[min(1.75rem,8.75vw)] text-left',
          'transition-[background-color] duration-fast ease-out-strong hover:bg-surface-2 active:bg-surface-2',
        )}
      >
        {/* Leerzeichen zwischen den Teilen wie beim Gebäude: Flex zeichnet sie nicht, im Text der
            Seite trennen sie Code, Name und Angaben */}
        <span className="flex min-w-0 flex-[1_1_12rem] flex-wrap items-baseline gap-x-2">
          {code && (
            <>
              <span className="schild min-w-0 text-xl wrap-anywhere hyphens-auto text-ink">
                {code}
              </span>{' '}
            </>
          )}
          {label && (
            <span className="min-w-0 text-base wrap-anywhere hyphens-auto text-ink">{label}</span>
          )}
          {!room.active && (
            <>
              {' '}
              <InactiveMark />
            </>
          )}
        </span>{' '}
        <span className="tnum flex max-w-full shrink-0 items-center gap-2 text-sm text-ink-2">
          {seatsLabel(room.seats)} · {accessTypeLabel(room.accessType)}
          {/* Die Zeile öffnet das Formular: ein Winkel zeigt, dass sie weiterführt */}
          <ChevronRight className="size-5 text-ink-3" aria-hidden />
        </span>
      </button>
    </li>
  );
}
