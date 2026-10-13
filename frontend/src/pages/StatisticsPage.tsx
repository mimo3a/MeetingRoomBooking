import { BarChart3 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';

/** Statistik (nur Admin). Inhalte folgen mit INT-39/INT-40. */
export function StatisticsPage() {
  return (
    <section aria-labelledby="stats-heading">
      <h1 id="stats-heading" className="text-3xl font-semibold text-ink">
        Statistik
      </h1>
      <EmptyState
        icon={<BarChart3 className="size-6" />}
        title="Auslastung und Stoßzeiten"
        description="Hier siehst du bald, wie die Räume genutzt werden und wie viele Buchungen ungenutzt verfallen."
      />
    </section>
  );
}
