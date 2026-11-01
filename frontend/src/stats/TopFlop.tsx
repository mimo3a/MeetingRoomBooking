import type { RoomStats } from '@/api/stats';
import { DataTable, Value, bodyCell, headCell, numberCell } from '@/stats/StatsParts';
import { countText, percentText } from '@/stats/statsFormat';

function RankTable({
  caption,
  label,
  rooms,
}: {
  caption: string;
  label: string;
  rooms: RoomStats[];
}) {
  return (
    <DataTable caption={caption} label={label}>
      <thead>
        <tr>
          <th scope="col" className={`${headCell} w-10`}>
            Platz
          </th>
          <th scope="col" className={headCell}>
            Raum
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Auslastung
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Buchungen
          </th>
        </tr>
      </thead>
      <tbody>
        {rooms.map((room, index) => (
          <tr key={room.roomId}>
            <td className={`${bodyCell} tnum`}>{index + 1}.</td>
            <th scope="row" className={`${bodyCell} min-w-28 text-left font-normal wrap-anywhere`}>
              <span className="block font-semibold">
                <bdi>{room.roomName}</bdi>
              </span>
              {/* Vorgelesen als „I-2.01 Konferenz, MCI I“ statt zusammengeklebt */}
              <span className="sr-only">,</span>{' '}
              <span className="block text-meta text-ink-2">
                <bdi>{room.buildingName}</bdi>
                {!room.active && ', deaktiviert'}
              </span>
            </th>
            <td className={`${bodyCell} ${numberCell} font-semibold`}>
              <Value text={percentText(room.utilizationPercent)} />
            </td>
            <td className={`${bodyCell} ${numberCell}`}>{countText(room.bookings)}</td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}

/**
 * Top 5 und Flop 5 nach Auslastung, wie sie die API liefert (nur Räume mit Öffnungszeit). Bei
 * weniger als zehn Räumen stehen manche in beiden Listen; das sagt der Satz darunter.
 */
export function TopFlopSection({ top, flop }: { top: RoomStats[]; flop: RoomStats[] }) {
  const overlap = top.some((room) => flop.some((other) => other.roomId === room.roomId));
  return (
    <section aria-labelledby="stats-topflop-heading" className="flex min-w-0 flex-col gap-4">
      <h2 id="stats-topflop-heading" className="schild text-2xl">
        Top und Flop
      </h2>
      {top.length === 0 ? (
        <p className="text-sm text-ink-2">
          Kein Raum hat eine Öffnungszeit, deshalb gibt es keine Rangliste.
        </p>
      ) : (
        <>
          <div className="grid gap-8 md:grid-cols-2">
            <RankTable
              caption="Top 5: die höchste Auslastung zuerst"
              label="Tabelle Top 5"
              rooms={top}
            />
            <RankTable
              caption="Flop 5: die niedrigste Auslastung zuerst"
              label="Tabelle Flop 5"
              rooms={flop}
            />
          </div>
          {overlap && (
            <p className="text-sm text-ink-2">
              Bei weniger als zehn Räumen mit Öffnungszeit stehen manche Räume in beiden Listen.
            </p>
          )}
        </>
      )}
    </section>
  );
}
