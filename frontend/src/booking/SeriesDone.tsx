import { useId } from 'react';
import type { SeriesCreated } from '@/api/series';
import { BOOKING_RULES } from '@/booking/rules';
import { bookedOccurrences, occurrencesText, seriesDay, seriesWhen } from '@/booking/series';
import { splitRoomName } from '@/timeline/labels';

/**
 * Ergebnis nach dem Anlegen einer Serie (INT-94, docs/serienbuchungen.md 6.3), im Buchungsdialog
 * statt `BookingDone`: wie viele Termine gebucht sind, Raum, Rhythmus, Zeit und Zeitraum, die nicht
 * gebuchten Termine mit dem Grund des Servers, wo der Zutritt steht und was beim Check-in gilt,
 * samt Auto-Storno. Keinen Code: `POST /booking-series` liefert keinen Zutritt, den gibt es je
 * Termin unter „Meine Buchungen“ (deshalb auch kein PIN-Hinweis wie nach einer Buchung, INT-36).
 */
export function SeriesDone({ created, now }: { created: SeriesCreated; now: Date }) {
  const skippedId = useId();
  const accessId = useId();
  const checkinId = useId();
  const { series, skipped } = created;
  const booked = bookedOccurrences(created);
  const first = booked[0];
  const last = booked.at(-1);
  const start = new Date(series.start);
  const end = new Date(series.end);
  const { code, label } = splitRoomName(series.roomName);

  return (
    <div className="flex flex-col gap-6 pt-1 pb-2">
      <div className="flex flex-col gap-2">
        <p className="text-xl font-semibold">{occurrencesText(booked.length)} gebucht</p>
        <p className="flex flex-wrap items-baseline gap-x-2 wrap-anywhere">
          {code && <span className="schild text-xl">{code}</span>}
          <span className="font-medium">
            {label || series.roomName}
            <span className="font-normal text-ink-2">
              , <bdi>{series.buildingName}</bdi>
            </span>
          </span>
        </p>
        <p className="tnum text-ink-2">
          {seriesWhen(series.rhythm, start, end)}
          {first && last && first !== last
            ? `, vom ${seriesDay(new Date(first.start), now)} bis ${seriesDay(new Date(last.start), now)}`
            : first
              ? `, am ${seriesDay(new Date(first.start), now)}`
              : ''}
        </p>
      </div>

      {skipped.length > 0 && (
        <section aria-labelledby={skippedId} className="flex flex-col gap-2">
          <h3 id={skippedId} className="schild text-xl">
            Nicht gebucht
          </h3>
          <ul className="flex flex-col gap-1.5">
            {skipped.map((occurrence) => (
              <li key={occurrence.number} className="tnum wrap-anywhere">
                <span className="font-medium">{seriesDay(new Date(occurrence.start), now)}:</span>{' '}
                {occurrence.message ?? 'Dieser Termin war nicht frei.'}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby={accessId} className="flex flex-col gap-2">
        <h3 id={accessId} className="schild text-xl">
          Zugang
        </h3>
        <p>Den Zutritt für jeden Termin siehst du unter „Meine Buchungen“.</p>
      </section>

      <section aria-labelledby={checkinId} className="flex flex-col gap-2">
        <h3 id={checkinId} className="schild text-xl">
          Check-in
        </h3>
        <p>
          Checke bei jedem Termin innerhalb von {BOOKING_RULES.checkinWindowMinutes} Minuten nach
          Beginn ein, sonst wird der Raum wieder frei. Checkst du an zwei Terminen hintereinander
          nicht ein, storniert die App die übrigen Termine der Serie.
        </p>
      </section>
    </div>
  );
}
