import { SOFT_HYPHEN, tabLabelWithBreaks } from '@/components/tabLabel';
import { navItems } from '@/navigation';

describe('tabLabelWithBreaks', () => {
  // Was in der Tab-Leiste steht: die Kurzform, wo es eine gibt (wie in TabBar.tsx)
  const labels = navItems.map((item) => item.shortLabel ?? item.label);

  it.each(labels)(
    'gibt „%s“ Trennstellen, die ohne weiche Trennstriche den Namen ergeben',
    (label) => {
      const shown = tabLabelWithBreaks(label);

      expect(shown).toContain(SOFT_HYPHEN);
      expect(shown.replaceAll(SOFT_HYPHEN, '')).toBe(label);
    },
  );

  // Gemessen bei 320 px und 200 % Schrift: in ein Viertel der Breite passen höchstens fünf
  // Buchstaben je Zeile („chun-“); längere Silben brächen wieder mitten im Wort um
  it.each(labels)('trennt „%s“ in Silben mit höchstens vier Buchstaben', (label) => {
    for (const syllable of tabLabelWithBreaks(label).split(SOFT_HYPHEN)) {
      expect(syllable.length).toBeLessThanOrEqual(4);
    }
  });

  it('lässt Namen ohne Eintrag unverändert', () => {
    expect(tabLabelWithBreaks('Hilfe')).toBe('Hilfe');
    expect(tabLabelWithBreaks('Check-in')).toBe('Check-in');
  });
});
