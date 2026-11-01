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
  spansYears,
} from '@/stats/statsFormat';

/** Mindestabstand zweier Punkte; darunter scrollt die Reihe in ihrem Kasten statt zu verschwimmen. */
const MIN_POINT_GAP = 14;

const BookingsLine = lazy(() =>
  import('@/stats/StatsCharts').then((module) => ({ default: module.BookingsLine })),
);

function chartLabel(data: LineDatum[], unit: Granularity): string {
  const total = data.reduce((sum, datum) => sum + datum.bookings, 0);
  if (data.length === 0 || total === 0) {
    return 'Liniendiagramm Buchungen über die Zeit: keine Buchungen im Zeitraum.';
  }
  const top = data.reduce((best, datum) => (datum.bookings > best.bookings ? datum : best));
  return `Liniendiagramm Buchungen je ${UNIT_NAMES[unit]}, ${data.length} Werte: zusammen ${bookingCountText(total)}, die meisten ${top.label} mit ${bookingCountText(top.bookings)}. Alle Werte in der Tabelle.`;
}

/**
 * Abschnitt „Buchungen über die Zeit“: Buchungen je Tag, Woche oder Monat nach ihrem Beginn, ohne
 * Stornos. Die Reihe ist lückenlos; bei vielen Punkten scrollt sie am Handy in ihrem Kasten.
 */
export function BookingsSection({
  series,
  unit,
  fromDate,
}: {
  series: StatsBucket[];
  unit: Granularity;
  fromDate: string;
}) {
  const acrossYears = spansYears(series);
  const data: LineDatum[] = series.map((bucket) => ({
    ...bucket,
    tick: bucketTick(bucket.start, unit, acrossYears),
    label: bucketLabel(bucket.start, unit),
  }));
  const startsEarlier = unit !== 'day' && series.length > 0 && series[0]!.start < fromDate;
  const description = (
    <>
      Buchungen je {UNIT_NAMES[unit]} nach ihrem Beginn, ohne Stornos.
      {startsEarlier &&
        ` ${unit === 'week' ? 'Die erste Woche' : 'Der erste Monat'} beginnt vor dem Zeitraum; gezählt sind dort nur Buchungen ab ${dateText(fromDate)}.`}
    </>
  );

  return (
    <ChartSection
      id="stats-series-heading"
      title="Buchungen über die Zeit"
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
