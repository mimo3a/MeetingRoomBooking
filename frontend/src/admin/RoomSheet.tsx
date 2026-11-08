import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createRoom,
  deactivateRoom,
  updateRoom,
  type AccessType,
  type AdminBuilding,
  type AdminRoom,
  type DisplayType,
  type Orientation,
  type RoomRequest,
} from '@/api/admin';
import { fetchTags } from '@/api/rooms';
import {
  accessTypes,
  adminRoomsKey,
  buildingOfFloor,
  displayTypes,
  floorLocation,
  floorOptions,
  orientations,
  putRoomInCache,
  refreshFacilityData,
  tagsKey,
  treeIds,
} from '@/admin/facilities';
import {
  dayFocusOrder,
  fieldErrorCount,
  focusFirstError,
  goneText,
  isGone,
  moveToNotice,
  removeErrorText,
  roomValues,
  sameValues,
  saveErrors,
  toRoomRequest,
  validateRoom,
  type FormErrors,
  type RoomValues,
} from '@/admin/facilityForms';
import { FormSheet, type SheetControl } from '@/admin/FormSheet';
import { OpeningHoursField } from '@/admin/OpeningHoursField';
import { dayText, summarizeHours, toDayRows } from '@/admin/openingHours';
import { sortTags } from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ErrorSummary } from '@/components/ui/ErrorSummary';
import { Notice } from '@/components/ui/Notice';
import { SelectField } from '@/components/ui/SelectField';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextAreaField } from '@/components/ui/TextAreaField';
import { TextField } from '@/components/ui/TextField';
import { cn } from '@/lib/cn';

const FORM_ID = 'room-form';
const ids = {
  name: 'room-name',
  floor: 'room-floor',
  floorError: 'room-floor-error',
  seats: 'room-seats',
  doors: 'room-doors',
  display: 'room-display',
  walk: 'room-walk',
  orientation: 'room-orientation',
  access: (value: AccessType) => `room-access-${value}`,
  accessError: 'room-access-error',
  pin: 'room-pin',
  pickup: 'room-pickup',
  tags: 'room-tags',
  tag: (id: number) => `room-tag-${id}`,
  tagsError: 'room-tags-error',
  hoursMode: 'room-hours-mode',
  hoursHint: 'room-hours-hint',
  hoursError: 'room-hours-error',
  hours: 'room-hours',
  remove: 'room-deactivate',
  removeHint: 'room-deactivate-hint',
};

interface RoomSheetProps extends SheetControl {
  /** Fehlt beim Anlegen. */
  room?: AdminRoom;
  /** Vorauswahl beim Anlegen: das Stockwerk, unter dem „Raum anlegen“ stand. */
  floorId?: number;
  /** Alle Gebäude mit Stockwerken: Auswahl des Stockwerks, Öffnungszeiten des Gebäudes. */
  buildings: AdminBuilding[];
}

/**
 * Raum anlegen oder bearbeiten, mit allen festen Feldern aus `RoomRequest`: Name, Stockwerk,
 * Plätze, Türen, Anzeige, Gehzeit, Fensterseite, Zugangsart (mit Erklärsatz), Boxcode und
 * Abholhinweis nur bei Schlüsselbox, Eigenschaften (Student-Flag, barrierefrei, Lüftung,
 * Beschattung), Ausstattung (Tags) und optional eigene Öffnungszeiten. PUT ersetzt den Raum
 * vollständig, deshalb gehen Tags und Öffnungszeiten immer mit. Ab 768 px stehen kurze Felder zu
 * zweit, am Handy eines pro Zeile.
 *
 * Gelöscht wird ein Raum nie: „Raum deaktivieren“ (`DELETE`) setzt `active=false`, mit laufenden
 * oder künftigen Buchungen lehnt das Backend ab (409) und der Hinweis sagt warum.
 */
