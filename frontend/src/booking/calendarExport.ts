import { bookingSummary } from '@/booking/bookingState';
import { isoDate } from '@/lib/zone';

/*
 * Kalenderdatei einer Buchung speichern (INT-41), ohne React. Die Datei kommt mit Token aus der API
 * (`fetchBookingIcs`) und geht als Blob an den Download des Browsers; den Rest übernimmt die
 * Kalender-App, die das System für `.ics` öffnet (Outlook, Apple Kalender; Google über „Importieren“).
 */

/**
 * Name von „Zum Kalender hinzufügen“ für Screenreader, mit der Buchung wie bei „Stornieren“: In der
 * Liste stehen mehrere Buchungen mit derselben Schaltfläche (WCAG 2.4.6). Er beginnt mit dem
 * sichtbaren Text, damit Sprachsteuerung („Zum Kalender hinzufügen klicken“) ihn findet (2.5.3).
 */
export function addToCalendarLabel(
  booking: { roomName: string; start: string; end: string },
  now: Date,
): string {
  return `Zum Kalender hinzufügen: ${bookingSummary(booking, now)}`;
}

/** So lange bleibt die Adresse des Blobs gültig: Safari (iOS) liest die Datei erst nach dem Klick. */
const REVOKE_AFTER_MS = 60_000;

/** Umlaute und ß, wie man sie im Deutschen ohne Sonderzeichen schreibt. */
const GERMAN: Record<string, string> = {
  ä: 'ae',
  ö: 'oe',
  ü: 'ue',
  Ä: 'Ae',
  Ö: 'Oe',
  Ü: 'Ue',
  ß: 'ss',
  ẞ: 'SS',
};

/**
 * Dateiname wie im Backend (`BookingCalendar.filename`): `raumbuchung-2026-11-09-I-0.15-Projektraum.ics`,
 * Tag in Wien, Raum nur mit Buchstaben ohne Akzent, Ziffern, Punkt und Bindestrich. Umlaute und ß
 * wie im Deutschen („Großer Hörsaal“ wird `Grosser-Hoersaal`), andere Akzente fallen weg.
 */
export function icsFilename(booking: { roomName: string; start: string }): string {
  let room = booking.roomName
    .normalize('NFC')
    .replace(/[äöüÄÖÜßẞ]/g, (char) => GERMAN[char] ?? char)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (room.length > 40) room = room.slice(0, 40).replace(/-+$/, '');
  const day = isoDate(new Date(booking.start));
  return `raumbuchung-${day}${room ? `-${room}` : ''}.ics`;
}

/**
 * Gibt den Text als Datei zum Speichern aus: ein unsichtbarer Link mit `download`, ein Klick,
 * danach weg. Typ `text/calendar`, damit das System die Kalender-App anbietet.
 */
export function saveCalendarFile(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
