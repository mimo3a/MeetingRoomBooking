import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BookingStatus } from '@/api/timeline';
import { addDays, atMinutes, viennaTime } from '@/lib/zone';
import { longDay } from '@/timeline/labels';
import type { TimelineRowInput } from '@/timeline/slots';
import { Timeline } from '@/timeline/Timeline';

// Mittwoch, 14. Oktober 2026, 10:42 in Wien (gerechnet wird in Wiener Zeit, egal wo die Tests laufen)
const DAY = viennaTime(2026, 10, 14);
const NOW = viennaTime(2026, 10, 14, 10, 42);

function at(hours: number, minutes = 0, day = DAY): Date {
  return atMinutes(day, hours * 60 + minutes);
}

function booking(from: number, to: number, status: BookingStatus, mine = false, day = DAY) {
  return { start: at(from, 0, day), end: at(to, 0, day), status, mine };
}

function room(id: string, name: string, bookings: TimelineRowInput['bookings']): TimelineRowInput {
  return { id, name, day: DAY, opening: { open: at(7), close: at(22) }, bookings };
}

const rooms: TimelineRowInput[] = [
  room('11', 'I-1.04 Meeting', [
    booking(8, 9, 'COMPLETED'),
    booking(13, 14, 'RESERVED', true),
    booking(15, 17, 'RESERVED'),
  ]),
  room('12', 'I-2.01 Konferenz', [booking(10, 12, 'CHECKED_IN')]),
];

function renderTimeline(rows = rooms, onSelectSlot = vi.fn(), rowKind: 'room' | 'day' = 'room') {
  render(
    <Timeline
      label="Zeitplan MCI I, Mittwoch, 14. Oktober"
      rows={rows}
      now={NOW}
      rowKind={rowKind}
      onSelectSlot={onSelectSlot}
      closedText="Am Sonntag, 18. Oktober, ist MCI I geschlossen."
    />,
  );
  return onSelectSlot;
}

/** Tab über die Umschalter „Zeitplan“ und „Liste“ ins Raster. */
async function tabIntoGrid(user: ReturnType<typeof userEvent.setup>) {
  await user.tab();
  await user.tab();
  await user.tab();
  expect(document.activeElement).toHaveAttribute('role', 'gridcell');
}

function rowOf(name: string) {
  return screen.getByRole('rowheader', { name }).closest<HTMLElement>('[role="row"]')!;
}

/** Abschnitt der Liste unter der Überschrift eines Raums oder Tages. */
function sectionOf(name: string) {
  return screen.getByRole('heading', { level: 3, name }).parentElement!.parentElement!;
}

