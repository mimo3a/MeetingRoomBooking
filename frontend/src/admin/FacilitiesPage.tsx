import { useQuery } from '@tanstack/react-query';
import { Building2, CloudOff, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAdminBuildings,
  fetchAdminRooms,
  type AdminBuilding,
  type AdminFloor,
  type AdminRoom,
} from '@/api/admin';
import { AdminSection } from '@/admin/AdminSection';
import { BuildingSheet } from '@/admin/BuildingSheet';
import { adminBuildingsKey, adminRoomsKey, buildFacilityTree, treeIds } from '@/admin/facilities';
import { roomCountLabel } from '@/rooms/roomFacts';
import { FacilityTree } from '@/admin/FacilityTree';
import { FloorSheet } from '@/admin/FloorSheet';
import type { SheetControl } from '@/admin/FormSheet';
import { RoomSheet } from '@/admin/RoomSheet';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { loadErrorText } from '@/lib/loadError';

/**
 * Was gerade im Sheet bearbeitet wird. Die Daten sind der Stand beim Öffnen: ändert eine spätere
 * Antwort die Liste, bleibt das Formular beim Objekt, das man angeklickt hat.
 */
type SheetTarget =
  | { kind: 'building'; building?: AdminBuilding }
  | { kind: 'floor'; building: AdminBuilding; floor?: AdminFloor }
  | { kind: 'room'; room?: AdminRoom; floorId?: number };

interface OpenSheet {
  target: SheetTarget;
  /** Neuer Schlüssel je Öffnen: das Formular beginnt frisch. */
  key: number;
  /** Schaltfläche, die das Sheet geöffnet hat; dorthin geht der Fokus beim Abbrechen. */
  opener: string;
}

/**
 * Startseite der Verwaltung: Gebäude, Stockwerke und Räume als aufklappbarer Baum. Anlegen und
 * Bearbeiten laufen in einem Sheet (am Handy von unten, einspaltig). Nach dem Speichern springt
 * der Fokus auf die bearbeitete oder neue Zeile, nach dem Abbrechen zurück auf die Schaltfläche,
 * die das Sheet geöffnet hat. Quelle sind die Admin-Listen (`GET /admin/buildings`,
 * `GET /admin/rooms`), die auch deaktivierte Gebäude und Räume enthalten.
 */
