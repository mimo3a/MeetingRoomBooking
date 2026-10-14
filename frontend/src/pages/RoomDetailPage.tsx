import { DoorOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

/** Raumdetails. Platzhalter, damit die Raumkarten ein Ziel haben; der Inhalt folgt mit INT-22. */
export function RoomDetailPage() {
  return (
    <section aria-labelledby="room-heading">
      <PageTitle id="room-heading" title="Raumdetails" />
      <EmptyState
        icon={<DoorOpen className="size-6" />}
        title="Diese Seite ist noch in Arbeit"
        description="Status, Ausstattung, Zugang und Timeline des Raums stehen bald hier."
        action={
          <Button variant="secondary" asChild>
            <Link to="/">Zur Raumliste</Link>
          </Button>
        }
      />
    </section>
  );
}
