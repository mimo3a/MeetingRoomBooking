import { CloudDownload, TriangleAlert } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

/**
 * Ein nachgeladener Teil der App (Raumseite, Verwaltung, Türanzeige) ließ sich nicht laden. Nach
 * einem Update gibt es die alten Dateien (`AdminPage-C8pL2lGv.js`) nicht mehr, ein offener Tab
 * fragt aber noch nach ihnen. Die Meldungen unterscheiden sich je Browser.
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === 'ChunkLoadError' ||
    /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
      error.message,
    )
  );
}

function reload() {
  window.location.reload();
}

/** Was statt der Seite steht: nach einem Update „Neue Version“, sonst ein allgemeiner Fehler. */
function ErrorFallback({ error }: { error: Error }) {
  const update = isChunkLoadError(error);
  const title = update ? 'Neue Version verfügbar' : 'Seite konnte nicht angezeigt werden';
  return (
    <section aria-labelledby="error-heading">
      <PageTitle id="error-heading" title={title} />
      {/* Am Handy steht die Überschrift nicht sichtbar da (der Header nennt die Seite): der
          leere Zustand sagt deshalb selbst, was los ist, mit anderen Worten als die Überschrift */}
      <EmptyState
        icon={update ? <CloudDownload className="size-6" /> : <TriangleAlert className="size-6" />}
        title={update ? 'Die App wurde aktualisiert' : 'Beim Anzeigen ist ein Fehler aufgetreten'}
        description={
          update
            ? 'Lade die Seite neu, dann geht es mit der neuen Version weiter.'
            : 'Lade die Seite neu. Hilft das nicht, wähle einen anderen Bereich.'
        }
        action={<Button onClick={reload}>Neu laden</Button>}
      />
    </section>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Außerhalb des Rahmens der App (Türanzeige): die Meldung bekommt ein eigenes `main`. */
  standalone?: boolean;
  /** Wechselt der Schlüssel (andere Adresse), versucht die Grenze es neu, statt den Fehler stehen zu lassen. */
  resetKey?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
  resetKey?: string;
}

/**
 * Fehlergrenze um den Inhalt einer Seite: Scheitert das Nachladen eines Teils oder wirft eine
 * Komponente beim Rendern, steht statt einer weißen Seite eine Meldung mit „Neu laden“, und der
 * Rahmen der App (Header, Navigation) bleibt bedienbar. Ohne Grenze hängt React den ganzen Baum ab.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  static getDerivedStateFromProps(
    props: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ): Partial<ErrorBoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    // Für die Entwicklerwerkzeuge; Personendaten stehen in keiner Fehlermeldung der App
    console.error(error, info.componentStack);
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return this.props.standalone ? (
      <main id="main" tabIndex={-1} className="page-frame py-10 outline-none">
        <ErrorFallback error={error} />
      </main>
    ) : (
      <ErrorFallback error={error} />
    );
  }
}
