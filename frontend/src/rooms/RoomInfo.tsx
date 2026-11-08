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
 * Die wichtigsten Angaben als Zeilen mit Haarlinien, wie auf den Zeichenflächen: am Handy zwei
 * Spalten, ab 768 px drei, ab 1280 px eine Zeile mit Zellen so breit wie ihr Inhalt (gleich breite
 * Zellen brachen um: „2 Min ab / Haupteingang“). Von 1024 bis 1279 px bleibt es bei drei Spalten
 * wie bei den Raumzeilen: Neben „Buchen“ reichten 960 px für sechs Angaben nicht, jede brach um.
 * Ab dem Tablet trennt eine senkrechte Haarlinie die Spalten einer Zeile, am Handy nicht.
 *
 * Die eine Zeile ist ein Raster aus sechs Spalten der Breite `auto`, linksbündig (`justify-start`):
 * Passt alles, ist jede Spalte so breit wie ihr Inhalt; ist eine Angabe länger als die Zeile (viele
 * oder lange Tags unter „Ausstattung“), bekommt sie den übrigen Platz und bricht um. Als Flex-Zeile
 * mit `flex-none` war die Zelle so breit wie ihr ganzer Text, und die Seite scrollte seitlich.
 *
 * Große Schrift am Handy (INT-46): Ist die Liste schmaler als 17 rem (320 px ab 106 %, 390 px ab
 * 132 %), steht jede Angabe in einer eigenen Zeile. In zwei Spalten brach „Haupteingang“ bei 320 px
 * schon ab 110 % mitten im Wort um.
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
    <dl className="@container grid grid-cols-2 border-b border-line md:grid-cols-3 xl:grid-cols-[repeat(6,auto)] xl:justify-start xl:border-t">
      {facts.map(({ term, value, numeric }, index) => (
        <div
          key={term}
          className={cn(
            'min-w-0 border-t border-line py-3 pr-4 xl:border-t-0 xl:pr-8 @max-[17rem]:col-span-2',
            // Erste Spalte einer Zeile ohne Linie links: bis 1279 px jede dritte, ab 1280 px nur die erste
            index % 3 !== 0 && 'md:border-l md:pl-6',
            index === 3 && 'xl:border-l xl:pl-6',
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

/**
 * Unterabschnitt mit Überschrift (Ebene 3) in der Schildstimme. `shownTitle` ist die sichtbare Form
 * mit weichen Trennstrichen; vorgelesen wird `title` ohne sie (wie die Namen der Tab-Leiste).
 */
function InfoSection({
  title,
  shownTitle,
  children,
}: {
  title: string;
  shownTitle?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <div role="group" aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <h3 id={headingId} className="schild text-xl">
        {shownTitle ? (
          <>
            <span className="sr-only">{title}</span>
            <span aria-hidden="true">{shownTitle}</span>
          </>
        ) : (
          title
        )}
      </h3>
      {children}
    </div>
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
 * „Über den Raum“: Zugang, Öffnungszeiten und die übrigen Angaben, ab 1024 px nebeneinander. `week`
 * sind die Öffnungszeiten aus Raum und Gebäude (`null`, solange das Gebäude lädt oder fehlt).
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

  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-5', className)}>
      <h2 id={headingId} className="schild text-2xl">
        Über den Raum
      </h2>
      <div className="grid content-start gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
        <InfoSection title="Zugang">
          {/* Neben dem Zeichen mindestens 8 em Text; sonst (große Schrift am Handy) steht der Text
              darunter über die volle Breite, statt dass „Schlüsselbox.“ mitten im Wort umbricht */}
          <div className="flex flex-wrap items-start gap-3">
            <AccessIcon className="mt-0.5 size-5 shrink-0 text-ink-2" aria-hidden />
            <div className="flex min-w-0 flex-[1_1_8em] flex-col gap-1">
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

        {/* Weicher Trennstrich an der Fuge: In der Schildstimme passt das Wort bei 320 px und 200 %
            nicht in eine Zeile und brach sonst als „Öffnungszeit|en“ um (INT-46) */}
        <InfoSection title="Öffnungszeiten" shownTitle={'Öffnungs\u00ADzeiten'}>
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
    </section>
  );
}
