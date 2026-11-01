import { useId, useRef, type Ref } from 'react';
import type { AdminBuilding } from '@/api/admin';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { ToggleButton } from '@/components/ui/ToggleButton';
import {
  DEFAULT_RANGE,
  QUICK_RANGES,
  UNITS,
  customRangeParams,
  isDefaultSearch,
  quickRangeParams,
  semesterOf,
  unitParam,
  type StatsSearch,
} from '@/stats/statsRange';
import { dateText } from '@/stats/statsFormat';

type ParamChange = Record<string, string | null>;

/**
 * Auswahl über allen Auswertungen (eine Reihe Filter für die ganze Seite): Zeitraum als Schnellwahl
 * oder mit eigenem „Von“/„Bis“, Zeiteinheit der Zeitreihe und Gebäude. Alles steht in der Adresse
 * (`statsRange.ts`); jede Änderung gilt sofort, es gibt kein Absenden.
 */
export function StatsFilters({
  search,
  today,
  errors,
  buildings,
  buildingRef,
  onChange,
}: {
  search: StatsSearch;
  today: string;
  errors: { from?: string; to?: string };
  /** Gebäude der Verwaltung (auch deaktivierte); `undefined`, solange sie laden. */
  buildings: AdminBuilding[] | undefined;
  /** Feld „Gebäude“, damit die Seite den Fokus dorthin setzen kann. */
  buildingRef?: Ref<HTMLSelectElement>;
  onChange: (change: ParamChange) => void;
}) {
  const rangeId = useId();
  const rangeHintId = useId();
  const unitId = useId();
  // „Auswahl zurücksetzen“ verschwindet mit dem Klick; der Fokus geht an die Schnellwahl des
  // Standards (dann gedrückt) statt an den Anfang der Seite, wie bei den Filtern der Raumliste
  const defaultRange = useRef<HTMLButtonElement>(null);
  const semester = semesterOf(today);
  const known =
    search.building === undefined || buildings?.some((building) => building.id === search.building);

  return (
    <form
      role="search"
      aria-label="Auswertung wählen"
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1.5">
        <span id={rangeId} className="text-sm font-medium text-ink">
          Zeitraum
        </span>
        <div
          role="group"
          aria-labelledby={rangeId}
          aria-describedby={rangeHintId}
          className="flex flex-wrap gap-2"
        >
          {QUICK_RANGES.map(({ value, label }) => (
            <ToggleButton
              key={value}
              ref={value === DEFAULT_RANGE ? defaultRange : undefined}
              pressed={search.range === value}
              onClick={() => onChange(quickRangeParams(value))}
            >
              {label}
            </ToggleButton>
          ))}
        </div>
        <p id={rangeHintId} className="text-meta text-ink-2">
          „Semester“ ist das {semester.name} ab {dateText(semester.start)}. Jede Schnellwahl reicht
          bis heute.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,11rem)_minmax(0,11rem)_auto_minmax(0,16rem)_auto] lg:items-start">
        <TextField
          label="Von"
          type="date"
          value={search.fromDay}
          max={today}
          onChange={(event) => onChange(customRangeParams(search, 'von', event.target.value))}
          error={errors.from}
        />
        <TextField
          label="Bis"
          type="date"
          value={search.toDay}
          min={search.fromDay || undefined}
          max={today}
          onChange={(event) => onChange(customRangeParams(search, 'bis', event.target.value))}
          error={errors.to}
        />
        <div className="flex flex-col gap-1.5">
          <span id={unitId} className="text-sm font-medium text-ink">
            Zeiteinheit
          </span>
          <div role="group" aria-labelledby={unitId} className="flex flex-wrap gap-2">
            {UNITS.map(({ value, label }) => (
              <ToggleButton
                key={value}
                pressed={search.unit === value}
                onClick={() => onChange({ einheit: unitParam(value) })}
              >
                {label}
              </ToggleButton>
            ))}
          </div>
        </div>
        <SelectField
          ref={buildingRef}
          label="Gebäude"
          value={search.building === undefined ? '' : String(search.building)}
          onChange={(event) => onChange({ gebaeude: event.target.value || null })}
        >
          <option value="">Alle Gebäude</option>
          {!known && <option value={String(search.building)}>Gebäude aus dem Link</option>}
          {buildings?.map((building) => (
            <option key={building.id} value={String(building.id)}>
              {building.name}
              {building.active ? '' : ' (deaktiviert)'}
            </option>
          ))}
        </SelectField>
        {!isDefaultSearch(search) && (
          <Button
            variant="ghost"
            className="self-start lg:mt-6.5"
            onClick={() => {
              onChange({ zeitraum: null, von: null, bis: null, einheit: null, gebaeude: null });
              defaultRange.current?.focus();
            }}
          >
            Auswahl zurücksetzen
          </Button>
        )}
      </div>
    </form>
  );
}