describe('Timeline als Raster', () => {
  it('zeigt eine Zeile je Raum und Viertelstunden in der Öffnungszeit', () => {
    renderTimeline();

    const grid = screen.getByRole('grid', { name: 'Zeitplan MCI I, Mittwoch, 14. Oktober' });
    // Kopfzeile und zwei Räume
    expect(within(grid).getAllByRole('row')).toHaveLength(3);
    expect(
      within(grid)
        .getAllByRole('rowheader')
        .map((header) => header.getAttribute('aria-label')),
    ).toEqual(['I-1.04 Meeting', 'I-2.01 Konferenz']);
    expect(within(rowOf('I-1.04 Meeting')).getAllByRole('gridcell')).toHaveLength(60);
    expect(grid).toHaveAccessibleDescription(/Pfeiltasten/);
  });

  it('hat Spaltenköpfe: „Raum“ über den Zeilenköpfen und je Stunde einen über vier Viertelstunden', () => {
    renderTimeline();

    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(16);
    expect(headers[0]).toHaveAccessibleName('Raum');
    // Vorgelesen „7 Uhr“, sichtbar „07“ wie auf der Tagesleiste
    headers
      .slice(1)
      .forEach((header, offset) => expect(header).toHaveAccessibleName(`${7 + offset} Uhr`));
    expect(headers[1]).toHaveTextContent(/^07/);
    expect(headers[1]).toHaveAttribute('aria-colspan', '4');
    // Zusammen decken die Stunden genau die 60 Viertelstunden einer Zeile ab
    expect(
      headers
        .slice(1)
        .reduce((sum, header) => sum + Number(header.getAttribute('aria-colspan')), 0),
    ).toBe(60);
  });

  it('nennt in jeder Viertelstunde Zeit und Zustand, belegte mit der ganzen Buchung', () => {
    renderTimeline();
    const conference = within(rowOf('I-2.01 Konferenz'));

    const busy = conference.getByRole('gridcell', {
      name: '11:00 bis 11:15, belegt von 10:00 bis 12:00',
    });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    // Unter dem Mauszeiger: die ganze Buchung, auch wenn der Block für Wort und Zeit zu schmal ist
    expect(busy).toHaveAttribute('title', 'Belegt 10:00 bis 12:00');
    const free = conference.getByRole('gridcell', { name: '12:00 bis 12:15, frei' });
    expect(free).not.toHaveAttribute('aria-disabled');
    expect(free).toHaveAttribute('title', 'Ab 12:00 buchen');
    expect(conference.getByRole('gridcell', { name: '09:00 bis 09:15, vorbei' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    const meeting = within(rowOf('I-1.04 Meeting'));
    expect(
      meeting.getByRole('gridcell', { name: '13:15 bis 13:30, meine Buchung von 13:00 bis 14:00' }),
    ).toBeInTheDocument();
    expect(
      meeting.getByRole('gridcell', { name: '15:00 bis 15:15, reserviert von 15:00 bis 17:00' }),
    ).toBeInTheDocument();
    expect(
      meeting.getByRole('gridcell', {
        name: '08:30 bis 08:45, vorbei, gebucht von 08:00 bis 09:00',
      }),
    ).toBeInTheDocument();
  });

  it('zeigt Blöcke mit Farbe, Muster, Zeichen und Wort', () => {
    renderTimeline();
    const meeting = rowOf('I-1.04 Meeting');

    const reserved = meeting.querySelector('[data-kind="reserved"]')!;
    expect(reserved).toHaveClass('hatch');
    expect(reserved).toHaveTextContent('Reserviert');
    expect(reserved).toHaveTextContent('15:00 bis 17:00');
    expect(reserved.querySelector('[data-glyph="half"]')).toBeInTheDocument();
    const mine = meeting.querySelector('[data-kind="mine"]')!;
    expect(mine).toHaveClass('bg-accent');
    expect(mine).toHaveTextContent('Meine Buchung');
    expect(meeting.querySelector('[data-kind="past"]')).toHaveClass('bg-past');
    const occupied = rowOf('I-2.01 Konferenz').querySelector('[data-kind="occupied"]')!;
    expect(occupied).toHaveClass('bg-occupied-solid');
    expect(occupied).toHaveTextContent('Belegt');
    expect(occupied.querySelector('[data-glyph="full"]')).toBeInTheDocument();
  });

  it('lässt die Beschriftung eines Blocks beim Scrollen neben den Zeilenköpfen kleben', () => {
    renderTimeline();
    const block = rowOf('I-1.04 Meeting').querySelector('[data-kind="reserved"]')!;

    // `overflow-hidden` machte den Block zum Scrollbereich, `sticky` klebte dann am Block selbst
    // und Wort und Zeit rutschten am Handy unter die Zeilenköpfe (Rauchtest, ohne Layout; im
    // Browser prüft es e2e/timeline-phone.spec.ts)
    expect(block).toHaveClass('overflow-clip');
    expect(block).not.toHaveClass('overflow-hidden');
    expect(block.firstElementChild).toHaveClass('sticky', 'left-(--head)');
  });

  it('zeichnet im Kontrastmodus keine Strichellinien über die Viertelstunden', () => {
    renderTimeline();

    // Der durchsichtige gestrichelte Rahmen jeder Zelle wurde im Kontrastmodus sichtbar und lag
    // über Blöcken und Beschriftung (Rauchtest; im Browser prüft es e2e/forced-colors.spec.ts)
    for (const cell of within(rowOf('I-1.04 Meeting')).getAllByRole('gridcell')) {
      expect(cell).toHaveClass('forced-colors:before:hidden');
    }
  });

  it('zeichnet die Jetzt-Linie und erklärt alles in einer Legende', () => {
    renderTimeline();

    expect(rowOf('I-1.04 Meeting').querySelector('[data-now]')).toHaveStyle({ left: '24.667%' });
    const legend = screen.getByRole('list', { name: 'Legende' });
    for (const word of ['Frei', 'Reserviert', 'Belegt', 'Meine Buchung', 'Vorbei', 'Jetzt']) {
      expect(within(legend).getByText(word)).toBeInTheDocument();
    }
    // Die Legende zeigt die Zeichen der Blöcke: Schmale Blöcke tragen nur das Zeichen
    expect(legend.querySelector('[data-kind="occupied"] [data-glyph="full"]')).toBeInTheDocument();
    expect(legend.querySelector('[data-kind="reserved"] [data-glyph="half"]')).toBeInTheDocument();
    expect(legend.querySelector('[data-kind="mine"] svg')).toBeInTheDocument();
  });

  it('nennt in der Legende nur, was im Raster vorkommt', () => {
    renderTimeline([room('12', 'I-2.01 Konferenz', [booking(10, 12, 'CHECKED_IN')])]);

    const legend = screen.getByRole('list', { name: 'Legende' });
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Frei', 'Belegt', 'Jetzt']);
  });

  it('hat genau einen Tab-Stopp, auf der ersten freien Viertelstunde', async () => {
    const user = userEvent.setup();
    renderTimeline();

    const stops = screen.getAllByRole('gridcell').filter((cell) => cell.tabIndex === 0);
    expect(stops).toHaveLength(1);
    await tabIntoGrid(user);
    expect(screen.getAllByRole('gridcell', { name: '10:45 bis 11:00, frei' })[0]).toHaveFocus();
  });

  it('wandert mit Pfeiltasten, Pos1 und Ende durch Zeit und Zeilen', async () => {
    const user = userEvent.setup();
    renderTimeline();
    const meeting = within(rowOf('I-1.04 Meeting'));
    const conference = within(rowOf('I-2.01 Konferenz'));

    await tabIntoGrid(user);
    await user.keyboard('{ArrowRight}');
    expect(meeting.getByRole('gridcell', { name: '11:00 bis 11:15, frei' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(
      conference.getByRole('gridcell', { name: '11:00 bis 11:15, belegt von 10:00 bis 12:00' }),
    ).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(conference.getByRole('gridcell', { name: /^11:00 bis 11:15/ })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(conference.getByRole('gridcell', { name: /^07:00 bis 07:15/ })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(conference.getByRole('gridcell', { name: /^07:00 bis 07:15/ })).toHaveFocus();
    await user.keyboard('{End}');
    expect(conference.getByRole('gridcell', { name: '21:45 bis 22:00, frei' })).toHaveFocus();
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(meeting.getByRole('gridcell', { name: /^07:00 bis 07:15/ })).toHaveFocus();

    // Der Tab-Stopp wandert mit: wer das Raster verlässt und zurückkommt, landet wieder hier
    const stops = screen.getAllByRole('gridcell').filter((cell) => cell.tabIndex === 0);
    expect(stops).toEqual([meeting.getByRole('gridcell', { name: /^07:00 bis 07:15/ })]);
  });

  it('startet mit Eingabe auf einer freien Viertelstunde die Buchung mit vorausgefüllter Zeit', async () => {
    const user = userEvent.setup();
    const onSelectSlot = renderTimeline();

    await tabIntoGrid(user);
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{Enter}');

    // 12:00 gewählt: eine Stunde vorausgefüllt, frei bis zur eigenen Buchung um 13:00
    expect(onSelectSlot).toHaveBeenCalledWith({
      rowId: '11',
      start: at(12, 0),
      end: at(13, 0),
      freeFrom: at(10, 45),
      freeUntil: at(13, 0),
    });
    await user.keyboard('{ArrowRight} ');
    expect(onSelectSlot).toHaveBeenLastCalledWith(
      expect.objectContaining({ start: at(12, 15), end: at(13, 0) }),
    );
  });

  it('wählt mit der Leertaste erst beim Loslassen', async () => {
    // Sonst landete das Loslassen als Klick auf „Schließen“ im eben geöffneten Dialog
    const user = userEvent.setup();
    const onSelectSlot = renderTimeline();

    await tabIntoGrid(user);
    await user.keyboard('[Space>]');
    expect(onSelectSlot).not.toHaveBeenCalled();
    await user.keyboard('[/Space]');
    expect(onSelectSlot).toHaveBeenCalledWith(expect.objectContaining({ start: at(10, 45) }));
  });

  it('bucht nichts, wenn die Viertelstunde belegt, vorbei oder geschlossen ist', async () => {
    const user = userEvent.setup();
    const onSelectSlot = renderTimeline();

    await tabIntoGrid(user);
    await user.keyboard('{ArrowDown}{Enter}{Home}{Enter}');
    await user.click(
      within(rowOf('I-1.04 Meeting')).getByRole('gridcell', {
        name: '13:15 bis 13:30, meine Buchung von 13:00 bis 14:00',
      }),
    );
    expect(onSelectSlot).not.toHaveBeenCalled();
  });

  it('öffnet die Buchung auch per Klick in eine freie Lücke', async () => {
    const user = userEvent.setup();
    const onSelectSlot = renderTimeline();

    await user.click(
      within(rowOf('I-2.01 Konferenz')).getByRole('gridcell', { name: '16:30 bis 16:45, frei' }),
    );
    expect(onSelectSlot).toHaveBeenCalledWith({
      rowId: '12',
      start: at(16, 30),
      end: at(17, 30),
      freeFrom: at(12, 0),
      freeUntil: at(22, 0),
    });
  });
});

describe('Timeline als Liste', () => {
  it('schaltet auf eine gleichwertige Liste mit Zeiten und Buchen-Schaltflächen um', async () => {
    const user = userEvent.setup();
    const onSelectSlot = renderTimeline();

    const toggles = within(screen.getByRole('group', { name: 'Darstellung' }));
    expect(toggles.getByRole('button', { name: 'Zeitplan' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(toggles.getByRole('button', { name: 'Liste' }));

    expect(toggles.getByRole('button', { name: 'Liste' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    // Eine Überschrift je Raum, keine Landmarke je Raum
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    const meeting = within(screen.getByRole('list', { name: 'I-1.04 Meeting' }));
    expect(
      meeting.getAllByRole('listitem').map((item) => item.textContent?.replace(/\s+/g, ' ')),
    ).toEqual([
      '08:00 bis 09:00Vorbei',
      '10:45 bis 13:00FreiBuchen',
      '13:00 bis 14:00Meine Buchung',
      '14:00 bis 15:00FreiBuchen',
      '15:00 bis 17:00Reserviert',
      '17:00 bis 22:00FreiBuchen',
    ]);

    await user.click(meeting.getByRole('button', { name: 'Buchen ab 14:00, I-1.04 Meeting' }));
    expect(onSelectSlot).toHaveBeenCalledWith({
      rowId: '11',
      start: at(14, 0),
      end: at(15, 0),
      freeFrom: at(14, 0),
      freeUntil: at(15, 0),
    });
    const conference = within(screen.getByRole('list', { name: 'I-2.01 Konferenz' }));
    expect(conference.getByText('Belegt')).toBeInTheDocument();
  });

  it('sagt in der Liste, wenn heute keine Zeit mehr frei ist', async () => {
    const user = userEvent.setup();
    renderTimeline([room('11', 'I-1.04 Meeting', [booking(10, 22, 'CHECKED_IN')])]);

    await user.click(screen.getByRole('button', { name: 'Liste' }));
    expect(
      within(screen.getByRole('list', { name: 'I-1.04 Meeting' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['10:00 bis 22:00Belegt']);
    expect(sectionOf('I-1.04 Meeting')).toHaveTextContent('Keine freie Zeit mehr an diesem Tag.');
    expect(screen.queryByRole('button', { name: /^Buchen/ })).not.toBeInTheDocument();
  });

  it('zeigt in der Wochenansicht Tage als Zeilen, geschlossene Tage als geschlossen', async () => {
    const user = userEvent.setup();
    const monday = viennaTime(2026, 10, 12);
    const week: TimelineRowInput[] = Array.from({ length: 7 }, (_, offset) => {
      const day = addDays(monday, offset);
      return {
        id: String(offset),
        name: longDay(day),
        day,
        opening: offset === 6 ? null : { open: at(7, 0, day), close: at(22, 0, day) },
        bookings: [],
      };
    });
    renderTimeline(week, vi.fn(), 'day');

    const headers = screen
      .getAllByRole('rowheader')
      .map((header) => header.getAttribute('aria-label'));
    // Vergangene Tage sagen es in Worten; auf der Spur sähen sie sonst frei aus
    expect(headers[0]).toBe('Montag, 12. Oktober, vorbei');
    expect(within(rowOf('Montag, 12. Oktober, vorbei')).getByText('Vorbei')).toBeInTheDocument();
    expect(headers[2]).toBe('Mittwoch, 14. Oktober, heute');
    expect(headers[6]).toBe('Sonntag, 18. Oktober, geschlossen');
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Tag');
    // Nur heute steht die Jetzt-Linie
    expect(document.querySelectorAll('[data-now]')).toHaveLength(1);
    expect(
      screen.getAllByRole('gridcell').filter((cell) => cell.tabIndex === 0)[0],
    ).toHaveAccessibleName('10:45 bis 11:00, frei');

    await user.click(screen.getByRole('button', { name: 'Liste' }));
    expect(sectionOf('Sonntag, 18. Oktober')).toHaveTextContent('Geschlossen');
    expect(sectionOf('Montag, 12. Oktober')).toHaveTextContent('Dieser Tag ist vorbei.');
    expect(sectionOf('Donnerstag, 15. Oktober')).toHaveTextContent('07:00 bis 22:00FreiBuchen');
  });

  it('sagt es, wenn nirgends geöffnet ist', () => {
    renderTimeline([{ ...rooms[0]!, opening: null }]);

    expect(screen.getByText('Am Sonntag, 18. Oktober, ist MCI I geschlossen.')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });
});

// Netzwerk-Regel (INT-29): freie Zeit vor dem frühesten Beginn bietet der Zeitplan nicht zum
// Buchen an, sondern kennzeichnet sie mit Muster, Zeichen und Wort und sagt, ab wann es geht
describe('Timeline mit Mindestvorlauf', () => {
  // 10:42 nicht im MCI-Netz: buchbar ab 11:45
  function renderWithLead(onSelectSlot = vi.fn()) {
    render(
      <Timeline
        label="Zeitplan MCI I, Mittwoch, 14. Oktober"
        rows={rooms}
        now={NOW}
        rowKind="room"
        onSelectSlot={onSelectSlot}
        closedText="Geschlossen."
        bookableFrom={() => at(11, 45)}
        leadNote="Nicht im MCI-Netz: buchbar ab 11:45, 60 Minuten Vorlauf."
      />,
    );
    return onSelectSlot;
  }

  it('kennzeichnet die Zeit bis zum frühesten Beginn und nennt Beginn und Grund', () => {
    renderWithLead();

    expect(
      screen.getByText('Nicht im MCI-Netz: buchbar ab 11:45, 60 Minuten Vorlauf.'),
    ).toBeInTheDocument();
    const meeting = within(rowOf('I-1.04 Meeting'));
    const soon = meeting.getByRole('gridcell', {
      name: '10:45 bis 11:00, frei, erst ab 11:45 buchbar',
    });
    expect(soon).toHaveAttribute('aria-disabled', 'true');
    expect(soon).toHaveAttribute('data-state', 'tooSoon');
    expect(soon).toHaveAttribute('title', 'Frei, erst ab 11:45 buchbar');
    expect(meeting.getByRole('gridcell', { name: '11:45 bis 12:00, frei' })).not.toHaveAttribute(
      'aria-disabled',
    );
    // Auf der Spur: Punkte mit Uhr und, wo Platz ist, „erst ab 11:45“ (nicht nur Farbe)
    const marks = rowOf('I-1.04 Meeting').querySelectorAll('[data-soon]');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveClass('lead-dots');
    expect(marks[0]).toHaveTextContent('erst ab 11:45');
    expect(marks[0]!.querySelector('svg')).not.toBeNull();
    // Legende
    expect(
      within(screen.getByRole('list', { name: 'Legende' })).getByText('Noch nicht buchbar'),
    ).toBeInTheDocument();
    // Belegte Zeit im Vorlauf bleibt belegt (I-2.01 ist bis 12:00 eingecheckt): keine Punkte
    expect(rowOf('I-2.01 Konferenz').querySelectorAll('[data-soon]')).toHaveLength(0);
  });

  it('beginnt den Tab-Stopp beim frühesten Beginn und öffnet davor keine Buchung, sondern erklärt', async () => {
    const user = userEvent.setup();
    const onSelectSlot = renderWithLead();

    await tabIntoGrid(user);
    expect(screen.getAllByRole('gridcell', { name: '11:45 bis 12:00, frei' })[0]).toHaveFocus();
    await user.keyboard('{ArrowLeft}{Enter}');
    expect(onSelectSlot).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(
      '11:30 ist frei, aber erst ab 11:45 buchbar. Wähle eine Zeit ab 11:45.',
    );
    // Ein Klick erklärt ebenso; eine freie Viertelstunde danach öffnet die Buchung
    await user.click(
      within(rowOf('I-1.04 Meeting')).getByRole('gridcell', {
        name: '11:00 bis 11:15, frei, erst ab 11:45 buchbar',
      }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('11:00 ist frei, aber erst ab 11:45');
    expect(onSelectSlot).not.toHaveBeenCalled();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{Enter}');
    expect(onSelectSlot).toHaveBeenCalledWith(
      expect.objectContaining({ rowId: '11', start: at(11, 45), end: at(12, 45) }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('nennt in der Liste die Zeit „Erst ab 11:45 buchbar“ ohne „Buchen“', async () => {
    const user = userEvent.setup();
    renderWithLead();
    await user.click(screen.getByRole('button', { name: 'Liste' }));

    const meeting = sectionOf('I-1.04 Meeting');
    expect(
      within(meeting)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      '08:00 bis 09:00Vorbei',
      '10:45 bis 11:45Erst ab 11:45 buchbar',
      '11:45 bis 13:00FreiBuchen',
      '13:00 bis 14:00Meine Buchung',
      '14:00 bis 15:00FreiBuchen',
      '15:00 bis 17:00Reserviert',
      '17:00 bis 22:00FreiBuchen',
    ]);
    expect(
      within(meeting).queryByRole('button', { name: /^Buchen ab 10:45/ }),
    ).not.toBeInTheDocument();
    // Der Satz zum Vorlauf steht auch über der Liste
    expect(
      screen.getByText('Nicht im MCI-Netz: buchbar ab 11:45, 60 Minuten Vorlauf.'),
    ).toBeInTheDocument();
  });

  it('sagt in der Liste, wenn mit dem Vorlauf heute nichts mehr buchbar ist', async () => {
    const user = userEvent.setup();
    render(
      <Timeline
        label="Zeitplan"
        rows={[rooms[0]!]}
        now={at(21)}
        rowKind="room"
        onSelectSlot={vi.fn()}
        closedText="Geschlossen."
        bookableFrom={() => at(22, 15)}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Liste' }));
    // Kein „Erst ab 22:15“ bei Schluss um 22:00
    expect(sectionOf('I-1.04 Meeting')).toHaveTextContent(
      '21:00 bis 22:00An diesem Tag nicht mehr buchbarMit dem Vorlauf ist an diesem Tag nichts mehr buchbar.',
    );
  });

  it('sagt im Raster kurz vor dem Schluss nicht „erst ab 22:30“, sondern dass heute nichts mehr geht', async () => {
    const user = userEvent.setup();
    const onSelectSlot = vi.fn();
    render(
      <Timeline
        label="Zeitplan"
        rows={[rooms[0]!]}
        now={at(21, 20)}
        rowKind="room"
        onSelectSlot={onSelectSlot}
        closedText="Geschlossen."
        // 21:20 nicht im MCI-Netz: frühester Beginn 22:30, der Raum schließt um 22:00
        bookableFrom={() => at(22, 30)}
      />,
    );
    const cell = within(rowOf('I-1.04 Meeting')).getByRole('gridcell', {
      name: '21:30 bis 21:45, frei, an diesem Tag nicht mehr buchbar',
    });
    expect(cell).toHaveAttribute('aria-disabled', 'true');
    expect(cell).toHaveAttribute('title', 'Frei, an diesem Tag nicht mehr buchbar');
    // Auf der Spur „nicht mehr“ statt „erst ab 22:30“
    const marks = rowOf('I-1.04 Meeting').querySelectorAll('[data-soon]');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveTextContent('nicht mehr');
    expect(marks[0]).not.toHaveTextContent('22:30');

    await user.click(cell);
    expect(onSelectSlot).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(
      '21:30 ist frei, aber mit dem Vorlauf ist an diesem Tag nichts mehr buchbar.',
    );
    expect(screen.getByRole('status')).not.toHaveTextContent('22:30');
  });
});
