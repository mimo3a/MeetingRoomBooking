import { lazy, Suspense } from 'react';
import type { Granularity, StatsBucket } from '@/api/stats';
import {
  ChartPlaceholder,
  ChartSection,
  DataTable,
  ScrollBox,
  bodyCell,
  headCell,
  numberCell,
} from '@/stats/StatsParts';
import { LINE_HEIGHT } from '@/stats/chartSizes';
import type { LineDatum } from '@/stats/StatsCharts';
import {
  UNIT_NAMES,
  bookingCountText,
  bucketLabel,
  bucketTick,
  countText,
  dateText,
  hoursText,
  lastBucketState,
  spansYears,
} from '@/stats/statsFormat';

/** Mindestabstand zweier Punkte; darunter scrollt die Reihe in ihrem Kasten statt zu verschwimmen. */
const MIN_POINT_GAP = 14;

const LAST_UNIT: Record<Granularity, string> = {
  day: 'Der letzte Tag',
  week: 'Die letzte Woche',
  month: 'Der letzte Monat',
};

const BookingsLine = lazy(() =>
  import('@/stats/StatsCharts').then((module) => ({ default: module.BookingsLine })),
);

function chartLabel(data: LineDatum[], unit: Granularity): string {
  const total = data.reduce((sum, datum) => sum + datum.bookings, 0);
  if (data.length === 0 || total === 0) {
    return 'Liniendiagramm Buchungen über die Zeit: keine Buchungen im Zeitraum.';
  }
  const top = data.reduce((best, datum) => (datum.bookings > best.bookings ? datum : best));
  const partial = data.at(-1)?.partial ? ` ${LAST_UNIT[unit]} ist nur zum Teil gezählt.` : '';
  return `Liniendiagramm Buchungen je ${UNIT_NAMES[unit]}, ${data.length} Werte: zusammen ${bookingCountText(total)}, die meisten ${top.label} mit ${bookingCountText(top.bookings)}.${partial} Alle Werte in der Tabelle.`;
}

/**
 * Abschnitt „Buchungen über die Zeit“: Buchungen je Tag, Woche oder Monat nach ihrem Beginn, ohne
 * Stornos. Die Reihe ist lückenlos; bei vielen Punkten scrollt sie am Handy in ihrem Kasten. Eine
 * angebrochene letzte Einheit (sie läuft noch, oder der Zeitraum endet vor ihr) sagt das im Satz,
 * in der Tabelle und im Diagramm (gestrichelt angehängt), statt wie ein Einbruch auszusehen.
 */
export function BookingsSection({
  series,
  unit,
  fromDate,
  toDate,
  until,
}: {
  series: StatsBucket[];
  unit: Granularity;
  fromDate: string;
  toDate: string;
  /** Ende der Auswertung vom Server (UTC), höchstens jetzt. */
  until: string;
}) {
  const acrossYears = spansYears(series);
  const last = lastBucketState(series, unit, until, toDate);
  const partialNote = last === 'running' ? 'läuft noch' : `nur bis ${dateText(toDate)}`;
  const data: LineDatum[] = series.map((bucket, index) => {
    const partial = last !== null && index === series.length - 1;
    const label = bucketLabel(bucket.start, unit);
    return {
      ...bucket,
      tick: bucketTick(bucket.start, unit, acrossYears),
      label: partial ? `${label}, ${partialNote}` : label,
      partial,
    };
  });
  const startsEarlier = unit !== 'day' && series.length > 0 && series[0]!.start < fromDate;
  const description = (
    <>
      Buchungen je {UNIT_NAMES[unit]} nach ihrem Beginn, ohne Stornos.
      {startsEarlier &&
        ` ${unit === 'week' ? 'Die erste Woche' : 'Der erste Monat'} beginnt vor dem Zeitraum; gezählt sind dort nur Buchungen ab ${dateText(fromDate)}.`}
      {last === 'running' &&
        ` ${LAST_UNIT[unit]} läuft noch; gezählt sind dort nur Buchungen bis jetzt.`}
      {last === 'cut' &&
        ` ${LAST_UNIT[unit]} endet nach dem Zeitraum; gezählt sind dort nur Buchungen bis ${dateText(toDate)}.`}
    </>
  );

  return (
    <ChartSection
      id="stats-series-heading"
      title="Buchungen über die Zeit"
      halfWidth
      description={description}
      chart={
        <ScrollBox label="Diagramm Buchungen über die Zeit">
          <div
            role="img"
            aria-label={chartLabel(data, unit)}
            style={{ minWidth: `${Math.max(16, data.length * MIN_POINT_GAP + 56)}px` }}
          >
            <Suspense fallback={<ChartPlaceholder height={LINE_HEIGHT} />}>
              <BookingsLine data={data} />
            </Suspense>
          </div>
        </ScrollBox>
      }
      table={(caption) => (
        <DataTable caption={caption} label="Tabelle Buchungen über die Zeit">
          <thead>
            <tr>
              <th scope="col" className={headCell}>
                {UNIT_NAMES[unit]}
              </th>
              <th scope="col" className={`${headCell} text-right`}>
                Buchungen
              </th>
              <th scope="col" className={`${headCell} text-right`}>
                Gebuchte Stunden
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((datum) => (
              <tr key={datum.start}>
                <th scope="row" className={`${bodyCell} font-normal tnum`}>
                  {datum.label}
                </th>
                <td className={`${bodyCell} ${numberCell}`}>{countText(datum.bookings)}</td>
                <td className={`${bodyCell} ${numberCell}`}>{hoursText(datum.bookedHours)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    />
  );
}
