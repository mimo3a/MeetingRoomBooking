import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createBuilding,
  deactivateBuilding,
  updateBuilding,
  type AdminBuilding,
  type BuildingRequest,
} from '@/api/admin';
import {
  adminBuildingsKey,
  putBuildingInCache,
  refreshFacilityData,
  treeIds,
} from '@/admin/facilities';
import {
  buildingValues,
  dayFocusOrder,
  fieldErrorCount,
  focusFirstError,
  sameValues,
  goneText,
  isGone,
  removeErrorText,
  saveErrors,
  toBuildingRequest,
  validateBuilding,
  type BuildingValues,
  type FormErrors,
} from '@/admin/facilityForms';
import { FormSheet, type SheetControl } from '@/admin/FormSheet';
import { OpeningHoursField } from '@/admin/OpeningHoursField';
import { Button } from '@/components/ui/Button';
import { ErrorSummary } from '@/components/ui/ErrorSummary';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';

const FORM_ID = 'building-form';
const ids = {
  name: 'building-name',
  address: 'building-address',
  hours: 'building-hours',
  remove: 'building-deactivate',
  removeHint: 'building-deactivate-hint',
};
const focusOrder: [string, string][] = [
  ['name', ids.name],
  ['address', ids.address],
  // Meldung des Servers zu allen Tagen: die Gruppe; ein Fehler an einem Tag: dessen Zeitfeld
  ['openingHours', ids.hours],
  ...dayFocusOrder(ids.hours),
];

/**
 * Gebäude anlegen (`building` fehlt) oder bearbeiten: Name, Adresse und Öffnungszeiten je
 * Wochentag. Ein bestehendes Gebäude lässt sich deaktivieren (`DELETE`, das Backend löscht nie)
 * und wieder aktivieren (`PUT` mit `active: true`); laufende oder künftige Buchungen in seinen
 * Räumen verhindern das Deaktivieren (409).
 */
