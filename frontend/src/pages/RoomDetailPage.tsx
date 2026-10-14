import { useQuery } from '@tanstack/react-query';
import { DoorClosed } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { fetchRoom } from '@/api/rooms';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';

// Die Timeline lädt mit der Seite nach, nicht schon mit der Startseite
const RoomSchedule = lazy(() =>
  import('@/timeline/RoomSchedule').then((module) => ({ default: module.RoomSchedule })),
);

/**
 * Raumdetails. Bisher nur die Belegung als Timeline (Woche oder Tag, INT-23), damit die Raumkarten
 * ein Ziel haben; Status, Ausstattung, Gehzeit und Zugang folgen mit INT-22, das die Seite frei
 * umbauen kann.
 */
export function RoomDetailPage() {
  const { roomId } = useParams();
  const id = Number(roomId);
  const valid = Number.isInteger(id) && id > 0;
  // Nur für die Kontextzeile: ohne sie sagt die Seite nirgends, welcher Raum zu sehen ist
  const room = useQuery({
    queryKey: ['room', id],
    queryFn: () => fetchRoom(id),
    enabled: valid,
  });
  const missing = room.error instanceof ApiError && room.error.status === 404;

  return (
    <section aria-labelledby="room-heading" className="flex flex-col gap-6 pb-4">
      <PageTitle
        id="room-heading"
        title="Raumdetails"
        context={room.data ? `${room.data.name}, ${room.data.buildingName}` : undefined}
      />
      {valid && !missing ? (
        <>
          <Notice>Status, Ausstattung und Zugang des Raums stehen bald hier.</Notice>
          {/* Anderer Raum, neue Timeline: Zeitraum und Woche beginnen wieder bei heute */}
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <RoomSchedule key={id} roomId={id} />
          </Suspense>
        </>
      ) : (
        <EmptyState
          icon={<DoorClosed className="size-6" />}
          title="Diesen Raum gibt es nicht"
          description={
            missing
              ? 'Vielleicht wurde er entfernt, oder du darfst ihn nicht buchen.'
              : 'Der Link ist unvollständig. Wähle den Raum in der Raumliste.'
          }
          action={
            <Button variant="secondary" asChild>
              <Link to="/">Zur Raumliste</Link>
            </Button>
          }
        />
      )}
    </section>
  );
}
