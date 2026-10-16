import { Accessibility, Footprints, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import type { Room } from '@/api/rooms';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { floorLabel, walkShortLabel } from '@/rooms/roomFacts';
import type { RoomsListState } from '@/rooms/roomFilters';
import { availabilityText } from '@/rooms/roomTime';

/**
 * Ein Raum in der Liste. Die ganze Karte ist ein Ziel: der Link im Namen spannt sich über die
 * Fläche, der Fokusring liegt um die Karte. Status immer als Badge mit Icon und Text, darunter die
 * Zeit, bis zu der das gilt.
 */
export function RoomCard({ room }: { room: Room }) {
  const headingId = `room-${room.id}`;
  // Die Filter reisen mit: „Zurück zur Raumliste“ auf der Raumseite stellt sie wieder her
  const listState: RoomsListState = { roomsSearch: useLocation().search };
  return (
    <article
      aria-labelledby={headingId}
      // Lange Namen ohne Leerzeichen (Raum, Gebäude, Tags) brechen um, statt die Karte zu sprengen
      className="relative flex h-full flex-col gap-4 rounded-card border border-line bg-surface p-4 wrap-anywhere transition-[border-color] duration-fast ease-out-strong hover:border-line-strong"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 id={headingId} className="schild text-xl text-ink">
            <Link
              to={`/raeume/${room.id}`}
              state={listState}
              className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
            >
              {room.name}
            </Link>
          </h4>
          <p className="text-sm text-ink-2">
            {room.buildingName}, {floorLabel(room.floorLevel, room.floorName)}
          </p>
        </div>
        <StatusBadge status={room.status} className="shrink-0" />
      </div>

      <p className="tnum text-lg font-medium text-ink">{availabilityText(room)}</p>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
        <li className="flex items-center gap-1.5">
          <Users className="size-4 shrink-0" aria-hidden />
          <span className="tnum">
            {room.seats} {room.seats === 1 ? 'Sitzplatz' : 'Sitzplätze'}
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <Footprints className="size-4 shrink-0" aria-hidden />
          <span className="tnum">{walkShortLabel(room.walkMinutes)}</span>
        </li>
        {room.accessible && (
          <li className="flex items-center gap-1.5">
            <Accessibility className="size-4 shrink-0" aria-hidden />
            Barrierefrei
          </li>
        )}
      </ul>

      {room.tags.length > 0 && (
        <ul aria-label="Ausstattung" className="mt-auto flex flex-wrap gap-1.5">
          {room.tags.map((tag) => (
            <li
              key={tag.id}
              className="rounded-block border border-line px-2 py-0.5 text-meta text-ink-2"
            >
              {tag.name}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** Platzhalter in der Form einer Raumkarte, solange die Liste zum ersten Mal lädt. */
export function RoomCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
        <Skeleton className="h-7 w-20" />
      </div>
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-4 w-4/5" />
      <div className="flex gap-1.5">
        <Skeleton className="h-6 w-16" />
        <Skeleton className="h-6 w-24" />
      </div>
    </div>
  );
}
