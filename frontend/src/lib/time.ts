/** Uhrzeit wie „10:42“. */
export const timeFormat = new Intl.DateTimeFormat('de-AT', { hour: '2-digit', minute: '2-digit' });

/** Datum ausgeschrieben wie „Dienstag, 13. Oktober“. */
export const dateFormat = new Intl.DateTimeFormat('de-AT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
