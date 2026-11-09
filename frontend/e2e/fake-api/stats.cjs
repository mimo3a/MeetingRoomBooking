'use strict';

/**
 * Statistik des Ersatz-Backends (INT-40), wie `analytics/StatsController` und `StatsService`
 * (INT-39): `GET /api/v1/admin/stats` und `GET /api/v1/admin/stats/export.csv`, nur ADMIN, mit
 * denselben Parametern, Prüfungen, Fehlern und Regeln (Auslastung aus belegter Zeit in der
 * Öffnungszeit, Stornos zählen nicht, Ghost-Rate = No-Shows / entschiedene Buchungen, Heatmap aus
 * belegter Zeit, Top/Flop je 5, lückenlose Zeitreihe, CSV für deutsches Excel).
 *
 * Die Zahlen kommen nicht aus den Buchungen im Speicher (der Seed hat nur sieben vergangene), sondern
 * aus einer erfundenen, aber festen Vergangenheit: Für jeden aktiven Raum und jeden Öffnungstag
 * würfelt ein Zufallsgenerator mit festem Startwert aus Raum, Tag und Stunde Buchungen (mehr am
 * Vormittag und frühen Nachmittag, je Raum unterschiedlich beliebt, einige storniert oder ohne
 * Check-in). Derselbe Raum am selben Tag ergibt also immer dieselben Buchungen; nur der laufende Tag
 * endet bei „jetzt“.
 */

const time = require('./time.cjs');

const MAX_DAYS = 366;
const DEFAULT_DAYS = 30;
const TOP_SIZE = 5;
const CHECKIN_GRACE_MS = 2 * time.MS_PER_MINUTE;
const UNITS = ['DAY', 'WEEK', 'MONTH'];
const WEEKDAY_NAMES = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
];

// ---------- Zufall mit festem Startwert ----------

/** FNV-1a über einen Text: der Startwert je Raum, Tag und Stunde. */
function hash(text) {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
}

/** mulberry32: kleine, gleichmäßige Zufallszahlen in [0, 1). */
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wie gern eine Stunde gebucht wird: Spitzen um 10 und um 14 Uhr, abends wenig. */
function hourWeight(hour) {
  return 0.25 + 0.75 * Math.exp(-((hour - 10) ** 2) / 4) + 0.55 * Math.exp(-((hour - 14) ** 2) / 3);
}

// ---------- Rechnen mit Zeitspannen ----------

const overlap = (aStart, aEnd, bStart, bEnd) =>
  Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));

const roundTo = (value, digits) => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};
const hours = (ms) => roundTo(ms / 3_600_000, 2);
const percent = (part, whole) => (whole <= 0 ? null : roundTo((part * 100) / whole, 1));

/** Erster Tag der Einheit (`Granularity.startOf`): Montag der Woche, Erster des Monats. */
function unitStart(day, unit) {
  if (unit === 'WEEK') {
    const index = time.WEEKDAYS.indexOf(time.weekdayOf(day));
    return time.addDays(day, -index);
  }
  if (unit === 'MONTH') return `${day.slice(0, 7)}-01`;
  return day;
}

function nextUnit(start, unit) {
  if (unit === 'DAY') return time.addDays(start, 1);
  if (unit === 'WEEK') return time.addDays(start, 7);
  const [year, month] = start.split('-').map(Number);
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
}

/** Tage von `from` bis `to` einschließlich. */
function dayCount(from, to) {
  const utcDay = (day) => {
    const [year, month, date] = day.split('-').map(Number);
    return Date.UTC(year, month - 1, date);
  };
  return Math.round((utcDay(to) - utcDay(from)) / time.MS_PER_DAY) + 1;
}

/**
 * Baut die Routen. `ctx` reicht, was der Server schon hat: Stand (`db()`), Uhr (`now()`),
 * Öffnungszeit (`hoursFor`), Gebäude eines Raums (`buildingOf`), Antworten (`ok`) und Fehler wie im
 * Backend (`invalidField`, `typeMismatch`, `notFound`, `dateParam`).
 */
