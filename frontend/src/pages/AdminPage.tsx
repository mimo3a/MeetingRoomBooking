import { Building2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';

/** Verwaltung (nur Admin). Formulare für Gebäude, Räume und Tags folgen mit INT-17/INT-18. */
export function AdminPage() {
  return (
    <section aria-labelledby="admin-heading">
      <h1 id="admin-heading" className="text-3xl font-semibold text-ink">
        Verwaltung
      </h1>
      <EmptyState
        icon={<Building2 className="size-6" />}
        title="Gebäude, Räume und Tags"
        description="Hier legst du bald Gebäude, Stockwerke, Räume und Tags an. Die Schnittstellen dafür stehen schon."
      />
    </section>
  );
}
