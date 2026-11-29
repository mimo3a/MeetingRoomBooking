import type { HTMLAttributes } from 'react';
import { dayTrackKindClass, type DayTrackBlockKind } from '@/components/ui/dayTrackKinds';
import { cn } from '@/lib/cn';

export type { DayTrackBlockKind };

export interface DayTrackBlock {
  /** Beginn und Ende in Minuten seit Mitternacht. */
  from: number;
  to: number;
  kind: DayTrackBlockKind;
  /** Name des Blocks für Screenreader und als Tooltip, z. B. „Belegt 09:00 bis 11:30“. */
  label: string;
}

export interface DayTrackProps extends HTMLAttributes<HTMLDivElement> {
  blocks: DayTrackBlock[];
  /** Aktuelle Zeit in Minuten seit Mitternacht; zeichnet die Jetzt-Linie. */
  now?: number;
  /** Beginn und Ende des gezeigten Tages in Minuten seit Mitternacht (Standard 07:00 bis 22:00). */
  dayStart?: number;
  dayEnd?: number;
  /** `md`: 32 px hoch (Tablet, Desktop). `sm`: 24 px (Handy). */
  size?: 'md' | 'sm';
  /**
   * Orientierung zum Ablesen der Uhrzeit (Raumliste, INT-105): kräftigere Striche zu jeder geraden
   * Stunde (dort stehen die Zahlen der Stundenskala), der vergangene Teil des Tages grau hinterlegt
   * (nur mit `now`) und die Beginnzeit in jedem Block, der breit genug dafür ist.
   */
  readable?: boolean;
}

/** Minuten seit Mitternacht als „HH:MM“. */
function clock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * Schrift der Beginnzeit je Art. Auf der Schraffur steht die Zeit auf einer gelben Fläche ohne
 * Streifen, sonst wäre sie schlecht lesbar; auf den vollen Farben genügt die Schriftfarbe
 * (Kontrast in hell und dunkel mindestens 4,5:1).
 */
const timeClass: Record<DayTrackBlockKind, string> = {
  occupied: 'text-canvas',
  reserved: 'bg-reserved-solid text-ink',
  mine: 'text-on-accent',
  past: 'text-ink',
};

/** Prozentwert mit höchstens drei Nachkommastellen, ohne angehängte Nullen. */
function percent(value: number): string {
  return `${Number((value * 100).toFixed(3))}%`;
}

/**
 * Tagesleiste: ein Tag als waagrechte Spur mit Stundenstrichen, die Buchungen als Blöcke darauf.
 * Lage und Breite der Blöcke sind Anteile des Tages in Prozent, die Leiste passt sich also jeder
 * Breite an. Was über den gezeigten Tag hinausragt, wird abgeschnitten. Die Jetzt-Linie steht oben
 * und unten 4 px über; eine Liste, in der die Linie durch alle Zeilen laufen soll, setzt den
 * Überstand mit `[--now-overshoot:0.75rem]` auf den Innenabstand ihrer Zeilen.
 * Im Kontrastmodus (forced-colors) behält die Leiste ihre Farben, sonst verschwänden die Blöcke.
 *
 * Die Leiste ist ein Bild zum Status, nie die einzige Auskunft: Die Namen der Blöcke erreichen nur
 * Screenreader und den Mauszeiger (title), und belegt, eigene Buchung und vorbei trennt allein die
 * Farbe. Wer die Leiste einsetzt, stellt deshalb den Status als Text daneben (`StatusBadge` mit
 * Zeit) und zeigt, wo mehrere Arten von Blöcken vorkommen, eine sichtbare Legende.
 */
export function DayTrack({
  blocks,
  now,
  dayStart = 420,
  dayEnd = 1320,
  size = 'md',
  readable = false,
  className,
  style,
  ...rest
}: DayTrackProps) {
  const span = dayEnd - dayStart;
  // Stundenstriche: der erste sitzt auf der ersten vollen Stunde ab Tagesbeginn
  const firstTick = percent(((60 - (dayStart % 60)) % 60) / span);
  const tick = percent(60 / span);
  const showNow = now !== undefined && now >= dayStart && now <= dayEnd;
  // Kräftige Striche zu jeder geraden Stunde, der erste auf der ersten geraden Stunde ab Tagesbeginn
  const firstMajor = percent(((120 - (dayStart % 120)) % 120) / span);
  const major = percent(120 / span);
  const hourLines = `repeating-linear-gradient(to right, var(--line) ${firstTick}, var(--line) calc(${firstTick} + 1px), transparent calc(${firstTick} + 1px), transparent calc(${firstTick} + ${tick}))`;
  const majorLines = `repeating-linear-gradient(to right, var(--line-strong) ${firstMajor}, var(--line-strong) calc(${firstMajor} + 1px), transparent calc(${firstMajor} + 1px), transparent calc(${firstMajor} + ${major}))`;
  const pastEnd = now === undefined ? 0 : Math.min(Math.max(now, dayStart), dayEnd);

  return (
    <div
      className={cn(
        'relative forced-color-adjust-none bg-surface-2',
        size === 'md' ? 'h-8' : 'h-6',
        className,
      )}
      style={{
        backgroundImage: readable ? `${majorLines}, ${hourLines}` : hourLines,
        ...style,
      }}
      {...rest}
    >
      {readable && pastEnd > dayStart && (
        <span
          aria-hidden="true"
          data-past=""
          className="absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
          style={{ width: percent((pastEnd - dayStart) / span) }}
        />
      )}
      {blocks.map((block) => {
        const from = Math.max(block.from, dayStart);
        const to = Math.min(block.to, dayEnd);
        if (to <= from) return null;
        return (
          <span
            key={`${block.kind}-${block.from}-${block.to}`}
            role="img"
            aria-label={block.label}
            title={block.label}
            data-kind={block.kind}
            className={cn(
              'absolute rounded-block',
              size === 'md' ? 'inset-y-[5px]' : 'inset-y-1',
              dayTrackKindClass[block.kind],
              // Der Block ist sein eigener Container: Die Zeit erscheint nur, wenn sie ganz hineinpasst
              readable && '@container flex items-center overflow-hidden',
            )}
            style={{ left: percent((from - dayStart) / span), width: percent((to - from) / span) }}
          >
            {readable && (
              <span
                aria-hidden="true"
                className={cn(
                  'tnum ml-0.5 hidden rounded-[2px] px-0.5 text-[0.6875rem] leading-none font-semibold @min-[2.25rem]:block',
                  timeClass[block.kind],
                )}
              >
                {clock(block.from)}
              </span>
            )}
          </span>
        );
      })}
      {showNow && (
        <span
          aria-hidden="true"
          data-now=""
          className="absolute inset-y-[calc(var(--now-overshoot,0.25rem)*-1)] w-0.5 bg-accent"
          style={{ left: percent((now - dayStart) / span) }}
        />
      )}
    </div>
  );
}
