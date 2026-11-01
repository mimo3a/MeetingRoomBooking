import type { HeatmapCell } from '@/api/stats';
import { cn } from '@/lib/cn';
import {
  ChartSection,
  DataTable,
  ScrollBox,
  bodyCell,
  headCell,
  numberCell,
} from '@/stats/StatsParts';
import {
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  heatLevel,
  hourSpanText,
  hourText,
  hoursText,
  peakGrid,
  rankedPeaks,
  roomsAverageText,
  type HeatLevel,
} from '@/stats/statsFormat';

/**
 * Fläche und Schrift je Stufe (`@utility heat-N` in index.css, Kontraste in tokens.md). Im
 * Kontrastmodus (forced-colors) behalten die Stufen 1 bis 4 Fläche und Schrift (geprüfte Paare),
 * sonst setzte der Browser alle auf die Farbe der Seite und die Legende stünde ohne Muster da, wie
 * bei der Leiste der Belegung (DayTrack). Stufe 0 nimmt die Farben des Systems.
 */
const levelClasses: Record<HeatLevel, string> = {
  0: 'bg-surface text-ink-3',
  1: 'heat-1 text-ink forced-colors:forced-color-adjust-none',
  2: 'heat-2 text-ink forced-colors:forced-color-adjust-none',
  3: 'heat-3 text-surface forced-colors:forced-color-adjust-none',
  4: 'heat-4 text-surface forced-colors:forced-color-adjust-none',
};

/** Legende der Stufen mit den Werten, für die sie stehen. */
function HeatLegend({ steps }: { steps: { level: HeatLevel; upTo: number }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-meta text-ink-2">
      <span>Ø belegte Räume:</span>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-4 rounded-block border border-line-strong bg-surface"
          />
          0
        </li>
        {steps.map(({ level, upTo }) => (
          <li key={level} className="flex items-center gap-1.5 tnum">
            <span aria-hidden="true" className={cn('size-4 rounded-block', levelClasses[level])} />
            bis {roomsAverageText(upTo)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Raster der Stoßzeiten: Stunden als Zeilen, Wochentage als Spalten (passt so auch ans Handy), in
 * jeder Zelle die Zahl „Ø gleichzeitig belegte Räume“. Die Stufe der Fläche hilft beim Überblick,
 * den Wert trägt die Zahl; eine echte Tabelle mit Spalten- und Zeilenköpfen, damit Screenreader
 * zu jeder Zahl Tag und Stunde nennen.
 */
function PeakGridTable({ cells }: { cells: HeatmapCell[] }) {
  const grid = peakGrid(cells);
  return (
    <div className="flex flex-col gap-3">
      <ScrollBox label="Raster Stoßzeiten">
        <table className="w-full min-w-[19rem] max-w-3xl border-separate border-spacing-0.5 text-meta tnum">
          <caption className="sr-only">
            Stoßzeiten: durchschnittlich gleichzeitig belegte Räume je Wochentag und Stunde
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-14 pb-1 text-left font-semibold text-ink-2">
                Uhrzeit
              </th>
              {WEEKDAY_SHORT.map((short, index) => (
                <th key={short} scope="col" className="pb-1 text-center font-semibold text-ink-2">
                  <span aria-hidden="true">{short}</span>
                  <span className="sr-only">{WEEKDAY_NAMES[index]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.hours.map((hour) => (
              <tr key={hour}>
                <th
                  scope="row"
                  className="py-px pr-2 text-left font-normal whitespace-nowrap text-ink-2"
                >
                  <span aria-hidden="true">{hourText(hour)}</span>
                  <span className="sr-only">{hourSpanText(hour)}</span>
                </th>
                {WEEKDAY_NAMES.map((name, index) => {
                  const cell = grid.cell(index + 1, hour);
                  const level = heatLevel(cell.averageOccupiedRooms, grid.max);
                  return (
                    // Zwischen den Zellen 2 px Weiß (`border-spacing`), kein Rahmen um die Flächen
                    <td
                      key={name}
                      className={cn('h-8 min-w-9 rounded-block text-center', levelClasses[level])}
                    >
                      {roomsAverageText(cell.averageOccupiedRooms)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
      {grid.max > 0 && <HeatLegend steps={grid.steps} />}
    </div>
  );
}

/**
 * Abschnitt „Stoßzeiten“: belegte Zeit je Wochentag und Stunde (Wiener Zeit), auch außerhalb der
 * Öffnungszeit. Die Tabelle nennt dieselben Werte als Rangliste, die stärkste Stunde zuerst.
 */
export function PeakHoursSection({ cells }: { cells: HeatmapCell[] }) {
  const ranked = rankedPeaks(cells);
  return (
    <ChartSection
      id="stats-peaks-heading"
      title="Stoßzeiten"
      halfWidth
      description="Durchschnittlich gleichzeitig belegte Räume je Wochentag und Stunde (Ortszeit), über alle Wochen des Zeitraums."
      chart={<PeakGridTable cells={cells} />}
      table={(caption) =>
        ranked.length === 0 ? (
          <p className="text-sm text-ink-2">Im Zeitraum war zu keiner Stunde ein Raum belegt.</p>
        ) : (
          <DataTable
            caption={<>{caption} Die stärkste Stunde zuerst; Stunden ohne Belegung fehlen.</>}
            label="Tabelle Stoßzeiten"
          >
            <thead>
              <tr>
                <th scope="col" className={headCell}>
                  Wochentag
                </th>
                <th scope="col" className={headCell}>
                  Uhrzeit
                </th>
                <th scope="col" className={`${headCell} text-right`}>
                  Ø belegte Räume
                </th>
                <th scope="col" className={`${headCell} text-right`}>
                  Belegte Stunden
                </th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((cell) => (
                <tr key={`${cell.weekday}-${cell.hour}`}>
                  <th scope="row" className={`${bodyCell} font-normal`}>
                    {WEEKDAY_NAMES[cell.weekday - 1]}
                  </th>
                  <td className={`${bodyCell} tnum whitespace-nowrap`}>
                    {hourSpanText(cell.hour)}
                  </td>
                  <td className={`${bodyCell} ${numberCell}`}>
                    {roomsAverageText(cell.averageOccupiedRooms)}
                  </td>
                  <td className={`${bodyCell} ${numberCell}`}>{hoursText(cell.occupiedHours)}</td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )
      }
    />
  );
}
