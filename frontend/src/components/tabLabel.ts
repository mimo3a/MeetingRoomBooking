import { SOFT_HYPHEN, SYLLABLES } from '@/components/headerTitle';

export { SOFT_HYPHEN };

/**
 * Name für die Tab-Leiste mit weichen Trennstrichen; ohne Eintrag unverändert. Bei vergrößerter
 * Schrift passt ein Name nicht mehr in ein Viertel der Breite (gemessen mit vier Tabs: „Verwaltung“
 * bei 320 px ab 106 %, bei 390 px ab 129 %; viele Android-Handys stehen auf 115 bis 130 %). Ohne
 * Trennstellen brach der Browser ihn irgendwo um („Buchunge|n“), weil Chrome unter Windows kein
 * Deutsch trennt und `hyphens: auto` dort nichts bewirkt. Mit weichen Trennstrichen (U+00AD) trennt
 * jeder Browser nur an diesen Stellen und zeigt dort einen Strich („Ver-wal-tung“). Die Silben stehen
 * einmal in `headerTitle.ts`, für Header und Tab-Leiste; ein neuer Eintrag der Tab-Leiste bekommt
 * dort seine Silben, `tabLabel.test.ts` prüft, dass keiner fehlt.
 */
export function tabLabelWithBreaks(label: string): string {
  return SYLLABLES[label]?.split('|').join(SOFT_HYPHEN) ?? label;
}