function statsRoutes(ctx) {
  const { hoursFor, buildingOf, ok, invalidField, notFound } = ctx;

  /** Öffnungsfenster eines Raums an einem Tag als Zeitpunkte, oder `null` (geschlossen). */
  function windowOf(room, day) {
    const entry = hoursFor(room, time.weekdayOf(day));
    if (!entry) return null;
    return {
      start: time.atClock(day, entry.open).getTime(),
      end: time.atClock(day, entry.close).getTime(),
    };
  }

  /**
   * Erfundene Buchungen eines Raums an einem Tag (nur in der Öffnungszeit, ohne Überschneidung).
   * Status: storniert, ohne Check-in (RELEASED) oder genutzt; die Nutzung beginnt zwei Minuten nach
   * Beginn, manche checken früher aus.
   */
  // Einmal gewürfelt, immer gleich: Ein Jahr wären sonst bei jeder Anfrage rund 5.500 Raumtage
  const generated = new Map();

  function bookingsOf(room, day) {
    const window = windowOf(room, day);
    if (!window) return [];
    const key = `${room.id}|${day}|${window.start}|${window.end}`;
    if (!generated.has(key)) generated.set(key, generate(room, day, window));
    return generated.get(key);
  }

  function generate(room, day, window) {
    const roomRandom = random(hash(`raum-${room.id}`));
    const popularity = 0.18 + roomRandom() * 0.42;
    const ghostShare = 0.05 + roomRandom() * 0.17;
    const saturday = time.weekdayOf(day) === 'SATURDAY' ? 0.45 : 1;
    const bookings = [];
    let cursor = window.start;
    while (cursor + 30 * time.MS_PER_MINUTE <= window.end) {
      const hour = Math.floor(time.secondsOfDay(new Date(cursor)) / 3600);
      const roll = random(hash(`${room.id}-${day}-${cursor}`));
      if (roll() < popularity * hourWeight(hour) * saturday) {
        const minutes = [30, 60, 60, 90, 120, 120, 180][Math.floor(roll() * 7)];
        const end = Math.min(cursor + minutes * time.MS_PER_MINUTE, window.end);
        const status = roll() < 0.07 ? 'CANCELLED' : roll() < ghostShare ? 'RELEASED' : 'COMPLETED';
        const earlyOut = status === 'COMPLETED' && roll() < 0.12 ? 15 * time.MS_PER_MINUTE : 0;
        bookings.push({
          start: cursor,
          end,
          status,
          usedUntil: Math.max(cursor + CHECKIN_GRACE_MS, end - earlyOut),
        });
        cursor = end;
      }
      cursor += 30 * time.MS_PER_MINUTE;
    }
    return bookings;
  }

  function readParams(params) {
    const raw = params.get('granularity') ?? 'day';
    const unit = UNITS.find((candidate) => candidate === raw.toUpperCase());
    if (!unit) throw invalidField('granularity', 'granularity muss day, week oder month sein.');
    const nowDate = ctx.now();
    const today = time.dayOf(nowDate);
    const to = params.has('to') ? ctx.dateParam(params, 'to') : today;
    const from = params.has('from')
      ? ctx.dateParam(params, 'from')
      : time.addDays(to, -(DEFAULT_DAYS - 1));
    if (to < from) throw invalidField('to', 'to darf nicht vor from liegen.');
    if (from > today) throw invalidField('from', 'from darf nicht in der Zukunft liegen.');
    if (dayCount(from, to) > MAX_DAYS) {
      throw invalidField('to', `Der Zeitraum darf höchstens ${MAX_DAYS} Tage umfassen.`);
    }
    let building = null;
    if (params.has('building')) {
      const rawBuilding = params.get('building');
      if (!/^-?\d+$/.test(rawBuilding)) throw ctx.typeMismatch('building', rawBuilding);
      building = ctx.db().buildings.find((candidate) => candidate.id === Number(rawBuilding));
      if (!building) throw notFound(`Gebäude ${rawBuilding} existiert nicht.`);
    }
    return { from, to, unit, building, now: nowDate.getTime() };
  }

  /** Wie `StatsService.stats`: alle Kennzahlen eines Zeitraums. */
  function compute({ from, to, unit, building, now }) {
    const start = time.startOfDay(from).getTime();
    const end = Math.min(time.startOfDay(time.addDays(to, 1)).getTime(), now);
    const lastDay = end > start ? time.dayOf(new Date(end - 1)) : time.addDays(from, -1);
    const days = [];
    for (let day = from; day <= lastDay; day = time.addDays(day, 1)) days.push(day);

    const db = ctx.db();
    const rooms = db.rooms
      .filter((room) => room.active && buildingOf(room).active)
      .filter((room) => building === null || buildingOf(room).id === building.id)
      .sort(
        (a, b) =>
          buildingOf(a).name.localeCompare(buildingOf(b).name, 'de') ||
          a.name.localeCompare(b.name, 'de') ||
          a.id - b.id,
      );

    const seriesCounts = new Map();
    const heat = Array.from({ length: 8 }, () => new Array(24).fill(0));
    const roomStats = rooms.map((room) => {
      let open = 0;
      let occupied = 0;
      let bookedOpen = 0;
      let booked = 0;
      let count = 0;
      let noShows = 0;
      let decided = 0;
      for (const day of days) {
        const window = windowOf(room, day);
        if (!window) continue;
        const openStart = Math.max(window.start, start);
        const openEnd = Math.min(window.end, end);
        open += Math.max(0, openEnd - openStart);
        for (const booking of bookingsOf(room, day)) {
          if (booking.start >= end) continue;
          if (booking.status === 'CANCELLED') continue;
          count++;
          booked += booking.end - booking.start;
          bookedOpen += overlap(booking.start, booking.end, openStart, openEnd);
          const bucket = unitStart(day, unit);
          const entry = seriesCounts.get(bucket) ?? { bookings: 0, bookedMs: 0 };
          entry.bookings++;
          entry.bookedMs += booking.end - booking.start;
          seriesCounts.set(bucket, entry);
          // Beginn vor „jetzt“, aber Frist noch offen: noch nicht entschieden
          const deadlineOpen = booking.start + 5 * time.MS_PER_MINUTE > now;
          if (booking.status === 'RELEASED') {
            if (deadlineOpen) continue;
            noShows++;
            decided++;
            continue;
          }
          if (booking.start + CHECKIN_GRACE_MS > now) continue;
          decided++;
          // Belegt vom Check-in bis zum Auschecken, höchstens bis jetzt
          const usedFrom = booking.start + CHECKIN_GRACE_MS;
          const usedTo = Math.min(booking.usedUntil, now, end);
          occupied += overlap(usedFrom, usedTo, openStart, openEnd);
          for (let at = usedFrom; at < usedTo;) {
            const hourStart = at - (time.secondsOfDay(new Date(at)) % 3600) * 1000;
            const hourEnd = Math.min(hourStart + 3_600_000, usedTo);
            const weekday = time.WEEKDAYS.indexOf(time.weekdayOf(time.dayOf(new Date(at)))) + 1;
            const hour = Math.floor(time.secondsOfDay(new Date(at)) / 3600);
            heat[weekday][hour] += hourEnd - at;
            at = hourEnd;
          }
        }
      }
      return {
        roomId: room.id,
        roomName: room.name,
        buildingId: buildingOf(room).id,
        buildingName: buildingOf(room).name,
        seats: room.seats,
        active: room.active,
        openHours: hours(open),
        occupiedHours: hours(occupied),
        utilizationPercent: percent(occupied, open),
        bookedPercent: percent(bookedOpen, open),
        bookings: count,
        bookedHours: hours(booked),
        noShows,
        decided,
        ghostRatePercent: percent(noShows, decided),
        // Sekunden ungerundet für die Summen; nicht in der Antwort
        totals: { open, occupied, bookedOpen, booked },
      };
    });

    const sum = (pick) => roomStats.reduce((total, room) => total + pick(room), 0);
    const totalBookings = sum((room) => room.bookings);
    const totalBooked = sum((room) => room.totals.booked);
    const totalOpen = sum((room) => room.totals.open);
    const totalOccupied = sum((room) => room.totals.occupied);
    const totalNoShows = sum((room) => room.noShows);
    const totalDecided = sum((room) => room.decided);
    const summary = {
      rooms: roomStats.length,
      bookings: totalBookings,
      bookedHours: hours(totalBooked),
      averageDurationMinutes:
        totalBookings === 0 ? null : roundTo(totalBooked / totalBookings / 60_000, 1),
      noShows: totalNoShows,
      decided: totalDecided,
      ghostRatePercent: percent(totalNoShows, totalDecided),
      openHours: hours(totalOpen),
      occupiedHours: hours(totalOccupied),
      utilizationPercent: percent(totalOccupied, totalOpen),
      bookedPercent: percent(
        sum((room) => room.totals.bookedOpen),
        totalOpen,
      ),
    };
    const publicRooms = roomStats.map((room) => {
      const copy = { ...room };
      delete copy.totals;
      return copy;
    });

    const ranked = publicRooms.filter((room) => room.utilizationPercent !== null);
    const byUtilization = (a, b) =>
      a.utilizationPercent - b.utilizationPercent || a.bookedHours - b.bookedHours;
    const tieBreak = (a, b) => a.roomName.localeCompare(b.roomName, 'de') || a.roomId - b.roomId;
    const top = [...ranked]
      .sort((a, b) => byUtilization(b, a) || tieBreak(a, b))
      .slice(0, TOP_SIZE);
    const flop = [...ranked]
      .sort((a, b) => byUtilization(a, b) || tieBreak(a, b))
      .slice(0, TOP_SIZE);

    const series = [];
    for (let bucket = unitStart(from, unit); bucket <= lastDay; bucket = nextUnit(bucket, unit)) {
      const entry = seriesCounts.get(bucket);
      series.push({
        start: bucket,
        bookings: entry?.bookings ?? 0,
        bookedHours: hours(entry?.bookedMs ?? 0),
      });
    }

    const weekdayCount = new Array(8).fill(0);
    for (const day of days) weekdayCount[time.WEEKDAYS.indexOf(time.weekdayOf(day)) + 1]++;
    const heatmap = [];
    for (let weekday = 1; weekday <= 7; weekday++) {
      for (let hour = 0; hour < 24; hour++) {
        const ms = heat[weekday][hour];
        const occurrences = weekdayCount[weekday];
        heatmap.push({
          weekday,
          hour,
          occupiedHours: hours(ms),
          averageOccupiedRooms: occurrences === 0 ? 0 : roundTo(ms / (occurrences * 3_600_000), 2),
        });
      }
    }

    return {
      fromDate: from,
      toDate: to,
      from: time.instantJson(new Date(start)),
      to: time.instantJson(new Date(end)),
      granularity: unit,
      buildingId: building?.id ?? null,
      buildingName: building?.name ?? null,
      summary,
      rooms: publicRooms,
      top,
      flop,
      series,
      heatmap,
    };
  }

  // ---------- CSV wie `StatsCsv` ----------

  const csvCell = (value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') return String(value).replace('.', ',');
    let text = String(value);
    if (text && '=+-@\t\r'.includes(text[0])) text = `'${text}`;
    if (/[;"\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const unitName = (unit) => ({ DAY: 'Tag', WEEK: 'Woche', MONTH: 'Monat' })[unit];

  function csv(stats) {
    const lines = [];
    const row = (...cells) => lines.push(cells.map(csvCell).join(';'));
    const blank = () => lines.push('');
    row('Statistik Meetingräume');
    row(
      'Von',
      stats.fromDate,
      'Bis',
      stats.toDate,
      'Zeiteinheit',
      unitName(stats.granularity),
      'Gebäude',
      stats.buildingName ?? 'alle',
    );
    blank();
    const s = stats.summary;
    row('Kennzahlen');
    row('Kennzahl', 'Wert');
    row('Räume', s.rooms);
    row('Buchungen (ohne Stornos)', s.bookings);
    row('Gebuchte Stunden', s.bookedHours);
    row('Ø Buchungsdauer (Minuten)', s.averageDurationMinutes);
    row('No-Shows (ohne Check-in freigegeben)', s.noShows);
    row('Entschiedene Buchungen', s.decided);
    row('Ghost-Rate %', s.ghostRatePercent);
    row('Öffnungsstunden', s.openHours);
    row('Belegte Stunden', s.occupiedHours);
    row('Auslastung %', s.utilizationPercent);
    row('Gebucht %', s.bookedPercent);
    blank();
    const rooms = (title, list) => {
      row(title);
      row(
        'Raum-ID',
        'Raum',
        'Gebäude',
        'Plätze',
        'Aktiv',
        'Öffnungsstunden',
        'Belegte Stunden',
        'Auslastung %',
        'Gebucht %',
        'Buchungen',
        'Gebuchte Stunden',
        'No-Shows',
        'Entschieden',
        'Ghost-Rate %',
      );
      for (const r of list) {
        row(
          r.roomId,
          r.roomName,
          r.buildingName,
          r.seats,
          r.active ? 'ja' : 'nein',
          r.openHours,
          r.occupiedHours,
          r.utilizationPercent,
          r.bookedPercent,
          r.bookings,
          r.bookedHours,
          r.noShows,
          r.decided,
          r.ghostRatePercent,
        );
      }
      blank();
    };
    rooms('Räume', stats.rooms);
    rooms('Top 5 (höchste Auslastung)', stats.top);
    rooms('Flop 5 (niedrigste Auslastung)', stats.flop);
    row(`Buchungen pro ${unitName(stats.granularity)}`);
    row('Beginn', 'Buchungen', 'Gebuchte Stunden');
    for (const bucket of stats.series) row(bucket.start, bucket.bookings, bucket.bookedHours);
    blank();
    row('Stoßzeiten (belegte Zeit, Ortszeit Europe/Vienna)');
    row('Wochentag', 'Stunde', 'Belegte Stunden', 'Ø belegte Räume');
    for (const cell of stats.heatmap) {
      row(
        WEEKDAY_NAMES[cell.weekday - 1],
        `${String(cell.hour).padStart(2, '0')}:00`,
        cell.occupiedHours,
        cell.averageOccupiedRooms,
      );
    }
    return `\ufeff${lines.join('\r\n')}\r\n`;
  }

  return [
    ['GET', /^\/api\/v1\/admin\/stats$/, 'admin', ({ params }) => ok(compute(readParams(params)))],
    [
      'GET',
      /^\/api\/v1\/admin\/stats\/export\.csv$/,
      'admin',
      ({ params }) => {
        const stats = compute(readParams(params));
        return {
          status: 200,
          raw: Buffer.from(csv(stats), 'utf8'),
          headers: {
            'Content-Type': 'text/csv;charset=UTF-8',
            'Content-Disposition': `attachment; filename="statistik_${stats.fromDate}_${stats.toDate}.csv"`,
          },
        };
      },
    ],
  ];
}

module.exports = { statsRoutes };
