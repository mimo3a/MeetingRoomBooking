import { CalendarClock } from 'lucide-react';
import { PageTitle, Today } from '@/components/PageTitle';
import { EmptyState } from '@/components/ui/EmptyState';

/** Meine Buchungen. Die Liste mit Check-in und Stornieren folgt. */
export function MyBookingsPage() {
  return (
    <section aria-labelledby="bookings-heading">
      <PageTitle id="bookings-heading" title="Meine Buchungen" context={<Today />} />
      <EmptyState
        icon={<CalendarClock className="size-6" />}
        title="Deine Buchungen stehen bald hier"
        description="Dann siehst du, was als Nächstes ansteht, und kannst einchecken oder stornieren."
      />
    </section>
  );
}
