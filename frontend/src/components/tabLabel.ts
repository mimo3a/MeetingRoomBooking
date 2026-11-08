/**
 * Trennstellen der Namen in der Tab-Leiste, mit `|` markiert. Bei vergrößerter Schrift passt ein
 * Name nicht mehr in ein Viertel der Breite (gemessen mit vier Tabs: „Verwaltung“ bei 320 px ab
 * 106 %, bei 390 px ab 129 %; viele Android-Handys stehen auf 115 bis 130 %). Ohne Trennstellen brach
 * der Browser ihn irgendwo um („Buchunge|n“), weil Chrome unter Windows kein Deutsch trennt und
 * `hyphens: auto` dort nichts bewirkt. Mit weichen Trennstrichen (U+00AD) trennt jeder Browser nur
 * an diesen Stellen und zeigt dort einen Strich („Ver-wal-tung“). Ein neuer Eintrag der Tab-Leiste
 * bekommt hier seine Silben; `tabLabel.test.ts` prüft, dass keiner fehlt.
 */
const SYLLABLES: Record<string, string> = {
  Räume: 'Räu|me',
  Buchungen: 'Bu|chun|gen',
  Verwaltung: 'Ver|wal|tung',
  Statistik: 'Sta|tis|tik',
};

/** Weicher Trennstrich: unsichtbar, außer der Browser trennt an dieser Stelle. */
export const SOFT_HYPHEN = '\u00AD';

/** Name für die Tab-Leiste mit weichen Trennstrichen; ohne Eintrag unverändert. */
export function tabLabelWithBreaks(label: string): string {
  return SYLLABLES[label]?.split('|').join(SOFT_HYPHEN) ?? label;
}