export function FacilitiesPage() {
  const buildings = useQuery({ queryKey: adminBuildingsKey, queryFn: fetchAdminBuildings });
  const rooms = useQuery({ queryKey: adminRoomsKey, queryFn: fetchAdminRooms });
  const tree = useMemo(
    () =>
      buildings.data && rooms.data ? buildFacilityTree(buildings.data, rooms.data) : undefined,
    [buildings.data, rooms.data],
  );

  const [expanded, setExpanded] = useState<ReadonlySet<number>>(() => new Set());
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetCount = useRef(0);
  // Wohin der Fokus nach dem Schließen geht, und ein Ziel, das erst nach dem nächsten Rendern da ist
  const focusAfter = useRef<string | null>(null);
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingFocus.current) return;
    const target = document.getElementById(pendingFocus.current);
    if (!target) return;
    target.focus();
    pendingFocus.current = null;
  });

  function focusById(id: string) {
    const target = document.getElementById(id);
    if (target) {
      target.focus();
      pendingFocus.current = null;
    } else {
      // Zum Beispiel eine Zeile in einem Gebäude, das gerade erst aufklappt
      pendingFocus.current = id;
    }
  }

  function toggle(buildingId: number) {
    // Wer selbst auf- oder zuklappt, hat den Fokus, wo er ihn haben will; ein Ziel, das nach dem
    // Schließen eines Sheets nicht erschienen ist, darf ihn danach nicht mehr wegziehen
    pendingFocus.current = null;
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(buildingId)) next.add(buildingId);
      return next;
    });
  }

  function openSheet(target: SheetTarget, opener: string) {
    focusAfter.current = null;
    pendingFocus.current = null;
    sheetCount.current += 1;
    setSheet({ target, key: sheetCount.current, opener });
    setSheetOpen(true);
  }

  const control: SheetControl = {
    open: sheetOpen,
    onCancel: () => {
      focusAfter.current = sheet?.opener ?? null;
      setSheetOpen(false);
    },
    onDone: (focusId, options) => {
      // Ein Raum, der in ein zugeklapptes Gebäude umgezogen ist, soll danach zu sehen sein
      const buildingId = options?.expandBuildingId;
      if (buildingId !== undefined) {
        setExpanded((current) =>
          current.has(buildingId) ? current : new Set([...current, buildingId]),
        );
      }
      focusAfter.current = focusId;
      setSheetOpen(false);
    },
    // Das Sheet hat keinen Radix-Auslöser; ohne das läge der Fokus danach auf body
    onCloseAutoFocus: (event) => {
      event.preventDefault();
      focusById(focusAfter.current ?? sheet?.opener ?? treeIds.createBuilding);
    },
  };

  /** Räume auf einem Stockwerk nach dem aktuellen Stand, auch deaktivierte (fürs Löschen). */
  function roomCountOn(floorId: number): number | undefined {
    return rooms.data?.filter((room) => room.floorId === floorId).length;
  }

  const roomTotal = tree?.reduce((sum, node) => sum + node.roomCount, 0) ?? 0;
  const anyError = buildings.isError || rooms.isError;

  function retry() {
    if (buildings.isError) void buildings.refetch();
    if (rooms.isError) void rooms.refetch();
  }

  return (
    <AdminSection
      id="admin-heading"
      title="Verwaltung"
      context="Gebäude, Stockwerke und Räume"
      aside={
        // `wrap`: Bei großer Schrift am Handy (320 px, 200 %) bricht die Beschriftung um, statt die
        // Seite 107 px seitlich scrollen zu lassen (INT-46)
        <Button
          id={treeIds.createBuilding}
          wrap
          leadingIcon={<Plus className="size-5" aria-hidden />}
          onClick={() => openSheet({ kind: 'building' }, treeIds.createBuilding)}
        >
          Gebäude anlegen
        </Button>
      }
    >
      <div>
        {!tree && !anyError && (
          <>
            <p role="status" className="sr-only">
              Gebäude und Räume werden geladen
            </p>
            <ul aria-hidden="true" className="border-b border-line">
              {Array.from({ length: 4 }, (_, index) => (
                <li key={index} className="flex items-center gap-4 border-t border-line py-4">
                  <Skeleton className="size-5" />
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="ml-auto hidden h-11 w-28 sm:block" />
                </li>
              ))}
            </ul>
          </>
        )}

        {!tree && anyError && (
          <EmptyState
            icon={<CloudOff className="size-6" />}
            title="Gebäude und Räume konnten nicht geladen werden"
            description={loadErrorText(buildings.error ?? rooms.error)}
            action={
              <Button variant="secondary" onClick={retry}>
                Erneut laden
              </Button>
            }
          />
        )}

        {tree && tree.length === 0 && (
          <EmptyState
            icon={<Building2 className="size-6" />}
            title="Noch keine Gebäude"
            description="Lege mit „Gebäude anlegen“ das erste an. Darin kommen dann Stockwerke und Räume dazu."
          />
        )}

        {tree && tree.length > 0 && (
          <>
            {anyError && (
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Notice role="status" className="min-w-0 flex-[1_1_16rem]">
                  Die Liste konnte gerade nicht aktualisiert werden und ist vielleicht nicht mehr
                  aktuell.
                </Notice>
                <Button variant="secondary" size="sm" onClick={retry}>
                  Erneut laden
                </Button>
              </div>
            )}
            <p className="tnum pb-3 text-sm text-ink-2">
              {tree.length === 1 ? '1 Gebäude' : `${tree.length} Gebäude`},{' '}
              {roomCountLabel(roomTotal)}
            </p>
            <FacilityTree
              nodes={tree}
              expanded={expanded}
              onToggle={toggle}
              onEditBuilding={(building) =>
                openSheet({ kind: 'building', building }, treeIds.buildingEdit(building.id))
              }
              onAddFloor={(building) =>
                openSheet({ kind: 'floor', building }, treeIds.addFloor(building.id))
              }
              onEditFloor={(building, floor) =>
                openSheet({ kind: 'floor', building, floor }, treeIds.floorEdit(floor.id))
              }
              onAddRoom={(_building, floor) =>
                openSheet({ kind: 'room', floorId: floor.id }, treeIds.addRoom(floor.id))
              }
              onEditRoom={(room) => openSheet({ kind: 'room', room }, treeIds.room(room.id))}
            />
          </>
        )}
      </div>

      {sheet?.target.kind === 'building' && (
        <BuildingSheet key={sheet.key} building={sheet.target.building} {...control} />
      )}
      {sheet?.target.kind === 'floor' && (
        <FloorSheet
          key={sheet.key}
          building={sheet.target.building}
          floor={sheet.target.floor}
          roomCount={sheet.target.floor ? roomCountOn(sheet.target.floor.id) : undefined}
          {...control}
        />
      )}
      {sheet?.target.kind === 'room' && (
        <RoomSheet
          key={sheet.key}
          room={sheet.target.room}
          floorId={sheet.target.floorId}
          buildings={buildings.data ?? []}
          {...control}
        />
      )}
    </AdminSection>
  );
}
