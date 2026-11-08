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
      {/* Ohne Titel: die Überschrift sagt schon, was los ist (am Handy der Header) */}
      <EmptyState
        icon={<Signpost className="size-6" />}
        description="Die Adresse gibt es nicht oder nicht mehr. Vielleicht hast du dich vertippt."
        action={
          // `wrap`: Bei 320 px und 200 % Schrift ragte die Schaltfläche 23 px über den Rand
          <Button asChild variant="secondary" wrap>
            <Link to="/">Zu den Räumen</Link>
          </Button>
        }
      />
    </section>
  );
}