export function RoomSheet({
  room,
  floorId,
  buildings,
  open,
  onCancel,
  onDone,
  onCloseAutoFocus,
}: RoomSheetProps) {
  const queryClient = useQueryClient();
  const tags = useQuery({ queryKey: tagsKey, queryFn: fetchTags });
  const sortedTags = useMemo(() => (tags.data ? sortTags(tags.data) : undefined), [tags.data]);
  const options = useMemo(() => floorOptions(buildings), [buildings]);

  const hoursOfFloor = (id: string) =>
    (id && buildingOfFloor(buildings, Number(id))?.openingHours) || [];
  // Stand beim Öffnen: weicht `values` davon ab, fragt Schließen ohne Speichern nach
  const [initial] = useState<RoomValues>(() =>
    roomValues(room, floorId, hoursOfFloor(String(room?.floorId ?? floorId ?? ''))),
  );
  const [values, setValues] = useState<RoomValues>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [removeError, setRemoveError] = useState<string>();

  const building = values.floorId ? buildingOfFloor(buildings, Number(values.floorId)) : undefined;
  const buildingHours = building?.openingHours ?? [];
  const keybox = values.accessType === 'KEYBOX';
  // Ohne Schlüsselbox gehen Code und Hinweis beim Speichern verloren: vorher sagen. Gilt für
  // gespeicherte wie für gerade eingetippte Werte, auch für einen Abholhinweis, den ein Raum mit
  // anderer Zugangsart über die API bekommen hat (das Backend nimmt ihn dort an).
  const dropsKeyInfo = !keybox && Boolean(values.keyboxPin.trim() || values.keyPickupInfo.trim());
  const hoursErrorHere = !values.ownHours && Boolean(errors.openingHours);

  const focusOrder: [string, string][] = [
    ['name', ids.name],
    ['floorId', ids.floor],
    ['seats', ids.seats],
    ['doors', ids.doors],
    ['walkMinutes', ids.walk],
    ['accessType', ids.access(values.accessType || 'DIGITAL')],
    ['keyboxPin', ids.pin],
    ['keyPickupInfo', ids.pickup],
    ['tagIds', sortedTags?.[0] ? ids.tag(sortedTags[0].id) : ids.tags],
    ['openingHours', ids.hoursMode],
    ...dayFocusOrder(ids.hours),
  ];

  function gone() {
    if (room) {
      queryClient.setQueryData<AdminRoom[]>(adminRoomsKey, (old) =>
        old?.filter((entry) => entry.id !== room.id),
      );
    }
    refreshFacilityData(queryClient);
    toast.error(goneText('room'));
    onDone(room ? treeIds.addRoom(room.floorId) : treeIds.createBuilding);
  }

  const save = useMutation({
    mutationFn: (request: RoomRequest) =>
      room ? updateRoom(room.id, request) : createRoom(request),
    onSuccess: (saved) => {
      putRoomInCache(queryClient, saved);
      refreshFacilityData(queryClient);
      const reactivated = room && !room.active && saved.active;
      toast.success(
        reactivated
          ? `Raum „${saved.name}“ wieder aktiv`
          : `Raum „${saved.name}“ ${room ? 'gespeichert' : 'angelegt'}`,
      );
      onDone(treeIds.room(saved.id), { expandBuildingId: saved.buildingId });
    },
    onError: (failure, request) => {
      if (room && isGone(failure)) return gone();
      const answer = saveErrors(failure, 'room', { name: request.name });
      // Boxcode und Abholhinweis stehen nur bei Schlüsselbox im Formular
      const next =
        request.accessType === 'KEYBOX'
          ? answer
          : moveToNotice(answer, ['keyboxPin', 'keyPickupInfo']);
      if (next.tagIds) void queryClient.invalidateQueries({ queryKey: tagsKey });
      setErrors(next);
      focusFirstError(next, focusOrder);
    },
  });

  const deactivate = useMutation({
    mutationFn: () => deactivateRoom(room!.id),
    onSuccess: () => {
      putRoomInCache(queryClient, { ...room!, active: false });
      refreshFacilityData(queryClient);
      toast.success(`Raum „${room!.name}“ deaktiviert`, {
        description:
          'Niemand sieht oder bucht ihn mehr; vergangene Buchungen bleiben erhalten. Du kannst ihn wieder aktivieren.',
      });
      onDone(treeIds.room(room!.id));
    },
    onError: (failure) => {
      if (isGone(failure)) return gone();
      setRemoveError(removeErrorText(failure, 'room'));
    },
  });

  const pending = save.isPending || deactivate.isPending;
  const reactivating = save.isPending && room?.active === false && save.variables?.active;

  function change(patch: Partial<RoomValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  /** Anderes Stockwerk: Tage ohne eigene Zeit schlagen jetzt die Zeit des neuen Gebäudes vor. */
  function changeFloor(next: string) {
    const suggested = toDayRows([], hoursOfFloor(next));
    setValues((current) => ({
      ...current,
      floorId: next,
      hours: current.hours.map((row, index) =>
        row.set ? row : { ...(suggested[index] ?? row), set: false },
      ),
    }));
    setErrors({});
  }

  function toggleTag(tagId: number, checked: boolean) {
    change({
      tagIds: checked
        ? [...values.tagIds, tagId]
        : values.tagIds.filter((selected) => selected !== tagId),
    });
  }

  /** Speichern; `active` bleibt wie es ist, außer beim Wiederaktivieren. */
  function submit(active: boolean) {
    if (pending) return;
    const invalid = validateRoom(values);
    setErrors(invalid);
    setRemoveError(undefined);
    if (Object.keys(invalid).length > 0) {
      focusFirstError(invalid, focusOrder);
      return;
    }
    const request = toRoomRequest(values, active);
    // Ein inzwischen gelöschter Tag ergäbe 400; geladen ist die Liste die Wahrheit
    if (sortedTags) {
      request.tagIds = request.tagIds.filter((id) => sortedTags.some((tag) => tag.id === id));
    }
    save.mutate(request);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit(room?.active ?? true);
  }

  // Beim Anlegen der Ort, an dem „Raum anlegen“ stand; beim Bearbeiten der Name des Raums
  const startFloor = buildingOfFloor(buildings, floorId ?? -1)?.floors.find(
    (floor) => floor.id === floorId,
  );
  const startBuilding = startFloor ? buildingOfFloor(buildings, startFloor.id) : undefined;
  const location = room
    ? room.name
    : startFloor && startBuilding
      ? floorLocation(startBuilding, startFloor)
      : undefined;

  return (
    <FormSheet
      open={open}
      onCancel={onCancel}
      onCloseAutoFocus={onCloseAutoFocus}
      title={room ? 'Raum bearbeiten' : 'Raum anlegen'}
      description={location}
      formId={FORM_ID}
      pending={pending}
      saving={save.isPending && !reactivating}
      dirty={!sameValues(initial, values)}
      className="md:max-w-2xl!"
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-6 pt-2 pb-4">
        {room && !room.active && (
          <Notice role="status">
            Dieser Raum ist deaktiviert. Niemand sieht oder bucht ihn; „Speichern“ ändert daran
            nichts.
          </Notice>
        )}
        {building && !building.active && (
          <Notice role="status">
            Das Gebäude {building.name} ist deaktiviert. Seine Räume sieht und bucht niemand.
          </Notice>
        )}

        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
          <TextField
            id={ids.name}
            label="Name"
            hint="Raumcode und Name, z. B. „I-0.12 Besprechung“."
            value={values.name}
            error={errors.name}
            autoComplete="off"
            onChange={(event) => change({ name: event.target.value })}
          />
          <div className="flex flex-col gap-1.5">
            <SelectField
              id={ids.floor}
              label="Stockwerk"
              value={values.floorId}
              aria-invalid={errors.floorId ? true : undefined}
              aria-describedby={errors.floorId ? ids.floorError : undefined}
              onChange={(event) => changeFloor(event.target.value)}
              className={cn(errors.floorId && '[&_select]:border-danger')}
            >
              {!values.floorId && <option value="">Stockwerk wählen</option>}
              {options.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
            {errors.floorId && (
              <p id={ids.floorError} className="text-sm font-medium text-danger">
                {errors.floorId}
              </p>
            )}
          </div>
          <TextField
            id={ids.seats}
            label="Plätze"
            type="number"
            inputMode="numeric"
            min={1}
            value={values.seats}
            error={errors.seats}
            onChange={(event) => change({ seats: event.target.value })}
          />
          <TextField
            id={ids.doors}
            label="Türen"
            type="number"
            inputMode="numeric"
            min={1}
            value={values.doors}
            error={errors.doors}
            onChange={(event) => change({ doors: event.target.value })}
          />
          <SelectField
            id={ids.display}
            label="Anzeige"
            value={values.displayType}
            onChange={(event) => change({ displayType: event.target.value as DisplayType })}
          >
            {displayTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
          <TextField
            id={ids.walk}
            label="Gehzeit in Minuten"
            type="number"
            inputMode="numeric"
            min={0}
            hint="ab Haupteingang"
            value={values.walkMinutes}
            error={errors.walkMinutes}
            onChange={(event) => change({ walkMinutes: event.target.value })}
          />
          <SelectField
            id={ids.orientation}
            label="Fensterseite"
            value={values.orientation}
            onChange={(event) => change({ orientation: event.target.value as Orientation | '' })}
          >
            <option value="">Keine Angabe</option>
            {orientations.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
        </div>

        <fieldset
          className="min-w-0"
          aria-describedby={errors.accessType ? ids.accessError : undefined}
        >
          <legend className="text-sm font-medium text-ink">Zugangsart</legend>
          <div className="mt-1 border-b border-line">
            {accessTypes.map((option) => {
              const descriptionId = `${ids.access(option.value)}-description`;
              return (
                <label
                  key={option.value}
                  className="flex min-h-11 cursor-pointer items-start gap-3 border-t border-line py-3"
                >
                  <input
                    type="radio"
                    id={ids.access(option.value)}
                    name="room-access"
                    value={option.value}
                    checked={values.accessType === option.value}
                    onChange={() => change({ accessType: option.value })}
                    // Der Fehler hängt auch an jeder Option: die Beschreibung der Gruppe lesen
                    // nicht alle Screenreader vor, wenn der Fokus auf eine Option springt
                    aria-describedby={
                      errors.accessType ? `${descriptionId} ${ids.accessError}` : descriptionId
                    }
                    className="mt-0.5 size-5 shrink-0 cursor-pointer"
                  />
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-4 gap-y-0.5">
                    <span className="w-28 shrink-0 text-label font-semibold text-ink">
                      {option.label}
                    </span>
                    {/* Beschreibung statt Name: der Name bleibt kurz, der Satz kommt danach */}
                    <span
                      id={descriptionId}
                      aria-hidden="true"
                      className="min-w-0 flex-[1_1_16rem] text-sm text-ink-2"
                    >
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {errors.accessType && (
            <p id={ids.accessError} className="mt-2 text-sm font-medium text-danger">
              {errors.accessType}
            </p>
          )}
        </fieldset>

        {keybox && (
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            <TextField
              id={ids.pin}
              label="Boxcode"
              optional
              inputMode="numeric"
              autoComplete="off"
              hint="4 Ziffern. Nur die buchende Person sieht ihn bei ihrer Buchung."
              value={values.keyboxPin}
              error={errors.keyboxPin}
              onChange={(event) => change({ keyboxPin: event.target.value })}
            />
            <TextAreaField
              id={ids.pickup}
              label="Abholhinweis"
              optional
              hint="Wo die Box hängt und was mit dem Schlüssel zu tun ist."
              value={values.keyPickupInfo}
              error={errors.keyPickupInfo}
              onChange={(event) => change({ keyPickupInfo: event.target.value })}
              className="md:col-span-2"
            />
          </div>
        )}
        {dropsKeyInfo && (
          <Notice role="status">
            Boxcode und Abholhinweis gibt es nur bei der Schlüsselbox. Beim Speichern werden sie
            entfernt.
          </Notice>
        )}

        <div
          role="group"
          aria-label="Eigenschaften"
          className="flex flex-col items-start gap-y-1 sm:flex-row sm:flex-wrap sm:gap-x-6"
        >
          <Checkbox
            label="Für Studierende buchbar"
            checked={values.studentBookable}
            onChange={(event) => change({ studentBookable: event.target.checked })}
          />
          <Checkbox
            label="Barrierefrei"
            checked={values.accessible}
            onChange={(event) => change({ accessible: event.target.checked })}
          />
          <Checkbox
            label="Lüftung steuerbar"
            checked={values.hasVentilation}
            onChange={(event) => change({ hasVentilation: event.target.checked })}
          />
          <Checkbox
            label="Beschattung"
            checked={values.hasShading}
            onChange={(event) => change({ hasShading: event.target.checked })}
          />
        </div>

        <fieldset
          id={ids.tags}
          tabIndex={-1}
          className="min-w-0"
          aria-describedby={errors.tagIds ? ids.tagsError : undefined}
        >
          <legend className="text-sm font-medium text-ink">Ausstattung</legend>
          {sortedTags && sortedTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {sortedTags.map((tag) => (
                <Checkbox
                  key={tag.id}
                  id={ids.tag(tag.id)}
                  variant="chip"
                  label={tag.name}
                  checked={values.tagIds.includes(tag.id)}
                  onChange={(event) => toggleTag(tag.id, event.target.checked)}
                />
              ))}
            </div>
          )}
          {sortedTags && sortedTags.length === 0 && (
            <p className="mt-1 text-sm text-ink-2">Es gibt noch keine Tags.</p>
          )}
          {tags.isPending && (
            <div className="mt-2 flex flex-wrap gap-2" aria-hidden="true">
              {['w-24', 'w-32', 'w-28'].map((width) => (
                <Skeleton key={width} className={cn('h-11', width)} />
              ))}
            </div>
          )}
          {tags.isError && !sortedTags && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Notice role="status" className="min-w-0 flex-[1_1_16rem]">
                Die Ausstattung konnte nicht geladen werden. Beim Speichern bleibt sie, wie sie ist.
              </Notice>
              <Button variant="secondary" size="sm" onClick={() => tags.refetch()}>
                Erneut laden
              </Button>
            </div>
          )}
          <p className="mt-2 text-meta text-ink-2">Neue Tags legst du unter „Tags“ an.</p>
          {errors.tagIds && (
            <p id={ids.tagsError} className="mt-2 text-sm font-medium text-danger">
              {errors.tagIds}
            </p>
          )}
        </fieldset>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <SelectField
              id={ids.hoursMode}
              label="Öffnungszeiten"
              value={values.ownHours ? 'own' : 'building'}
              // Meldung des Servers zu den Öffnungszeiten, während „Wie das Gebäude“ gewählt ist
              aria-invalid={hoursErrorHere ? true : undefined}
              aria-describedby={
                hoursErrorHere ? `${ids.hoursHint} ${ids.hoursError}` : ids.hoursHint
              }
              onChange={(event) => change({ ownHours: event.target.value === 'own' })}
            >
              <option value="building">Wie das Gebäude</option>
              <option value="own">Eigene Zeiten für diesen Raum</option>
            </SelectField>
            <p id={ids.hoursHint} className="text-meta text-ink-2">
              {building
                ? `${building.name}: ${summarizeHours(buildingHours)}`
                : 'Es gelten die Zeiten des Gebäudes.'}
            </p>
          </div>
          {values.ownHours && (
            <OpeningHoursField
              idPrefix={ids.hours}
              legend="Eigene Öffnungszeiten"
              hint="Ein Haken bei „Wie das Gebäude“ übernimmt für diesen Tag die Zeit des Gebäudes."
              rows={values.hours}
              onChange={(hours) => change({ hours })}
              unsetLabel="Wie das Gebäude"
              unsetText={(weekday) => `Gebäude: ${dayText(buildingHours, weekday)}`}
              errors={errors}
            />
          )}
          {hoursErrorHere && (
            <p id={ids.hoursError} className="text-sm font-medium text-danger">
              {errors.openingHours}
            </p>
          )}
        </div>

        {errors.notice && (
          <Notice variant="danger" role="alert">
            {errors.notice}
          </Notice>
        )}
        <ErrorSummary count={fieldErrorCount(errors)} />

        {room && (
          <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
            {/* `wrap` an beiden Schaltflächen: Bei 320 px und 200 % Schrift ragte „Raum
                deaktivieren“ 58 px und „Wieder aktivieren“ 41 px über das Sheet (INT-46) */}
            {room.active ? (
              <>
                <Button
                  id={ids.remove}
                  variant="danger"
                  wrap
                  aria-describedby={ids.removeHint}
                  loading={deactivate.isPending}
                  loadingLabel="Raum wird deaktiviert"
                  disabled={save.isPending}
                  onClick={() => {
                    setRemoveError(undefined);
                    deactivate.mutate();
                  }}
                >
                  Raum deaktivieren
                </Button>
                <p id={ids.removeHint} className="text-meta text-ink-2">
                  Räume werden nie gelöscht, sondern deaktiviert, damit ihre Buchungen und die
                  Statistik erhalten bleiben; buchen kann den Raum danach niemand mehr. Mit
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
                  loadingLabel="Raum wird aktiviert"
                  disabled={pending && !reactivating}
                  onClick={() => submit(true)}
                >
                  Wieder aktivieren
                </Button>
                <p id={ids.removeHint} className="text-meta text-ink-2">
                  Speichert deine Eingaben und macht den Raum wieder buchbar.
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
