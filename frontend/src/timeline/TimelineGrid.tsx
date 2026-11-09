import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { blockClasses, blockTextClasses, timeVisible, wordVisible } from '@/timeline/kindStyles';
import {
  blockLabel,
  dayParts,
  formatTime,
  kindWord,
  slotLabel,
  soonText,
  splitRoomName,
  timeRange,
  tooSoonText,
} from '@/timeline/labels';
import {
  fractionOf,
  hourColumns,
  selectionAt,
  SLOT_MINUTES,
  type SlotSelection,
  type TimelineModel,
  type TimelineRowModel,
  type TimelineSlot,
} from '@/timeline/slots';
import { KindGlyph, SoonGlyph } from '@/timeline/TimelineParts';

/** `room`: Zeilen sind Räume (Gebäudeansicht); `day`: Zeilen sind Tage eines Raums. */
export type RowKind = 'room' | 'day';

interface Cell {
  row: number;
  col: number;
}

const cellKey = ({ row, col }: Cell) => `${row}:${col}`;

/** Prozentwert mit höchstens drei Nachkommastellen, wie in der Tagesleiste. */
function percent(value: number): string {
  return `${Number((value * 100).toFixed(3))}%`;
}

/**
 * Wo der Fokus beim ersten Betreten liegt: in der Zeile von heute (sonst der ersten) auf der
 * ersten freien Viertelstunde, gibt es keine, auf der ersten offenen.
 */
function initialCell(model: TimelineModel): Cell {
  const row = Math.max(
    0,
    model.rows.findIndex((rowModel) => rowModel.isToday),
  );
  const slots = model.rows[row]?.slots ?? [];
  const free = slots.findIndex((slot) => slot.state === 'free');
  if (free >= 0) return { row, col: free };
  return {
    row,
    col: Math.max(
      0,
      slots.findIndex((slot) => slot.state !== 'closed'),
    ),
  };
}

/** Stundenstriche über die ganze Spur; der erste sitzt auf der ersten vollen Stunde. */
function tickBackground(model: TimelineModel): string {
  const span = model.to - model.from;
  const first = percent(((60 - (model.from % 60)) % 60) / span);
  const tick = percent(60 / span);
  return `repeating-linear-gradient(to right, var(--line) ${first}, var(--line) calc(${first} + 1px), transparent calc(${first} + 1px), transparent calc(${first} + ${tick}))`;
}

/**
 * Zustand der ganzen Zeile in Worten, neben dem Namen: Ein vergangener Tag sieht auf der Spur sonst
 * aus wie ein freier, nur ohne Blöcke.
 */
function rowState(rowModel: TimelineRowModel): string | null {
  if (rowModel.open === null) return 'Geschlossen';
  return rowModel.isPast ? 'Vorbei' : null;
}

function RowHeading({ rowModel, rowKind }: { rowModel: TimelineRowModel; rowKind: RowKind }) {
  const state = rowState(rowModel);
  if (rowKind === 'room') {
    const { code, label } = splitRoomName(rowModel.row.name);
    return (
      <>
        {code ? (
          <>
            <span className="schild min-w-0 text-lg wrap-anywhere">{code}</span>
            {label && (
              <span className="text-meta wrap-anywhere hyphens-auto text-ink-2">{label}</span>
            )}
          </>
        ) : (
          <span className="text-label font-semibold wrap-anywhere hyphens-auto">{label}</span>
        )}
        {state && <span className="text-meta text-ink-2">{state}</span>}
      </>
    );
  }
  const { weekday, date } = dayParts(rowModel.row.day);
  return (
    <>
      <span className="text-label font-semibold">
        {weekday} <span className="tnum font-normal text-ink-2">{date}</span>
      </span>
      {rowModel.isToday && <span className="text-meta font-semibold text-accent">Heute</span>}
      {state && <span className="text-meta text-ink-2">{state}</span>}
    </>
  );
}

