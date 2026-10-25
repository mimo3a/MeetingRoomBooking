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