export function BuildingSheet({
  building,
  open,
  onCancel,
  onDone,
  onCloseAutoFocus,
}: SheetControl & { building?: AdminBuilding }) {
  const queryClient = useQueryClient();
  // Stand beim Öffnen: weicht `values` davon ab, fragt Schließen ohne Speichern nach
  const [initial] = useState<BuildingValues>(() => buildingValues(building));
  const [values, setValues] = useState<BuildingValues>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [removeError, setRemoveError] = useState<string>();

  function gone() {
    if (building) {
      queryClient.setQueryData<AdminBuilding[]>(adminBuildingsKey, (old) =>
        old?.filter((entry) => entry.id !== building.id),
      );
    }
    refreshFacilityData(queryClient);
    toast.error(goneText('building'));
    onDone(treeIds.createBuilding);
  }

  const save = useMutation({
    mutationFn: (request: BuildingRequest) =>
      building ? updateBuilding(building.id, request) : createBuilding(request),
    onSuccess: (saved) => {
      putBuildingInCache(queryClient, saved);
      refreshFacilityData(queryClient);
      const reactivated = building && !building.active && saved.active;
      toast.success(
        reactivated
          ? `Gebäude „${saved.name}“ wieder aktiv`
          : `Gebäude „${saved.name}“ ${building ? 'gespeichert' : 'angelegt'}`,
      );
      onDone(building ? treeIds.buildingEdit(saved.id) : treeIds.buildingToggle(saved.id));
    },
    onError: (failure, request) => {
      if (building && isGone(failure)) return gone();
      const next = saveErrors(failure, 'building', { name: request.name });
      setErrors(next);
      focusFirstError(next, focusOrder);
    },
  });

  const deactivate = useMutation({
    mutationFn: () => deactivateBuilding(building!.id),
    onSuccess: () => {
      putBuildingInCache(queryClient, { ...building!, active: false });
      refreshFacilityData(queryClient);
      toast.success(`Gebäude „${building!.name}“ deaktiviert`, {
        description: 'Seine Räume sieht und bucht niemand mehr. Du kannst es wieder aktivieren.',
      });
      onDone(treeIds.buildingEdit(building!.id));
    },
    onError: (failure) => {
      if (isGone(failure)) return gone();
      setRemoveError(removeErrorText(failure, 'building'));
    },
  });

  const pending = save.isPending || deactivate.isPending;
  // „Wieder aktivieren“ speichert ebenfalls; der Spinner gehört dann dieser Schaltfläche
  const reactivating = save.isPending && building?.active === false && save.variables?.active;

  function change(patch: Partial<BuildingValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  /** Speichern; `active` bleibt wie es ist, außer beim Wiederaktivieren. */
  function submit(active: boolean) {
    if (pending) return;
    const invalid = validateBuilding(values);
    setErrors(invalid);
    setRemoveError(undefined);
    if (Object.keys(invalid).length > 0) {
      focusFirstError(invalid, focusOrder);
      return;
    }
    save.mutate(toBuildingRequest(values, active));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit(building?.active ?? true);
  }

  return (
    <FormSheet
      open={open}
      onCancel={onCancel}
      onCloseAutoFocus={onCloseAutoFocus}
      title={building ? 'Gebäude bearbeiten' : 'Gebäude anlegen'}
      description={building?.name}
      formId={FORM_ID}
      pending={pending}
      saving={save.isPending && !reactivating}
      dirty={!sameValues(initial, values)}
      className="md:max-w-xl!"
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-5 pt-2 pb-4">
        {building && !building.active && (
          <Notice role="status">
            Dieses Gebäude ist deaktiviert. Seine Räume sieht und bucht niemand.
          </Notice>
        )}
        <TextField
          id={ids.name}
          label="Name"
          hint="Zum Beispiel „MCI IV“."
          value={values.name}
          error={errors.name}
          autoComplete="off"
          onChange={(event) => change({ name: event.target.value })}
        />
        <TextField
          id={ids.address}
          label="Adresse"
          optional
          value={values.address}
          error={errors.address}
          autoComplete="off"
          onChange={(event) => change({ address: event.target.value })}
        />
        <OpeningHoursField
          idPrefix={ids.hours}
          legend="Öffnungszeiten"
          hint="Gelten für alle Räume im Gebäude; ein Raum kann eigene Zeiten haben."
          rows={values.hours}
          onChange={(hours) => change({ hours })}
          unsetLabel="Geschlossen"
          errors={errors}
        />
        {errors.notice && (
          <Notice variant="danger" role="alert">
            {errors.notice}
          </Notice>
        )}
        <ErrorSummary count={fieldErrorCount(errors)} />

        {building && (
          <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
            {/* `wrap` an beiden Schaltflächen: Bei 320 px und 200 % Schrift ragte „Gebäude
                deaktivieren“ 105 px und „Wieder aktivieren“ 41 px über das Sheet (INT-46) */}
            {building.active ? (
              <>
                <Button
                  id={ids.remove}
                  variant="danger"
                  wrap
                  aria-describedby={ids.removeHint}
                  loading={deactivate.isPending}
                  loadingLabel="Gebäude wird deaktiviert"
                  disabled={save.isPending}
                  onClick={() => {
                    setRemoveError(undefined);
                    deactivate.mutate();
                  }}
                >
                  Gebäude deaktivieren
                </Button>
                <p id={ids.removeHint} className="text-meta text-ink-2">
                  Gebäude werden nicht gelöscht, sondern deaktiviert: Stockwerke, Räume und
                  vergangene Buchungen bleiben erhalten, buchen kann dort niemand mehr. Mit
                  laufenden oder künftigen Buchungen geht das erst, wenn sie vorbei oder storniert
                  sind.
                </p>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  wrap
                  aria-describedby={ids.removeHint}
                  loading={Boolean(reactivating)}
                  loadingLabel="Gebäude wird aktiviert"
                  disabled={pending && !reactivating}
                  onClick={() => submit(true)}
                >
                  Wieder aktivieren
                </Button>
                <p id={ids.removeHint} className="text-meta text-ink-2">
                  Speichert deine Eingaben und macht die Räume im Gebäude wieder buchbar, außer
                  denen, die selbst deaktiviert sind.
                </p>
              </>
            )}
            {removeError && (
              <Notice variant="danger" role="alert" className="self-stretch">
                {removeError}
              </Notice>
            )}
          </div>
        )}
      </form>
    </FormSheet>
  );
}
