import { BarChart3 } from 'lucide-react';
import { PageTitle } from '@/components/PageTitle';
import { EmptyState } from '@/components/ui/EmptyState';

/** Statistik (nur Admin). Die Auswertungen folgen. */
export function StatisticsPage() {
  return (
    <section aria-labelledby="stats-heading">
      <PageTitle id="stats-heading" title="Statistik" context="Auslastung und Stoßzeiten" />
      <EmptyState
        icon={<BarChart3 className="size-6" />}
        title="Die Auswertung kommt bald"
        description="Dann siehst du hier, wie die Räume genutzt werden und wie viele Buchungen ohne Check-in verfallen."
      />
    </section>
  );
}
