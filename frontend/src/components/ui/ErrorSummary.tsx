/**
 * Ruhige Ansage nach dem Absenden eines Formulars mit mehreren Fehlern, nur für Screenreader:
 * „3 Fehler im Formular, der Fokus steht auf dem ersten.“ Die Fehler selbst stehen am Feld und
 * hängen per aria-describedby daran (ohne `role="alert"`); der Fokus springt aufs erste Feld mit
 * Fehler, und der Screenreader liest Feld und Fehler dort vor. Die Zahl sagt, dass es weitere gibt,
 * höflich danach statt durcheinander. Bei einem oder keinem Fehler bleibt sie leer.
 *
 * Die Live-Region steht immer im Dokument, nur ihr Text wechselt: eine neu eingefügte Region mit
 * Text lesen nicht alle Screenreader vor.
 */
export function ErrorSummary({ count }: { count: number }) {
  return (
    <p role="status" className="sr-only">
      {count > 1 ? `${count} Fehler im Formular, der Fokus steht auf dem ersten.` : ''}
    </p>
  );
}