/** Name des Zeilenkopfs: „Mittwoch, 14. Oktober, heute“ oder „I-1.04 Meeting, geschlossen“. */
function rowHeaderLabel(rowModel: TimelineRowModel, rowKind: RowKind): string {
  return [
    rowModel.row.name,
    rowKind === 'day' && rowModel.isToday ? 'heute' : null,
    rowState(rowModel)?.toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ');
}

/** Spur einer Zeile: Öffnungszeit als ruhige Fläche, Stundenstriche, Blöcke, Jetzt-Linie. */
function RowTrack({
  rowModel,
  model,
  ticks,
}: {
  rowModel: TimelineRowModel;
  model: TimelineModel;
  ticks: string;
}) {
  const span = model.to - model.from;
  return (
    // Im Kontrastmodus (forced-colors) behält die Spur ihre Farben, sonst verschwänden die Blöcke
    <div
      aria-hidden="true"
      className="pointer-events-none relative forced-color-adjust-none"
      style={{ gridColumn: '2 / -1', gridRow: 1 }}
    >
      {rowModel.open && (
        <span
          className="absolute inset-y-1.5 bg-surface-2"
          style={{
            left: percent(fractionOf(rowModel.open.from, model)),
            width: percent((rowModel.open.to - rowModel.open.from) / span),
          }}
        />
      )}
      <span className="absolute inset-x-0 inset-y-1.5" style={{ backgroundImage: ticks }} />
      {/* Scrollt das Raster am Handy in sich, klebt die Beschriftung eines Blocks wie die
          Stundenzahlen am Rand neben den Zeilenköpfen, solange vom Block etwas zu sehen ist: sonst
          rutschten Wort und Zeit unter die Zeilenköpfe. `overflow-clip` statt `overflow-hidden`,
          weil `hidden` den Block zum Scrollbereich macht und `sticky` dann am Block klebte. */}
      {rowModel.blocks.map((block) => (
        <span
          key={`${block.kind}-${block.from}`}
          data-kind={block.kind}
          className={cn(
            '@container absolute inset-y-[11px] flex items-center overflow-clip rounded-block',
            blockClasses[block.kind],
          )}
          style={{
            left: percent(fractionOf(block.from, model)),
            width: percent((block.to - block.from) / span),
          }}
        >
          <span
            className={cn(
              'sticky left-(--head) flex min-w-0 items-center gap-1 rounded-block px-1 text-meta leading-none font-semibold whitespace-nowrap',
              blockTextClasses[block.kind],
            )}
          >
            <KindGlyph kind={block.kind} />
            <span className={wordVisible[block.kind]}>{kindWord[block.kind]}</span>
            <span className={cn('tnum font-normal', timeVisible[block.kind])}>
              {timeRange(block.start, block.end)}
            </span>
          </span>
        </span>
      ))}
      {/* Frei, aber noch im Mindestvorlauf (INT-29): Punkte mit Uhr und, wo Platz ist, „erst ab
          11:00“. Kein Block, keine Farbe: die ruhige Fläche bleibt, das Muster unterscheidet */}
      {rowModel.soon.map((run) => (
        <span
          key={`soon-${run.from}`}
          data-soon=""
          className="@container lead-dots absolute inset-y-[11px] flex items-center overflow-clip rounded-block text-ink-2"
          style={{
            left: percent(fractionOf(run.from, model)),
            width: percent((run.to - run.from) / span),
          }}
        >
          <span className="sticky left-(--head) flex min-w-0 items-center gap-1 rounded-block bg-surface-2 px-1 text-meta leading-none font-semibold whitespace-nowrap">
            <SoonGlyph />
            {/* Kommt danach an diesem Tag nichts Buchbares mehr (Schluss, belegt), kein „erst ab
                22:30“ bei Schluss um 22:00: „nicht mehr“, den ganzen Satz sagen Name und Titel */}
            {rowModel.gaps.length > 0 ? (
              <span className="tnum hidden @min-[5.5rem]:inline">
                <span className="hidden @min-[7.75rem]:inline">erst </span>
                ab {formatTime(rowModel.bookableFrom)}
              </span>
            ) : (
              <span className="hidden @min-[6.25rem]:inline">nicht mehr</span>
            )}
          </span>
        </span>
      ))}
      {rowModel.now !== null && (
        <span
          data-now=""
          className="absolute -top-px -bottom-px w-0.5 bg-accent"
          style={{ left: percent(fractionOf(rowModel.now, model)) }}
        />
      )}
    </div>
  );
}

export interface TimelineGridProps {
  model: TimelineModel;
  /** Name des Rasters, z. B. „Zeitplan MCI I, Mittwoch, 14. Oktober“. */
  label: string;
  rowKind: RowKind;
  onSelectSlot: (selection: SlotSelection) => void;
}

/**
 * Das Raster: Zeilen sind Räume oder Tage, Spalten Viertelstunden. Ein CSS-Grid; jede Zeile ist
 * ein Subgrid, damit die Spalten über alle Zeilen bündig bleiben. Die Spur mit den Blöcken liegt
 * unter den Zellen und nimmt keine Klicks an; die Zellen sind durchsichtig und tragen Name und
 * Zustand für Screenreader (`role="grid"`).
 *
 * Tastatur nach dem Grid-Muster der ARIA Authoring Practices: ein Tab-Stopp (roving tabindex),
 * Pfeiltasten wandern, Pos1/Ende springen an Anfang und Ende der Zeile, mit Strg an Anfang und
 * Ende des Rasters, Eingabe oder Leertaste wählt eine freie Viertelstunde. Spaltenköpfe je Stunde
 * und Zeilenköpfe je Raum oder Tag sagen beim Wandern, wo man ist.
 *
 * Am Handy und auf Touch-Geräten ist jede Viertelstunde mindestens 24 px breit; das Raster scrollt
 * dann waagrecht in sich, die Zeilenköpfe bleiben stehen. Mit Maus ab 768 px passt der ganze Tag
 * in die Breite (Viertelstunden ab 8 px); die Liste ist die gleichwertige Alternative mit großen
 * Trefferflächen.
 */
export function TimelineGrid({ model, label, rowKind, onSelectSlot }: TimelineGridProps) {
  const descriptionId = useId();
  const rowCount = model.rows.length;
  const colCount = model.rows[0]?.slots.length ?? 0;
  const [active, setActive] = useState<Cell>(() => initialCell(model));
  const current = {
    row: Math.min(active.row, rowCount - 1),
    col: Math.min(active.col, colCount - 1),
  };
  const cells = useRef(new Map<string, HTMLDivElement>());
  const scroller = useRef<HTMLDivElement>(null);
  // Wohin das Raster zu Beginn scrollt: die erste freie Viertelstunde, liegt „jetzt“ davor, jetzt
  const nowMinutes = model.rows.find((rowModel) => rowModel.now !== null)?.now;
  const nowCol =
    nowMinutes === undefined || nowMinutes === null
      ? Infinity
      : Math.floor((nowMinutes - model.from) / SLOT_MINUTES);
  const firstCell = useRef(cellKey({ row: current.row, col: Math.min(current.col, nowCol) }));
  const ticks = tickBackground(model);
  // Wer eine Viertelstunde im Mindestvorlauf wählt, erfährt, ab wann es geht (statt dass nichts
  // passiert); `n` macht denselben Satz beim zweiten Mal wieder vorlesbar
  const [soonHint, setSoonHint] = useState<{ text: string; n: number } | null>(null);

  // Scrollt das Raster in sich (Handy), steht zu Beginn „jetzt“ mit einer halben Stunde davor
  // vorn, nicht 07:00
  useLayoutEffect(() => {
    const box = scroller.current;
    const cell = cells.current.get(firstCell.current);
    if (!box || !cell || box.scrollWidth <= box.clientWidth) return;
    const header = box.querySelector<HTMLElement>('[role="rowheader"]');
    box.scrollLeft = Math.max(
      0,
      cell.offsetLeft - (header?.offsetWidth ?? 0) - 2 * cell.offsetWidth,
    );
  }, []);

  function focusCell(next: Cell) {
    setActive(next);
    cells.current.get(cellKey(next))?.focus();
  }

  function choose(row: number, col: number) {
    const rowModel = model.rows[row];
    const slot = rowModel?.slots[col];
    if (slot?.state === 'tooSoon') {
      explainSoon(slot);
      return;
    }
    const selection = rowModel ? selectionAt(rowModel, col) : null;
    if (selection) {
      setSoonHint(null);
      onSelectSlot(selection);
    }
  }

  function explainSoon(slot: TimelineSlot) {
    // Ohne frühesten Beginn an diesem Tag (Schluss oder belegt) nicht „Wähle eine Zeit ab 22:30“
    // bei Schluss um 22:00 (wie die Liste)
    const text = slot.bookableFrom
      ? `${formatTime(slot.start)} ist frei, aber ${soonText(slot.bookableFrom, slot.start)}. Wähle eine Zeit ab ${formatTime(slot.bookableFrom)}.`
      : `${formatTime(slot.start)} ist frei, aber mit dem Vorlauf ist an diesem Tag nichts mehr buchbar.`;
    setSoonHint((current) => ({ text, n: (current?.n ?? 0) + 1 }));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, row: number, col: number) {
    const lastRow = rowCount - 1;
    const lastCol = colCount - 1;
    let next: Cell;
    switch (event.key) {
      case 'ArrowRight':
        next = { row, col: Math.min(col + 1, lastCol) };
        break;
      case 'ArrowLeft':
        next = { row, col: Math.max(col - 1, 0) };
        break;
      case 'ArrowDown':
        next = { row: Math.min(row + 1, lastRow), col };
        break;
      case 'ArrowUp':
        next = { row: Math.max(row - 1, 0), col };
        break;
      case 'Home':
        next = event.ctrlKey ? { row: 0, col: 0 } : { row, col: 0 };
        break;
      case 'End':
        next = event.ctrlKey ? { row: lastRow, col: lastCol } : { row, col: lastCol };
        break;
      case 'Enter':
        event.preventDefault();
        // Gehaltene Taste: die Wiederholung landete sonst auf „Schließen“ im eben geöffneten Dialog
        if (!event.repeat) choose(row, col);
        return;
      case ' ':
        // Nur das Scrollen der Seite verhindern; gewählt wird beim Loslassen (onKeyUp)
        event.preventDefault();
        return;
      default:
        return;
    }
    event.preventDefault();
    focusCell(next);
  }

  // Leertaste erst beim Loslassen: Öffnete der Dialog schon beim Drücken, löste das Loslassen in
  // manchen Browsern einen Klick auf die Schaltfläche aus, die dann den Fokus hat („Schließen“)
  function onKeyUp(event: KeyboardEvent<HTMLDivElement>, row: number, col: number) {
    if (event.key !== ' ') return;
    event.preventDefault();
    choose(row, col);
  }

  return (
    <div>
      <p id={descriptionId} className="sr-only">
        Mit den Pfeiltasten wechselst du Zeit und Zeile. Mit der Eingabetaste oder der Leertaste
        wählst du eine freie Viertelstunde und öffnest die Buchung.
      </p>
      <div
        ref={scroller}
        className="overflow-x-auto overscroll-x-contain [--head:6.5rem] [--slot:1.5rem] md:[--head:9rem] md:pointer-fine:[--slot:0.5rem] lg:[--head:11rem]"
        // Der Fokus landet nie unter den stehenden Zeilenköpfen (WCAG 2.4.11)
        style={{ scrollPaddingInlineStart: 'var(--head)' }}
      >
        <div
          role="grid"
          aria-label={label}
          aria-describedby={descriptionId}
          className="relative grid"
          style={{
            gridTemplateColumns: `var(--head) repeat(${colCount}, minmax(var(--slot), 1fr))`,
          }}
        >
          {/* Kopfzeile: „Raum“ bzw. „Tag“ über den Zeilenköpfen, dann je Stunde ein Spaltenkopf
              über ihre Viertelstunden. Die Zahl steht rechts neben dem Stundenstrich und klebt beim
              seitlichen Scrollen am Rand neben den Zeilenköpfen, bis ihre Stunde ganz verschwunden
              ist: sonst schöbe sie sich halb unter die Zeilenköpfe („4“ statt „14“) */}
          <div role="row" className="col-span-full grid grid-cols-subgrid border-b border-ink">
            <div
              role="columnheader"
              className="sticky left-0 z-20 bg-surface pt-3 pb-1.5 text-meta font-semibold text-ink-2"
              style={{ gridColumn: 1, gridRow: 1 }}
            >
              {rowKind === 'room' ? 'Raum' : 'Tag'}
            </div>
            {hourColumns(model).map(({ hour, first, span }) => (
              <div
                key={hour}
                role="columnheader"
                aria-colspan={span}
                className="flex min-w-0 items-end pb-1.5"
                style={{ gridColumn: `${first + 2} / span ${span}`, gridRow: 1 }}
              >
                <span className="tnum sticky left-(--head) pl-1 text-xs whitespace-nowrap text-ink-2">
                  <span aria-hidden="true">{String(hour).padStart(2, '0')}</span>
                  <span className="sr-only">{hour} Uhr</span>
                </span>
              </div>
            ))}
          </div>

          {model.rows.map((rowModel, row) => (
            <div
              key={rowModel.row.id}
              role="row"
              className="col-span-full grid grid-cols-subgrid border-b border-line"
            >
              <div
                role="rowheader"
                aria-label={rowHeaderLabel(rowModel, rowKind)}
                className="sticky left-0 z-20 flex min-h-11 min-w-0 flex-col justify-center gap-0.5 bg-surface py-1.5 pr-3 shadow-[1px_0_0_var(--line)]"
                style={{ gridColumn: 1, gridRow: 1 }}
              >
                <RowHeading rowModel={rowModel} rowKind={rowKind} />
              </div>
              <RowTrack rowModel={rowModel} model={model} ticks={ticks} />
              {rowModel.slots.map((slot) => {
                const cell = { row, col: slot.index };
                const free = slot.state === 'free';
                const soon = slot.state === 'tooSoon';
                const isActive = current.row === row && current.col === slot.index;
                return (
                  <div
                    key={slot.index}
                    ref={(element) => {
                      if (element) cells.current.set(cellKey(cell), element);
                      else cells.current.delete(cellKey(cell));
                    }}
                    role="gridcell"
                    tabIndex={isActive ? 0 : -1}
                    aria-label={slotLabel(slot)}
                    aria-disabled={free ? undefined : true}
                    data-state={slot.state}
                    // Die Spur nimmt keine Zeiger an; den Namen eines schmalen Blocks zeigt
                    // deshalb die Zelle darüber
                    title={
                      free
                        ? `Ab ${formatTime(slot.start)} buchen`
                        : soon
                          ? `Frei, ${tooSoonText(slot.bookableFrom, slot.start)}`
                          : slot.block && blockLabel(slot.block)
                    }
                    onFocus={() => {
                      if (!isActive) setActive(cell);
                    }}
                    onClick={() => choose(row, slot.index)}
                    onKeyDown={(event) => onKeyDown(event, row, slot.index)}
                    onKeyUp={(event) => onKeyUp(event, row, slot.index)}
                    className={cn(
                      // Die Zelle liegt über der Spur; mit Fokus auch über den Nachbarn, damit
                      // der Fokusrahmen ganz zu sehen ist
                      'relative z-10 min-h-11 focus-visible:z-30',
                      'before:absolute before:inset-x-0 before:inset-y-1.5 before:rounded-block before:border before:border-dashed before:border-transparent',
                      // Im Kontrastmodus färbt der Browser auch durchsichtige Rahmen ein: jede
                      // Viertelstunde trug dann eine gestrichelte Linie quer über Blöcke und
                      // Beschriftung (Bug INT-71). Den Fokus zeigt dort der Fokusrahmen der Zelle.
                      'forced-colors:before:hidden',
                      // Frei: unter dem Mauszeiger und mit Fokus wie „Deine Auswahl“ auf den
                      // Zeichenflächen, gestrichelt in MCI-Blau
                      free
                        ? 'cursor-pointer hover:before:border-accent hover:before:bg-accent-soft focus-visible:before:border-accent focus-visible:before:bg-accent-soft'
                        : 'cursor-default',
                    )}
                    style={{ gridColumn: slot.index + 2, gridRow: 1 }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {/* Antwort auf die Wahl einer Viertelstunde im Mindestvorlauf, sichtbar und vorgelesen. Die
          Region steht immer im Dokument, nur der Text wechselt */}
      <p role="status" className={cn('tnum text-meta text-ink', soonHint && 'pt-2')}>
        {soonHint ? soonHint.text + (soonHint.n % 2 === 0 ? ' ' : '') : ''}
      </p>
    </div>
  );
}
