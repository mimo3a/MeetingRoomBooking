import { SOFT_HYPHEN, headerTitleWords } from '@/components/headerTitle';
import { headerTitleFor, navItems } from '@/navigation';

describe('headerTitleWords', () => {
  // Was im Header am Handy stehen kann: die Kurzform der Bereiche und Unterseiten, wo es eine gibt
  // (wie headerTitleFor), dazu Konto, Sperrseite und „Nicht gefunden“, und die Titel offener
  // Branches, damit sie nach dem Merge schon Silben haben
  const titles = [
    ...navItems.flatMap((item) => [
      item.shortLabel ?? item.label,
      ...(item.pages ?? []).map((page) => page.shortTitle ?? page.title),
    ]),
    headerTitleFor('/konto', 'USER'),
    headerTitleFor('/statistik', 'USER'),
    headerTitleFor('/gibt-es-nicht', 'ADMIN'),
    'Simulator',
    'Ereignislog',
  ];

  it('kennt die Titel aus der Navigation und die festen Titel', () => {
    expect(titles).toEqual(
      expect.arrayContaining(['Räume', 'Buchungen', 'Verwaltung', 'Alle Buchungen', 'Nutzer']),
    );
    expect(titles).toEqual(expect.arrayContaining(['Konto', 'Kein Zugriff', 'Nicht gefunden']));
  });

  // Gemessen bei 320 px und 200 % Schrift: Die Zeile des Titels ist 256 px breit, „Verwaltung“
  // braucht 254 px. Ein Wort mit mehr als fünf Buchstaben braucht deshalb Silben als Reserve, und
  // keine Silbe ist länger als fünf Buchstaben (sonst bräche sie wieder mitten im Wort)
  it.each(titles)(
    'gibt jedem längeren Wort von „%s“ Silben mit höchstens fünf Buchstaben',
    (title) => {
      for (const word of headerTitleWords(title)) {
        const letters = word.replaceAll(SOFT_HYPHEN, '');
        if (letters.length > 5) expect(word, letters).toContain(SOFT_HYPHEN);
        for (const syllable of word.split(SOFT_HYPHEN)) {
          expect(syllable.length, letters).toBeLessThanOrEqual(5);
        }
      }
    },
  );

  it.each(titles)('ergibt ohne weiche Trennstriche wieder „%s“', (title) => {
    expect(headerTitleWords(title).join(' ').replaceAll(SOFT_HYPHEN, '')).toBe(title);
  });

  it('trennt in Wörter und setzt die Silben', () => {
    expect(headerTitleWords('Alle Buchungen')).toEqual([
      'Alle',
      `Bu${SOFT_HYPHEN}chun${SOFT_HYPHEN}gen`,
    ]);
    expect(headerTitleWords('Verwaltung')).toEqual([`Ver${SOFT_HYPHEN}wal${SOFT_HYPHEN}tung`]);
  });

  it('lässt kurze Wörter und Wörter ohne Eintrag unverändert', () => {
    expect(headerTitleWords('Raum')).toEqual(['Raum']);
    expect(headerTitleWords('Tags')).toEqual(['Tags']);
    expect(headerTitleWords('UI-Grundlage')).toEqual(['UI-Grundlage']);
  });
});
