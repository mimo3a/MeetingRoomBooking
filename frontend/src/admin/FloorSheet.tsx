import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createFloor,
  deleteFloor,
  updateFloor,
  type AdminBuilding,
  type AdminFloor,
  type FloorRequest,
} from '@/api/admin';
import {
  dropFloorFromCache,
  floorTitle,
  putFloorInCache,
  refreshFacilityData,
  treeIds,
} from '@/admin/facilities';
import { roomCountLabel } from '@/rooms/roomFacts';
import {
  floorValues,
  fieldErrorCount,
  focusFirstError,
  sameValues,
  goneText,
  isGone,
  removeErrorText,
  saveErrors,
  toFloorRequest,
  validateFloor,
  type FloorValues,
  type FormErrors,
} from '@/admin/facilityForms';
import { FormSheet, type SheetControl } from '@/admin/FormSheet';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorSummary } from '@/components/ui/ErrorSummary';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';

const FORM_ID = 'floor-form';
const ids = { level: 'floor-level', name: 'floor-name', remove: 'floor-delete' };
const focusOrder: [string, string][] = [
  ['level', ids.level],
  ['name', ids.name],
];

/** Wie das Stockwerk ohne eigenen Namen hieße, solange die Ebene eine ganze Zahl ist. */
function nameHint(level: string): string {
  const text = level.trim();
  return /^-?\d+$/.test(text)
    ? `Ohne Namen heißt es „${floorTitle({ level: Number(text), name: null })}“.`
    : 'Ohne Namen heißt es nach der Ebene.';
}

interface FloorSheetProps extends SheetControl {
  /** Das Gebäude des Stockwerks; lässt sich nach dem Anlegen nicht mehr ändern (Backend). */
  building: AdminBuilding;
  /** Fehlt beim Anlegen. */
  floor?: AdminFloor;
  /** Räume auf dem Stockwerk, auch deaktivierte; `undefined`, solange die Liste fehlt. */
  roomCount?: number;
}

/**
 * Stockwerk anlegen oder bearbeiten: Ebene und Name. Löschen geht nur ohne Räume, auch
 * deaktivierte zählen (`FloorService.delete`); dann fragt ein Dialog nach, weil es endgültig ist.
 * Mit Räumen steht statt der Schaltfläche, was zu tun ist.
 */
