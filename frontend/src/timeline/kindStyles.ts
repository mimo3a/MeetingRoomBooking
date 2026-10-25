import type { BlockKind } from '@/timeline/slots';

/*
 * Aussehen der Blöcke, wie in der Tagesleiste (ui/DayTrack): belegt rot, reserviert gelb mit
 * Schraffur, die eigene Buchung blau, vorbei grau. Weißer Text nur auf Rot und Blau, auf Gelb und
 * Grau steht er in `ink` (docs/design/tokens.md). Über der Schraffur liegt der Text auf einem
 * gelben Streifen, sonst wäre er schlecht lesbar.
 */
export const blockClasses: Record<BlockKind, string> = {
  occupied: 'bg-occupied-solid text-on-accent',
  reserved: 'hatch text-ink',
  mine: 'bg-accent text-on-accent',
  past: 'bg-past text-ink',
};

export const blockTextClasses: Record<BlockKind, string> = {
  occupied: '',
  reserved: 'bg-reserved-solid',
  mine: '',
  past: '',
};

/*
 * Ab welcher Breite eines Blocks das Wort und die Zeit hineinpassen (Container-Abfragen, 13 px
 * Schrift). Schmaler zeigt der Block nur das Zeichen; die Zeit steht in der Liste und im Namen der
 * Viertelstunde. Ganze Klassennamen, damit Tailwind sie findet.
 */
export const wordVisible: Record<BlockKind, string> = {
  occupied: 'hidden @min-[4.25rem]:inline',
  reserved: 'hidden @min-[5.75rem]:inline',
  mine: 'hidden @min-[7.75rem]:inline',
  past: 'hidden @min-[3.5rem]:inline',
};

export const timeVisible: Record<BlockKind, string> = {
  occupied: 'hidden @min-[11rem]:inline',
  reserved: 'hidden @min-[12.5rem]:inline',
  mine: 'hidden @min-[14.5rem]:inline',
  past: 'hidden @min-[10.25rem]:inline',
};
