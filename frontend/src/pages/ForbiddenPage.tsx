import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

/** Für Bereiche, die die eigene Rolle nicht sehen darf (z. B. Verwaltung für Studierende). */
export function ForbiddenPage() {
  return (
    <section aria-labelledby="forbidden-heading">
      <PageTitle id="forbidden-heading" title="Kein Zugriff" />
      <EmptyState
        icon={<ShieldAlert className="size-6" />}
        title="Dieser Bereich ist für Admins"
        description="Mit deinem Konto kannst du Räume suchen und deine Buchungen verwalten."
        action={
          <Button asChild variant="secondary">
            <Link to="/">Zu den Räumen</Link>
          </Button>
        }
      />
    </section>
  );
}
