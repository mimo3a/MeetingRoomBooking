/**
 * Silben der Wörter in den Seitentiteln, die am Handy im Header stehen, mit `|` markiert. Passt ein
 * Wort bei großer Schrift nicht in seine Zeile, bräche der Browser es sonst irgendwo um
 * („Verwaltun|g“), denn Chrome unter Windows trennt Deutsch nicht und `hyphens: auto` bewirkt dort
 * nichts. Mit weichen Trennstrichen (U+00AD) trennt jeder Browser nur an diesen Stellen und zeigt
 * dort einen Strich („Ver-wal-tung“). Dasselbe Vorgehen wie für die Namen der Tab-Leiste (INT-46).
 *
 * Gemessen (08.11., 320 bis 414 px, 100 bis 200 % Schrift): Heute passt jeder Titel ohne Trennung,
 * „Verwaltung“ bei 320 px und 200 % mit 2 px Luft (254 von 256 px). Die Silben sind die Reserve
 * für andere Schriftbilder und neue Titel. Ein neuer Titel bekommt hier seine Silben;
 * `headerTitle.test.ts` prüft, dass keinem Wort mit mehr als fünf Buchstaben welche fehlen. Mit
 * dabei die Titel „Simulator“ (INT-36) und „Ereignislog“ (INT-38). Die Tab-Leiste nimmt dieselbe
 * Liste (`tabLabel.ts`).
 */
export const SYLLABLES: Record<string, string> = {
  Räume: 'Räu|me',
  Buchungen: 'Bu|chun|gen',
  Verwaltung: 'Ver|wal|tung',
  Statistik: 'Sta|tis|tik',
  Nutzer: 'Nut|zer',
  Konto: 'Kon|to',
  Zugriff: 'Zu|griff',
  gefunden: 'ge|fun|den',
  Simulator: 'Si|mu|la|tor',
  Ereignislog: 'Er|eig|nis|log',
};

/** Weicher Trennstrich: unsichtbar, außer der Browser trennt an dieser Stelle. */
export const SOFT_HYPHEN = '\u00AD';

/**
 * Wörter eines Titels für den Header am Handy, je Wort mit weichen Trennstrichen an den Silben
 * (Wörter ohne Eintrag unverändert). Der Header setzt jedes Wort in einen eigenen Kasten, damit ein
 * Titel aus mehreren Wörtern zuerst zwischen den Wörtern umbricht („Alle|Buchungen“) und ein Wort
 * nur dann an einer Silbe, wenn es allein nicht in die Zeile passt.
 */
export function headerTitleWords(title: string): string[] {
  return title
    .split(' ')
    .filter(Boolean)
    .map((word) => SYLLABLES[word]?.split('|').join(SOFT_HYPHEN) ?? word);
}
