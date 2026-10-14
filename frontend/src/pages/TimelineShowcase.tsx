import { useMemo, useState } from 'react';
import type { BookingStatus } from '@/api/timeline';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import {
  addDays,
  startOfDay,
  startOfWeek,
  type SlotSelection,
  type TimelineRowInput,
} from '@/timeline/slots';
import { longDay } from '@/timeline/labels';
import { Timeline } from '@/timeline/Timeline';

type Booking = [from: number, to: number, status: BookingStatus, mine?: boolean];

function at(day: Date, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
}

function row(
  id: string,
  name: string,
  day: Date,
  bookings: Booking[],
  hours: [number, number] | null = [420, 1320],
): TimelineRowInput {
  return {
    id,
    name,
    day,
    opening: hours && { open: at(day, hours[0]), close: at(day, hours[1]) },
    bookings: bookings.map(([from, to, status, mine = false]) => ({
      start: at(day, from),
      end: at(day, to),
      status,
      mine,
    })),
  };
}

/**
 * Timeline im Schaufenster /ui: das Gebäude MCI I wie auf der Zeichenfläche „Räume“ (heute,
 * 10:42) und eine Woche von I-0.12. Wählen öffnet den Buchungsdialog.
 */
export function TimelineShowcase() {
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const { now, building, week, weekLabel } = useMemo(() => {
    const today = startOfDay(new Date());
    const monday = startOfWeek(today);
    return {
      now: at(today, 10 * 60 + 42),
      building: [
        row('1', 'I-0.12 Besprechung', today, [
          [480, 570, 'COMPLETED'],
          [660, 720, 'RESERVED'],
          [840, 960, 'RESERVED'],
        ]),
        row('2', 'I-0.15 Projektraum', today, [
          [540, 690, 'CHECKED_IN'],
          [780, 840, 'RESERVED', true],
        ]),
        row('3', 'I-1.04 Meeting', today, [
          [640, 700, 'RESERVED'],
          [900, 1020, 'RESERVED'],
        ]),
        row('4', 'I-1.10 Fokus', today, [[900, 960, 'RESERVED']], [480, 1080]),
        row('5', 'I-2.01 Konferenz', today, [
          [480, 720, 'CHECKED_IN'],
          [780, 1020, 'RESERVED'],
        ]),
      ],
      week: Array.from({ length: 7 }, (_, offset) => {
        const day = addDays(monday, offset);
        const weekday = offset + 1;
        if (weekday === 7) return row(String(offset), longDay(day), day, [], null);
        if (weekday === 6)
          return row(String(offset), longDay(day), day, [[600, 720, 'RESERVED']], [480, 1080]);
        return row(String(offset), longDay(day), day, [
          [480 + offset * 30, 570 + offset * 30, 'RESERVED'],
          [780, 840, 'RESERVED', offset === 2],
          [900, 1020, 'CHECKED_IN'],
        ]);
      }),
      weekLabel: `Wochenplan I-0.12 Besprechung, ab ${longDay(monday)}`,
    };
  }, []);

  function select(rows: TimelineRowInput[], selection: SlotSelection, roomName?: string) {
    const selected = rows.find((candidate) => candidate.id === selection.rowId);
    setDraft({
      roomId: 1,
      roomName: roomName ?? selected?.name ?? '',
      buildingName: 'MCI I',
      start: selection.start,
      end: selection.end,
      freeFrom: selection.freeFrom,
      freeUntil: selection.freeUntil,
    });
  }

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <p className="text-meta text-ink-2">Gebäudeansicht: eine Zeile je Raum, heute um 10:42</p>
        <Timeline
          label="Zeitplan MCI I, heute"
          rows={building}
          now={now}
          rowKind="room"
          onSelectSlot={(selection) => select(building, selection)}
          closedText="Heute ist MCI I geschlossen."
        />
      </div>
      <div className="space-y-3">
        <p className="text-meta text-ink-2">Raumansicht: eine Woche, eine Zeile je Tag</p>
        <Timeline
          label={weekLabel}
          rows={week}
          now={now}
          rowKind="day"
          onSelectSlot={(selection) => select(week, selection, 'I-0.12 Besprechung')}
          closedText="In dieser Woche ist der Raum geschlossen."
        />
      </div>
      <BookingSheet draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}
