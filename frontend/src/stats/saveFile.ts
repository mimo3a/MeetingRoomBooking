/** So lange bleibt die Adresse des Blobs gültig: Safari (iOS) liest die Datei erst nach dem Klick. */
const REVOKE_AFTER_MS = 60_000;

/**
 * Gibt einen Blob als Datei zum Speichern aus (Download des Browsers): ein unsichtbarer Link mit
 * `download`, ein Klick, danach weg. Für Dateien, die nur mit Token zu haben sind (CSV der
 * Statistik); ein normaler Link schickte den Token nicht mit.
 */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
