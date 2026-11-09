import type { Ref } from 'react';
import type { Building, Tag } from '@/api/rooms';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Notice } from '@/components/ui/Notice';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { isoDate } from '@/lib/zone';
import { oneHourLater, timeWindow, type RoomFilters } from '@/rooms/roomFilters';

/**
 * Filterfelder der Raumliste. Jede Änderung gilt sofort (kein „Anwenden“): die Seite schreibt sie
 * in die URL und lädt die Liste neu. Dieselbe Komponente steht am Desktop in der Seitenspalte und
 * am Handy im Sheet. `onChange` bekommt keinen fertigen Stand, sondern die Änderung als Funktion
 * des aktuellen Stands: zwischen zwei schnellen Änderungen ist `filters` noch der alte Stand.
 * `firstFieldRef` zeigt auf das erste Feld (Gebäude); dorthin setzt die Seite den Fokus, wenn
 * „Filter zurücksetzen“ verschwindet.
 */
export function RoomFilterForm({
  filters,
  onChange,
  buildings,
  tags,
  firstFieldRef,
  shownBuildingId,
  onRetryMasterData,
}: {
  filters: RoomFilters;
  onChange: (update: (current: RoomFilters) => RoomFilters) => void;
  buildings: Building[];
  tags: Tag[];
  firstFieldRef?: Ref<HTMLSelectElement>;
  /**
   * Gebäude oder Tags ließen sich nicht laden: Dann fehlten Gebäudeauswahl und Ausstattung still im
   * Filter. Stattdessen ein Hinweis mit „Erneut laden“ (lädt beide neu).
   */
  onRetryMasterData?: () => void;
  /**
   * Die Belegung zeigt immer genau ein Gebäude: dann steht es hier, ohne „Alle Gebäude“. Sonst
   * stünde im Filter „Alle Gebäude“, während darüber ein Gebäude gewählt ist.
   */
  shownBuildingId?: number;
}) {
  const span = timeWindow(filters);
  const windowError = span.kind === 'invalid' ? 'Das Ende muss nach dem Beginn liegen.' : undefined;

  function toggleTag(id: number, checked: boolean) {
    onChange((current) => ({
      ...current,
      tagIds: checked
        ? [...new Set([...current.tagIds, id])].sort((a, b) => a - b)
        : current.tagIds.filter((tagId) => tagId !== id),
    }));
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => event.preventDefault()}>
      {onRetryMasterData && (
        <div className="flex flex-col items-start gap-2">
          <Notice variant="danger" role="alert">
            Gebäude und Ausstattung konnten nicht geladen werden. Die übrigen Filter gehen.
          </Notice>
          <Button variant="secondary" size="sm" onClick={onRetryMasterData}>
            Filter neu laden
          </Button>
        </div>
      )}
      <SelectField
        ref={firstFieldRef}
        label="Gebäude"
        value={shownBuildingId ?? filters.buildingId ?? ''}
        onChange={(event) => {
          const buildingId = event.target.value ? Number(event.target.value) : null;
          onChange((current) => ({ ...current, buildingId }));
        }}
      >
        {shownBuildingId === undefined && <option value="">Alle Gebäude</option>}
        {buildings.map((building) => (
          <option key={building.id} value={building.id}>
            {building.name}
          </option>
        ))}
      </SelectField>

      {/* `min-w-0` wie im Buchungsdialog: Ein fieldset ist sonst mindestens so breit wie sein Inhalt,
          das Datumsfeld ragte bei 320 px und 200 % Schrift 16 px über das Filter-Sheet (INT-46) */}
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium text-ink">Frei im Zeitraum</legend>
        <TextField
          label="Datum"
          type="date"
          value={filters.date}
          min={isoDate(new Date())}
          onChange={(event) => {
            const date = event.target.value;
            onChange((current) => ({ ...current, date }));
          }}
          hint={filters.date ? undefined : 'Ohne Datum gilt heute.'}
        />
        {/* Von und Bis nebeneinander, solange beide ganz hineinpassen, sonst untereinander. Das
            Format der Zeitfelder kommt von der Sprache des Browsers: In englischem Chrome
            („10:00 AM“) passten zwei nicht in die 16 rem breite Filterspalte, „AM“/„PM“ war
            abgeschnitten (Bug INT-74). `min-w-fit` hält jedes Feld so breit wie seinen
            Inhalt. */}
        <div className="flex flex-wrap gap-3">
          <TextField
            className="flex-1 [&_input]:min-w-fit"
            label="Von"
            type="time"
            step={900}
            value={filters.from}
            onChange={(event) => {
              const from = event.target.value;
              onChange((current) => ({
                ...current,
                from,
                to: current.to || (from ? oneHourLater(from) : ''),
              }));
            }}
          />
          <TextField
            className="flex-1 [&_input]:min-w-fit"
            label="Bis"
            type="time"
            step={900}
            value={filters.to}
            onChange={(event) => {
              const to = event.target.value;
              onChange((current) => ({ ...current, to }));
            }}
            error={windowError}
          />
        </div>
        {/* Der Fehler am Feld ist keine Warnung; höflich vorgelesen wird er hier, sobald er
            entsteht (jede Änderung gilt sofort, es gibt kein Absenden mit Fokus aufs Feld) */}
        <p aria-live="polite" className="sr-only">
          {windowError && `Bis: ${windowError} Die Zeit filtert deshalb nicht.`}
        </p>
        {span.kind === 'incomplete' && (
          <p className="text-sm text-ink-2">
            Wähle Beginn und Ende, dann zeigt die Liste nur Räume, die in dieser Zeit frei sind.
          </p>
        )}
      </fieldset>

      <TextField
        label="Sitzplätze mindestens"
        type="number"
        inputMode="numeric"
        min={1}
        value={filters.minSeats ?? ''}
        onChange={(event) => {
          const value = Math.floor(Number(event.target.value));
          onChange((current) => ({ ...current, minSeats: value >= 1 ? value : null }));
        }}
      />

      {tags.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Ausstattung</legend>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Checkbox
                key={tag.id}
                variant="chip"
                label={tag.name}
                checked={filters.tagIds.includes(tag.id)}
                onChange={(event) => toggleTag(tag.id, event.target.checked)}
              />
            ))}
          </div>
        </fieldset>
      )}

      <Checkbox
        label="Nur barrierefreie Räume"
        checked={filters.accessible}
        onChange={(event) => {
          const accessible = event.target.checked;
          onChange((current) => ({ ...current, accessible }));
        }}
      />
    </form>
  );
}