export function FloorSheet({
  building,
  floor,
  roomCount,
  open,
  onCancel,
  onDone,
  onCloseAutoFocus,
}: FloorSheetProps) {
  const queryClient = useQueryClient();
  // Stand beim Öffnen: weicht `values` davon ab, fragt Schließen ohne Speichern nach
  const [initial] = useState<FloorValues>(() => floorValues(floor));
  const [values, setValues] = useState<FloorValues>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removeError, setRemoveError] = useState<string>();
  // Ob es das Stockwerk nach dem Dialog noch gibt; danach richtet sich der Fokus
  const removed = useRef(false);
  const title = floor ? floorTitle(floor) : undefined;

  function gone() {
    removed.current = true;
    if (floor) dropFloorFromCache(queryClient, floor.id);
    refreshFacilityData(queryClient);
    toast.error(goneText('floor'));
    setConfirmOpen(false);
    onDone(treeIds.addFloor(building.id), { expandBuildingId: building.id });
  }

  const save = useMutation({
    mutationFn: (request: FloorRequest) =>
      floor ? updateFloor(floor.id, request) : createFloor(request),
    onSuccess: (saved) => {
      putFloorInCache(queryClient, saved);
      refreshFacilityData(queryClient);
      toast.success(`Stockwerk „${floorTitle(saved)}“ ${floor ? 'gespeichert' : 'angelegt'}`, {
        description: floor ? undefined : `In ${building.name}.`,
      });
      onDone(treeIds.floorEdit(saved.id), { expandBuildingId: building.id });
    },
    onError: (failure, request) => {
      if (floor && isGone(failure)) return gone();
      const next = saveErrors(failure, 'floor', { level: request.level });
      setErrors(next);
      focusFirstError(next, focusOrder);
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteFloor(floor!.id),
    onSuccess: () => {
      removed.current = true;
      dropFloorFromCache(queryClient, floor!.id);
      refreshFacilityData(queryClient);
      toast.success(`Stockwerk „${title}“ gelöscht`);
      setConfirmOpen(false);
      onDone(treeIds.addFloor(building.id), { expandBuildingId: building.id });
    },
    onError: (failure) => {
      if (isGone(failure)) return gone();
      setRemoveError(removeErrorText(failure, 'floor'));
    },
  });

  const pending = save.isPending || remove.isPending;

  function change(patch: Partial<FloorValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const invalid = validateFloor(values);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) {
      focusFirstError(invalid, focusOrder);
      return;
    }
    save.mutate(toFloorRequest(values, building.id));
  }

  return (
    <FormSheet
      open={open}
      onCancel={onCancel}
      onCloseAutoFocus={onCloseAutoFocus}
      title={floor ? 'Stockwerk bearbeiten' : 'Stockwerk anlegen'}
      description={floor ? `${building.name} · ${title}` : `In ${building.name}`}
      formId={FORM_ID}
      pending={pending}
      saving={save.isPending}
      dirty={!sameValues(initial, values)}
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-5 pt-2 pb-4">
        <TextField
          id={ids.level}
          label="Ebene"
          type="number"
          step={1}
          hint="0 ist das Erdgeschoss, 1 das 1. Obergeschoss, -1 das 1. Untergeschoss."
          value={values.level}
          error={errors.level}
          onChange={(event) => change({ level: event.target.value })}
          className="md:max-w-48"
        />
        <TextField
          id={ids.name}
          label="Name"
          optional
          hint={nameHint(values.level)}
          value={values.name}
          error={errors.name}
          autoComplete="off"
          onChange={(event) => change({ name: event.target.value })}
        />
        {errors.notice && (
          <Notice variant="danger" role="alert">
            {errors.notice}
          </Notice>
        )}
        <ErrorSummary count={fieldErrorCount(errors)} />

        {floor && (
          <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
            {roomCount ? (
              <Notice role="status" className="self-stretch">
                {roomCount === 1
                  ? 'Löschen geht nur ohne Räume, auch deaktivierte zählen. Hier liegt 1 Raum; verschiebe ihn zuerst auf ein anderes Stockwerk.'
                  : `Löschen geht nur ohne Räume, auch deaktivierte zählen. Hier liegen ${roomCountLabel(roomCount)}; verschiebe sie zuerst auf ein anderes Stockwerk.`}
              </Notice>
            ) : (
              // `wrap`: Bei 320 px und 200 % Schrift ragte „Stockwerk löschen“ 55 px über das
              // Sheet (INT-46)
              <Button
                id={ids.remove}
                variant="danger"
                wrap
                disabled={save.isPending}
                onClick={() => {
                  setRemoveError(undefined);
                  remove.reset();
                  removed.current = false;
                  setConfirmOpen(true);
                }}
              >
                Stockwerk löschen
              </Button>
            )}
          </div>
        )}
      </form>

      {floor && (
        <Dialog
          open={confirmOpen}
          onOpenChange={(next) => {
            // Läuft das Löschen, hält „Behalten“ es nicht mehr auf
            if (!next && remove.isPending) return;
            setConfirmOpen(next);
          }}
          title={`Stockwerk „${title}“ löschen?`}
          description="Es verschwindet aus der Verwaltung. Das lässt sich nicht rückgängig machen."
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // Gelöscht: das Sheet schließt mit und setzt den Fokus selbst
            if (!removed.current) document.getElementById(ids.remove)?.focus();
          }}
          actions={
            <>
              {/* `wrap` wie alle Aktionen in Dialogen (große Schrift, INT-46) */}
              <Button
                variant="ghost"
                wrap
                disabled={remove.isPending}
                onClick={() => setConfirmOpen(false)}
              >
                Behalten
              </Button>
              <Button
                variant="danger"
                wrap
                loading={remove.isPending}
                loadingLabel="Stockwerk wird gelöscht"
                onClick={() => {
                  if (!remove.isPending) remove.mutate();
                }}
              >
                Löschen
              </Button>
            </>
          }
        >
          {removeError && (
            <Notice variant="danger" role="alert">
              {removeError}
            </Notice>
          )}
        </Dialog>
      )}
    </FormSheet>
  );
}
