import type { StatsSummary } from '@/api/stats';
import { Value } from '@/stats/StatsParts';
import { countText, hoursText, minutesText, percentText } from '@/stats/statsFormat';

interface Tile {
  term: string;
  value: string;
  detail: string;
}

function tiles(summary: StatsSummary): Tile[] {
  const { noShows, decided } = summary;
  return [
    {
      term: 'Auslastung',
      value: percentText(summary.utilizationPercent),
      detail:
        summary.utilizationPercent === null
          ? 'Keine Öffnungszeit im Zeitraum'
          : `${hoursText(summary.occupiedHours)} von ${hoursText(summary.openHours)} Öffnungszeit belegt`,
    },
    {
      term: 'Gebucht',
      value: percentText(summary.bookedPercent),
      detail:
        summary.bookedPercent === null
          ? 'Keine Öffnungszeit im Zeitraum'
          : 'der Öffnungszeit war gebucht',
    },
    {
      term: 'Buchungen',
      value: countText(summary.bookings),
      detail: `${hoursText(summary.bookedHours)} gebucht, ohne Stornos`,
    },
    {
      term: 'Ø Dauer',
      value: minutesText(summary.averageDurationMinutes),
      detail: 'je Buchung',
    },
    {
      term: 'Ghost-Rate',
      value: percentText(summary.ghostRatePercent),
      detail:
        decided === 0
          ? // „Entschieden“ (Backend): eingecheckt oder Frist ohne Check-in abgelaufen
            'Noch keine Buchung mit Check-in oder abgelaufener Frist'
          : `${countText(noShows)} von ${countText(decided)} ohne Check-in verfallen`,
    },
  ];
}

/**
 * Kennzahlen des Zeitraums wie Angaben auf einem Schild: Begriff klein, Wert groß in der
 * Schildstimme, darunter woraus er besteht. Keine Kacheln mit Rahmen, sondern Felder über einer
 * Haarlinie (Leitsystem: Zeilen statt Karten).
 */
export function KpiTiles({ summary }: { summary: StatsSummary }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 md:grid-cols-3 md:gap-x-8 xl:grid-cols-5">
      {tiles(summary).map(({ term, value, detail }) => (
        <div key={term} className="flex min-w-0 flex-col gap-2 border-t border-line pt-3 pb-5">
          <dt className="text-sm font-medium text-ink-2">{term}</dt>
          <dd className="schild text-4xl">
            <Value text={value} />
          </dd>
          <dd className="text-meta text-ink-2 wrap-anywhere">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}
