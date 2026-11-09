import { forwardRef, useId } from 'react';
import type { DeviceEvent } from '@/api/devices';
import { deviceEventText, eventTime } from '@/admin/deviceEvents';
import { cn } from '@/lib/cn';

/**
 * Das Geräte-Ereignislog als echte Tabelle (INT-36, INT-38), eine Komponente für beide Stellen:
 * Türsystem-Simulator und Verwaltung → „Ereignislog“. Spalten Zeit (Wiener Zeit, mit Sekunden; an
 * anderen Tagen der Tag über der Uhrzeit), Gerät, Aktion, Auslöser; mit `showRoom` (alle Räume)
 * zusätzlich der Raum nach der Zeit. Zeit und Auslöser haben feste Breiten, damit die Spalten beim
 * Nachladen nicht springen.
 *
 * Bis 320 px scrollt die Seite nie seitlich: Vier Spalten passen (am Handy ohne feste Breiten und mit
 * weniger Abstand), die Aktion bricht an Wort- oder Silbengrenzen um, nie mitten im Wort.
 * Mit der Spalte „Raum“ wären Raumnamen in Buchstaben zerbrochen; diese Tabelle bekommt eine
 * Mindestbreite und scrollt am Handy in ihrem eigenen Kasten (Regel „Breite Tabellen scrollen in
 * ihrem eigenen Kasten“, docs/design/README.md). Der Kasten ist mit der Tastatur erreichbar und
 * nach der Tabelle benannt, damit man ihn auch ohne Maus verschieben kann.
 *
 * `firstNewId` markiert nach „Mehr laden“ die erste neue Zeile: Ihre Zeitzelle ist das Sprungziel
 * für den Fokus (`ref`), damit Tastatur und Screenreader bei den neuen Einträgen weiterlesen.
 */
export const DeviceEventTable = forwardRef<
  HTMLTableCellElement,
  {
    events: DeviceEvent[];
    now: Date;
    caption: string;
    showRoom?: boolean;
    firstNewId?: number;
  }
>(function DeviceEventTable({ events, now, caption, showRoom = false, firstNewId }, firstNewRef) {
  const captionId = useId();
  const table = (
    <table className={cn('w-full border-b border-line text-left', showRoom && 'min-w-[30rem]')}>
      <caption id={captionId} className="sr-only">
        {caption}
      </caption>
      <thead>
        <tr className="border-t border-line text-sm text-ink-2">
          <th scope="col" className="py-2 pr-2 font-medium md:w-32 md:pr-4">
            Zeit
          </th>
          {showRoom && (
            <th scope="col" className="py-2 pr-2 font-medium md:w-64 md:pr-4">
              Raum
            </th>
          )}
          <th scope="col" className="py-2 pr-2 font-medium md:w-28 md:pr-4">
            Gerät
          </th>
          <th scope="col" className="py-2 pr-2 font-medium md:pr-4">
            Aktion
          </th>
          <th scope="col" className="py-2 font-medium md:w-24">
            Auslöser
          </th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => {
          const text = deviceEventText(event);
          const at = eventTime(new Date(event.at), now);
          const first = event.id === firstNewId;
          return (
            <tr key={event.id} className="border-t border-line align-top">
              <td
                ref={first ? firstNewRef : undefined}
                tabIndex={first ? -1 : undefined}
                className="tnum py-3 pr-2 text-label whitespace-nowrap text-ink-2 md:pr-4"
              >
                <time dateTime={event.at}>
                  {at.day && <span className="block">{at.day}</span>}
                  {at.time}
                </time>
              </td>
              {showRoom && (
                <td className="py-3 pr-2 text-ink md:pr-4">
                  <bdi className="wrap-anywhere">{event.roomName}</bdi>
                </td>
              )}
              <td className="py-3 pr-2 text-ink md:pr-4">{text.device}</td>
              <td className="py-3 pr-2 font-medium wrap-break-word hyphens-auto text-ink md:pr-4">
                {text.action}
              </td>
              <td className="py-3 text-ink-2">{text.actor}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  if (!showRoom) return table;
  return (
    // Ein Kasten zum Scrollen, kein eigener Bereich mit Bedeutung: Name von der Tabelle
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollbarer Kasten braucht den Fokus (WCAG 2.1.1)
    <div role="region" aria-labelledby={captionId} tabIndex={0} className="overflow-x-auto">
      {table}
    </div>
  );
});
