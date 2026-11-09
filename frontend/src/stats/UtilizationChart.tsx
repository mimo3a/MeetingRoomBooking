import { lazy, Suspense } from 'react';
import type { RoomStats } from '@/api/stats';
import {
  ChartPlaceholder,
  ChartSection,
  DataTable,
  Value,
  bodyCell,
  headCell,
  numberCell,
} from '@/stats/StatsParts';
import { countText, percentText, roomsByUtilization } from '@/stats/statsFormat';
import { barsHeight } from '@/stats/chartSizes';
import type { BarDatum } from '@/stats/StatsCharts';

const UtilizationBars = lazy(() =>
  import('@/stats/StatsCharts').then((module) => ({ default: module.UtilizationBars })),
);

/** Satz für Screenreader zum Diagramm: die höchsten und die niedrigsten Werte. */
function chartLabel(data: BarDatum[]): string {
  if (data.length === 0) return 'Balkendiagramm Auslastung pro Raum: kein Raum mit Öffnungszeit.';
  const first = data[0]!;
  const last = data[data.length - 1]!;
  const range =
    data.length === 1
      ? `${first.name} ${percentText(first.value)}`
      : `am höchsten ${first.name} mit ${percentText(first.value)}, am niedrigsten ${last.name} mit ${percentText(last.value)}`;
  return `Balkendiagramm Auslastung pro Raum, ${data.length} Räume: ${range}. Alle Werte in der Tabelle.`;
}

/**
 * Abschnitt „Auslastung pro Raum“: belegte Zeit in Prozent der Öffnungszeit. Räume ohne
 * Öffnungszeit haben keinen Wert und stehen nur in der Tabelle (mit „–“) und als Satz unter dem
 * Diagramm.
 */
export function UtilizationSection({ rooms }: { rooms: RoomStats[] }) {
  const sorted = roomsByUtilization(rooms);
  const data: BarDatum[] = sorted
    .filter((room) => room.utilizationPercent !== null)
    .map((room) => ({ id: room.roomId, name: room.roomName, value: room.utilizationPercent! }));
  const withoutHours = sorted.filter((room) => room.utilizationPercent === null);

  return (
    <ChartSection
      id="stats-utilization-heading"
      title="Auslastung pro Raum"
      description="Belegte Zeit (eingecheckt) in Prozent der Öffnungszeit, die höchste zuerst."
      chart={
        <div className="flex flex-col gap-3">
          {data.length > 0 && (
            <div role="img" aria-label={chartLabel(data)}>
              {/* Platzhalter in der Höhe des Diagramms, solange Recharts lädt: nichts springt */}
              <Suspense fallback={<ChartPlaceholder height={barsHeight(data.length)} />}>
                <UtilizationBars data={data} />
              </Suspense>
            </div>
          )}
          {withoutHours.length > 0 && (
            <p className="text-sm text-ink-2">
              Ohne Öffnungszeit, daher ohne Wert:{' '}
              {withoutHours.map((room, index) => (
                <span key={room.roomId}>
                  {index > 0 && ', '}
                  <bdi>{room.roomName}</bdi>
                </span>
              ))}
              .
            </p>
          )}
        </div>
      }
      table={(caption) => (
        // Die Spalten neben der Auslastung zeigt nur die Tabelle; ihre Erklärung steht deshalb nur
        // in der Beschriftung der Tabelle, nicht über dem Diagramm
        <DataTable
          caption={
            <>
              {caption} Gebucht: gebuchte Zeit in der Öffnungszeit, auch ohne Check-in. Ghost-Rate:
              Anteil der Buchungen, die ohne Check-in verfallen sind.
            </>
          }
          label="Tabelle Auslastung pro Raum"
        >
          <thead>
            <tr>
              <th scope="col" className={headCell}>
                Raum
              </th>
              <th scope="col" className={headCell}>
                Gebäude
              </th>
              <th scope="col" className={`${headCell} text-right`}>
                Auslastung
              </th>
              <th scope="col" className={`${headCell} text-right`}>
                Gebucht
              </th>
              <th scope="col" className={`${headCell} text-right`}>
                Buchungen
              </th>
              <th scope="col" className={`${headCell} text-right`}>
                Ghost-Rate
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((room) => (
              <tr key={room.roomId}>
                <th scope="row" className={`${bodyCell} min-w-36 font-semibold wrap-anywhere`}>
                  <bdi>{room.roomName}</bdi>
                  {!room.active && <span className="font-normal text-ink-2"> (deaktiviert)</span>}
                </th>
                <td className={`${bodyCell} min-w-20 wrap-anywhere`}>
                  <bdi>{room.buildingName}</bdi>
                </td>
                <td className={`${bodyCell} ${numberCell}`}>
                  <Value text={percentText(room.utilizationPercent)} />
                </td>
                <td className={`${bodyCell} ${numberCell}`}>
                  <Value text={percentText(room.bookedPercent)} />
                </td>
                <td className={`${bodyCell} ${numberCell}`}>{countText(room.bookings)}</td>
                <td className={`${bodyCell} ${numberCell}`}>
                  <Value text={percentText(room.ghostRatePercent)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    />
  );
}
