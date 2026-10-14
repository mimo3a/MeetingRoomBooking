import { Building2 } from 'lucide-react';
import { AdminSection } from '@/admin/AdminSection';
import { EmptyState } from '@/components/ui/EmptyState';

/** Startseite der Verwaltung: Gebäude, Stockwerke und Räume. Die Formulare folgen. */
export function FacilitiesPage() {
  return (
    <AdminSection id="admin-heading" title="Verwaltung" context="Gebäude, Stockwerke und Räume">
      <EmptyState
        icon={<Building2 className="size-6" />}
        title="Hier legst du bald Räume an"
        description="Gebäude, Stockwerke und Räume kannst du dann hier anlegen und ändern. Die Ausstattung pflegst du schon jetzt unter „Tags“."
      />
    </AdminSection>
  );
}
