import { Signpost } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

/** Für Adressen, hinter denen keine Seite steht. */
export function NotFoundPage() {
  return (
    <section aria-labelledby="notfound-heading">
      <PageTitle id="notfound-heading" title="Seite nicht gefunden" />
      <EmptyState
        icon={<Signpost className="size-6" />}
        title="Unter dieser Adresse gibt es nichts"
        description="Vielleicht hat sich die Adresse geändert oder du hast dich vertippt."
        action={
          <Button asChild variant="secondary">
            <Link to="/">Zu den Räumen</Link>
          </Button>
        }
      />
    </section>
  );
}
