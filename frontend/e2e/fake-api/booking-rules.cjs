'use strict';

/**
 * Regeln von `POST /bookings` ohne Stand, wie `booking/BookingRules` im Backend: einmal hier, damit
 * `createBooking` in `server.cjs` (wirft mit den Meldungen des Backends) und die Auswahl der
 * Alternativvorschläge in `alternatives.cjs` (fragt nur, ob es ginge) dieselben Regeln prüfen
 * (INT-25, Prüfung C5). Wer eine Regel ändert, ändert sie hier; `alternatives.backend.test.mjs`
 * prüft die Auswahl gegen die Fälle des Backends. Die Serien in `series.cjs` (INT-94) prüfen jeden
 * Termin mit denselben Funktionen, auch die Meldung zum Vorlauf (`leadMessage`).
 */

const time = require('./time.cjs');

const { MS_PER_MINUTE, MS_PER_DAY } = time;

/** Uhrzeit und Tag in Wiener Zeit wie `LeadTime` (`HH:mm`, `EEEE, d. MMMM, HH:mm` mit de-AT). */
const leadClock = new Intl.DateTimeFormat('de-AT', {
  timeZone: 'Europe/Vienna',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const leadDay = new Intl.DateTimeFormat('de-AT', {
  timeZone: 'Europe/Vienna',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Buchungen beginnen zur vollen Viertelstunde (`BookingService.GRID`). */
const GRID_MS = 15 * MS_PER_MINUTE;

/** `LocalTime.toString()`: ohne Sekunden, wenn sie null sind. */
const clockText = (value) => (value.endsWith(':00') ? value.slice(0, 5) : value);

/**
 * `BookingRules.timesViolation`: Ende nach Beginn, Viertelstunde (ohne Sekundenbruchteile,
 * `subMillis`), höchstens `maxDurationMinutes`, höchstens `maxAdvanceDays` voraus. Der erste
 * Verstoß als `{ field, message }`, sonst `null`.
 */
function timesViolation(start, end, at, rules, subMillis = false) {
  if (end <= start) return { field: 'end', message: 'Ende muss nach dem Beginn liegen.' };
  if (start.getTime() % GRID_MS !== 0 || subMillis) {
    return { field: 'start', message: 'Beginn muss auf einer vollen Viertelstunde liegen.' };
  }
  if (end - start > rules.maxDurationMinutes * MS_PER_MINUTE) {
    return {
      field: 'end',
      message: `Eine Buchung dauert höchstens ${rules.maxDurationMinutes} Minuten.`,
    };
  }
  if (start > new Date(at.getTime() + rules.maxAdvanceDays * MS_PER_DAY)) {
    return { field: 'start', message: `Höchstens ${rules.maxAdvanceDays} Tage im Voraus buchbar.` };
  }
  return null;
}

/**
 * Netzwerk-Regel (`LeadTime`): Im Netz des Gebäudes, in dem der Raum liegt, reicht die Gehzeit
 * des Raums als Vorlauf; sonst (anderes Gebäude oder nicht im MCI-Netz, `location` `null`)
 * `minLeadMinutesRemote`.
 */
function leadMinutes(buildingId, walkMinutes, location, rules) {
  return location !== null && location === buildingId ? walkMinutes : rules.minLeadMinutesRemote;
}

/** Der Vorlauf ist erfüllt: Beginn nicht vor jetzt plus `minutes` (auf die Millisekunde). */
const leadAllows = (start, at, minutes) =>
  start.getTime() >= at.getTime() + minutes * MS_PER_MINUTE;

/**
 * Meldung zu einem zu frühen Beginn wie `LeadTime.message`: der früheste Beginn (jetzt plus
 * `minutes`, auf die Viertelstunde aufgerundet) in Wiener Zeit, an einem anderen Tag als `start`
 * mit dem Tag, dazu der Grund. `basis`: `walk` (im Netz des Gebäudes `buildingName`),
 * `otherBuilding` oder `remote` (nicht im MCI-Netz).
 */
function leadMessage(at, start, minutes, basis, buildingName) {
  const allowedFrom = at.getTime() + minutes * MS_PER_MINUTE;
  const earliest = new Date(Math.ceil(allowedFrom / GRID_MS) * GRID_MS);
  const when =
    time.dayOf(earliest) === time.dayOf(start)
      ? `ab ${leadClock.format(earliest)}`
      : `ab ${leadDay.format(earliest)}, ${leadClock.format(earliest)}`;
  // „1 Minute“, sonst „4 Minuten“ (`LeadTime.minutes`)
  const count = minutes === 1 ? '1 Minute' : `${minutes} Minuten`;
  if (basis === 'walk') {
    return minutes > 0
      ? `Im Netz von ${buildingName} frühestens ${when} buchbar (${count} Gehzeit).`
      : `Im Netz von ${buildingName} frühestens ${when} buchbar.`;
  }
  return basis === 'otherBuilding'
    ? `Aus dem Netz eines anderen Gebäudes frühestens ${when} buchbar (${count} Vorlauf).`
    : `Nicht im MCI-Netz frühestens ${when} buchbar (${count} Vorlauf).`;
}

/** Students buchen nur Räume mit Student-Flag (`BookingRules.mayBook`). */
const mayBook = (role, studentBookable) => role !== 'STUDENT' || studentBookable;

/**
 * Öffnungszeit am Tag des Beginns (`hours` mit `open`/`close` als `HH:MM[:SS]` in Wiener Zeit,
 * `null` = geschlossen): Beginn und Ende am selben Tag, ganz darin. Die Meldung an `start` wie
 * `BookingService`, sonst `null`.
 */
function openingViolation(hours, start, end) {
  if (!hours) return 'Der Raum ist an diesem Tag geschlossen.';
  const inside =
    time.dayOf(end) === time.dayOf(start) &&
    time.secondsOfDay(start) >= time.clockSeconds(hours.open) &&
    time.secondsOfDay(end) <= time.clockSeconds(hours.close);
  return inside
    ? null
    : `Der Raum ist an diesem Tag von ${clockText(hours.open)} bis ${clockText(hours.close)} Uhr geöffnet.`;
}

/**
 * Höchste Zahl gleichzeitig laufender Zeiträume innerhalb von `window` (`TimeSlot.maxConcurrent`).
 * Angrenzende Zeiträume laufen nicht gleichzeitig: bei gleichem Zeitpunkt zuerst die Enden.
 */
function maxConcurrent(slots, window) {
  const changes = [];
  for (const slot of slots) {
    const from = Math.max(slot.start.getTime(), window.start.getTime());
    const to = Math.min(slot.end.getTime(), window.end.getTime());
    if (from < to) changes.push([from, 1], [to, -1]);
  }
  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let running = 0;
  let max = 0;
  for (const [, delta] of changes) {
    running += delta;
    max = Math.max(max, running);
  }
  return max;
}

module.exports = {
  GRID_MS,
  clockText,
  leadAllows,
  leadMessage,
  leadMinutes,
  maxConcurrent,
  mayBook,
  openingViolation,
  timesViolation,
};
