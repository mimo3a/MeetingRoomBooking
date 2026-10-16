import { DoorOpen, KeyRound, LockKeyhole, type LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { AccessType, RoomDetails } from '@/api/rooms';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { weekIndex } from '@/lib/zone';
import { daysLabel, groupWeek, hoursLabel, WEEK, type DayHours } from '@/rooms/openingHours';
import {
  accessInfo,
  bookableByLabel,
  displayLabel,
  equipmentLabel,
  orientationLabel,
  walkLabel,
  yesNo,
} from '@/rooms/roomFacts';

const accessIcon: Record<AccessType, LucideIcon> = {
  DIGITAL: LockKeyhole,
  KEYBOX: KeyRound,
  OPEN: DoorOpen,
};

/**
 * Die wichtigsten Angaben als Zeilen mit Haarlinien, wie auf den Zeichenflächen: am Handy zwei,
 * am Tablet drei Spalten, ab 1024 px eine Zeile. Ab dem Tablet trennt eine senkrechte Haarlinie
 * die Spalten einer Zeile, am Handy nicht (wie gezeichnet).
 */
export function RoomFactList({ room }: { room: RoomDetails }) {
  const facts: { term: string; value: string; numeric?: boolean }[] = [
    { term: 'Plätze', value: String(room.seats), numeric: true },
    { term: 'Anzeige', value: displayLabel[room.displayType] },
    { term: 'Ausstattung', value: equipmentLabel(room) },
    { term: 'Gehzeit', value: walkLabel(room.walkMinutes), numeric: true },
    { term: 'Zugang', value: accessInfo[room.accessType].title },
    { term: 'Barrierefrei', value: yesNo(room.accessible) },
  ];
  return (
    <dl className="grid grid-cols-2 border-b border-line md:grid-cols-3 lg:grid-cols-6">
      {facts.map(({ term, value, numeric }, index) => (
        <div
          key={term}
          className={cn(
            'min-w-0 border-t border-line py-3 pr-4',
            // Erste Spalte einer Zeile ohne Linie links: am Tablet jede dritte, ab 1024 px nur die erste
            index % 3 !== 0 && 'md:border-l md:pl-6',
            index === 3 && 'lg:border-l lg:pl-6',
          )}
        >
          <dt className="text-meta text-ink-2">{term}</dt>
          <dd className={cn('font-semibold wrap-anywhere hyphens-auto', numeric && 'tnum')}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Abschnitt mit Überschrift in der Schildstimme. */
function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <h2 id={headingId} className="schild text-xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Zeilen „Begriff links, Wert rechts“ mit Haarlinien, für Öffnungszeiten und weitere Angaben. */
function Rows({ rows }: { rows: { term: ReactNode; value: string }[] }) {
  return (
    <dl className="border-b border-line">
      {rows.map(({ term, value }, index) => (
        <div
          key={index}
          className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line py-2.5"
        >
          <dt>{term}</dt>
          <dd className="tnum font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OpeningHoursRows({ week, now }: { week: (DayHours | null)[]; now: Date }) {
  const today = weekIndex(now);
  return (
    <Rows
      rows={groupWeek(week).map((group) => ({
        term: (
          <>
            {daysLabel(group)}
            {/* Wie „Heute“ im Zeitplan: in MCI-Blau, und als Wort, nicht nur als Farbe */}
            {group.first <= today && today <= group.last && (
              <>
                {' '}
                <span className="text-meta font-semibold text-accent">heute</span>
              </>
            )}
          </>
        ),
        value: hoursLabel(group.hours),
      }))}
    />
  );
}

/**
 * Zugang, Öffnungszeiten und die übrigen Angaben des Raums. `week` sind die Öffnungszeiten aus Raum
 * und Gebäude (`null`, solange das Gebäude lädt oder fehlt).
 */
export function RoomInfo({
  room,
  week,
  weekState,
  onRetryWeek,
  now,
  className,
}: {
  room: RoomDetails;
  week: (DayHours | null)[] | null;
  weekState: 'pending' | 'error' | 'ready';
  onRetryWeek: () => void;
  now: Date;
  className?: string;
}) {
  const access = accessInfo[room.accessType];
  const AccessIcon = accessIcon[room.accessType];
  const ownDays = WEEK.filter((weekday) =>
    room.openingHours.some((entry) => entry.weekday === weekday),
  ).length;

  return (
    <div className={cn('grid content-start gap-x-10 gap-y-8 md:grid-cols-2', className)}>
      <InfoSection title="Zugang">
        <div className="flex items-start gap-3">
          <AccessIcon className="mt-0.5 size-5 shrink-0 text-ink-2" aria-hidden />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold">{access.title}</p>
            <p className="max-w-prose text-ink-2">{access.text}</p>
            {room.keyPickupInfo && (
              <p className="max-w-prose text-ink-2">
                <span className="font-medium text-ink">Hinweis:</span> {room.keyPickupInfo}
              </p>
            )}
          </div>
        </div>
      </InfoSection>

      <InfoSection title="Öffnungszeiten">
        {weekState === 'ready' && week && (
          <>
            <p className="text-meta text-ink-2">
              {ownDays === 0
                ? `Wie im Gebäude ${room.buildingName}.`
                : ownDays === WEEK.length
                  ? 'Für diesen Raum gelten eigene Zeiten.'
                  : `Für diesen Raum gelten teils eigene Zeiten, sonst die von ${room.buildingName}.`}
            </p>
            <OpeningHoursRows week={week} now={now} />
          </>
        )}
        {weekState === 'pending' && (
          <div aria-hidden="true" className="flex flex-col gap-3">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
          </div>
        )}
        {weekState === 'error' && (
          <div className="flex flex-col items-start gap-2">
            <p className="text-ink-2">Die Öffnungszeiten lassen sich gerade nicht laden.</p>
            <Button variant="ghost" size="sm" onClick={onRetryWeek}>
              Erneut laden
            </Button>
          </div>
        )}
      </InfoSection>

      <InfoSection title="Weitere Angaben">
        <Rows
          rows={[
            { term: 'Fenster', value: orientationLabel(room.orientation) },
            { term: 'Türen', value: String(room.doors) },
            { term: 'Lüftung', value: yesNo(room.hasVentilation) },
            { term: 'Beschattung', value: yesNo(room.hasShading) },
            { term: 'Buchbar für', value: bookableByLabel(room.studentBookable) },
          ]}
        />
      </InfoSection>
    </div>
  );
}
