import { Building2 } from 'lucide-react';
import { PageTitle } from '@/components/PageTitle';
import { EmptyState } from '@/components/ui/EmptyState';

/** Verwaltung (nur Admin). Die Formulare für Gebäude, Stockwerke, Räume und Tags folgen. */
export function AdminPage() {
  return (
    <section aria-labelledby="admin-heading">
      <PageTitle id="admin-heading" title="Verwaltung" context="Gebäude, Stockwerke und Räume" />
      <EmptyState
        icon={<Building2 className="size-6" />}
        title="Hier legst du bald Räume an"
        description="Gebäude, Stockwerke, Räume und Tags kannst du dann hier anlegen und ändern."
      />
    </section>
  );
}
