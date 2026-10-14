import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { blockClasses, blockTextClasses, timeVisible, wordVisible } from '@/timeline/kindStyles';
import {
  blockLabel,
  dayParts,
  formatTime,
  kindWord,
  slotLabel,
  splitRoomName,
  timeRange,
} from '@/timeline/labels';
import {
  fractionOf,
  selectionAt,
  SLOT_MINUTES,
  type SlotSelection,
  type TimelineModel,
  type TimelineRowModel,
} from '@/timeline/slots';
import { KindGlyph } from '@/timeline/TimelineParts';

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

function RowHeading({ rowModel, rowKind }: { rowModel: TimelineRowModel; rowKind: RowKind }) {
  const closed = rowModel.open === null;
  if (rowKind === 'room') {
    const { code, label } = splitRoomName(rowModel.row.name);
    return (
      <>
        {code ? (
          <>
            <span className="schild text-lg">{code}</span>
            {label && <span className="text-meta wrap-break-word text-ink-2">{label}</span>}
          </>
        ) : (
          <span className="text-label font-semibold wrap-break-word">{label}</span>
        )}
        {closed && <span className="text-meta text-ink-2">Geschlossen</span>}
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
      {closed && <span className="text-meta text-ink-2">Geschlossen</span>}
    </>
  );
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
      {rowModel.blocks.map((block) => (
        <span
          key={`${block.kind}-${block.from}`}
          data-kind={block.kind}
          title={blockLabel(block)}
          className={cn(
            '@container absolute inset-y-[11px] flex items-center overflow-hidden rounded-block',
            blockClasses[block.kind],
          )}
          style={{
            left: percent(fractionOf(block.from, model)),
            width: percent((block.to - block.from) / span),
          }}
        >
          <span
            className={cn(
              'flex min-w-0 items-center gap-1 rounded-block px-1 text-meta leading-none font-semibold whitespace-nowrap',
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
 * Ende des Rasters, Eingabe oder Leertaste wählt eine freie Viertelstunde.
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
    const selection = rowModel ? selectionAt(rowModel, col) : null;
    if (selection) onSelectSlot(selection);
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
      case ' ':
        event.preventDefault();
        choose(row, col);
        return;
      default:
        return;
    }
    event.preventDefault();
    focusCell(next);
  }

  return (
    <div>
      <p id={descriptionId} className="sr-only">
        Mit den Pfeiltasten wechselst du Zeit und Zeile, mit Eingabe buchst du eine freie
        Viertelstunde.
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
          {/* Stundenleiste: nur zum Sehen, die Zeiten stehen im Namen jeder Zelle */}
          <div
            aria-hidden="true"
            className="col-span-full grid grid-cols-subgrid border-b border-ink"
          >
            <div className="sticky left-0 z-20 bg-surface pt-3 pb-1.5 text-meta font-semibold text-ink-2">
              {rowKind === 'room' ? 'Raum' : 'Tag'}
            </div>
            <div className="relative" style={{ gridColumn: '2 / -1' }}>
              {model.hours.map((hour) => {
                const at = fractionOf(hour * 60, model);
                return (
                  <span
                    key={hour}
                    className={cn(
                      'tnum absolute bottom-1.5 text-xs text-ink-2',
                      at > 0 && at < 1 && '-translate-x-1/2',
                      at >= 1 && '-translate-x-full',
                    )}
                    style={{ left: percent(at) }}
                  >
                    {String(hour).padStart(2, '0')}
                  </span>
                );
              })}
            </div>
          </div>

          {model.rows.map((rowModel, row) => (
            <div
              key={rowModel.row.id}
              role="row"
              className="col-span-full grid grid-cols-subgrid border-b border-line"
            >
              <div
                role="rowheader"
                aria-label={[
                  rowModel.row.name,
                  rowKind === 'day' && rowModel.isToday ? 'heute' : null,
                  rowModel.open === null ? 'geschlossen' : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
                className="sticky left-0 z-20 flex min-h-11 min-w-0 flex-col justify-center gap-0.5 bg-surface py-1.5 pr-3 shadow-[1px_0_0_var(--line)]"
                style={{ gridColumn: 1, gridRow: 1 }}
              >
                <RowHeading rowModel={rowModel} rowKind={rowKind} />
              </div>
              <RowTrack rowModel={rowModel} model={model} ticks={ticks} />
              {rowModel.slots.map((slot) => {
                const cell = { row, col: slot.index };
                const free = slot.state === 'free';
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
                    title={free ? `Ab ${formatTime(slot.start)} buchen` : undefined}
                    onFocus={() => {
                      if (!isActive) setActive(cell);
                    }}
                    onClick={() => choose(row, slot.index)}
                    onKeyDown={(event) => onKeyDown(event, row, slot.index)}
                    className={cn(
                      // Die Zelle liegt über der Spur; mit Fokus auch über den Nachbarn, damit
                      // der Fokusrahmen ganz zu sehen ist
                      'relative z-10 min-h-11 focus-visible:z-30',
                      'before:absolute before:inset-x-0 before:inset-y-1.5 before:rounded-block before:border before:border-dashed before:border-transparent',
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
    </div>
  );
}
