import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { fieldErrors } from '@/api/admin';
import {
  BookingOutcomeUnknown,
  bookingConflictCode,
  bookingKeys,
  conflictAlternatives,
  fetchAlternatives,
  fetchMyBookings,
  refreshAfterBookingChange,
  type NewBooking,
} from '@/api/bookings';
import { ApiError, isTimeoutError } from '@/api/client';
import { buildingsQuery, fetchRoom, type RoomDetails } from '@/api/rooms';
import { fetchRoomTimeline } from '@/api/timeline';
import {
  fromServer,
  otherTimes,
  type RoomOption,
  type ServerOptions,
  type TimeOption,
} from '@/booking/alternatives';
import { BookingAlternatives, type AlternativesSource } from '@/booking/BookingAlternatives';
import { LocationSheet } from '@/booking/LocationSheet';
import {
  effectiveNetworkBuildingId,
  effectiveNetworkChoice,
  locationText,
  networkBuildingIdFor,
  simulatedLocationValue,
  useNetworkChoice,
  type NetworkChoice,
} from '@/booking/network';
import {
  dayContext,
  fieldTimes,
  followProposal,
  freeWindow,
  preview,
  type Preview,
} from '@/booking/preview';
import {
  BOOKING_RULES,
  latestStart,
  leadTime,
  limitText,
  parallelCount,
  proposedStart,
  remoteLeadText,
  type BookingField,
  type BusyTime,
  type LeadTime,
  type OwnBooking,
} from '@/booking/rules';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { StatusGlyph } from '@/components/ui/StatusBadge';
import { TextField } from '@/components/ui/TextField';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { loadErrorText } from '@/lib/loadError';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { dateFormat, timeFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { addDays, atClockTime, isoDate, isSameDay, wallClock } from '@/lib/zone';
import { emptyFilters, toSearchParams } from '@/rooms/roomFilters';
import { formatWhen } from '@/rooms/roomTime';
import { splitRoomName, timeRange } from '@/timeline/labels';
import type { BookingDraft } from '@/booking/BookingSheet';

/** Schnellwahl der Dauer wie auf den Zeichenflächen „Raum“ und „Raum am Handy“. */
const DURATIONS = [30, 60, 90, 120] as const;
/** Belegung so oft wie Raumseite und Raumliste neu laden (CLAUDE.md: Polling 10–30 s). */
const POLL_INTERVAL_MS = 15_000;
/**
 * So lange muss eine belegte Wunschzeit stehen, bevor der Dialog den Server nach Alternativen fragt
 * (INT-25): beim Tippen in Beginn und Ende geht nicht jede Zwischenzeit hinaus.
 */
export const ALTERNATIVES_DEBOUNCE_MS = 300;
const MS_PER_MINUTE = 60_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const fieldLabels: Record<BookingField, string> = { date: 'Datum', start: 'Beginn', end: 'Ende' };

/**
 * `HH:MM` in Wiener Zeit für ein Zeitfeld; `timeFormat` liefert Wiener Zeit, aber nicht garantiert
 * dieses Format. Die Felder meinen immer Wiener Zeit, auch auf einem Gerät in einer anderen Zone.
 */
function fieldValue(date: Date): string {
  const { hour, minute } = wallClock(date);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Wort für das, was nach der freien Zeit kommt (Hinweis am Beginn, wie auf der Zeichenfläche). */
function afterWord(next: BusyTime): string {
  if (next.mine) return 'deine Buchung';
  return next.status === 'CHECKED_IN' ? 'belegt' : 'reserviert';
}

/** Satz zu belegter Zeit: wer sie hält und von wann bis wann (soweit die Timeline es weiß). */
function takenText(result: Extract<Preview, { kind: 'taken' }>): string {
  if (result.onlyServer) return 'Zu dieser Zeit ist der Raum inzwischen gebucht.';
  const ranges = result.blocks.map((block) => timeRange(block.start, block.end)).join(' und ');
  return result.blocks.every((block) => block.mine)
    ? `Zu dieser Zeit hast du den Raum schon gebucht: ${ranges}.`
    : `Zu dieser Zeit ist der Raum schon gebucht: ${ranges}.`;
}

/**
 * Statuswort zur belegten Zeit, wie Timeline und Raumseite es nennen (Zeichen, Wort, Farbe):
 * eingecheckt „Belegt“, die eigene Buchung „Meine Buchung“ (wie „Meine Buchungen“), sonst „Reserviert“. Kennt nur der
 * Server die Buchung (409), „Belegt“.
 */
function TakenWord({ result }: { result: Extract<Preview, { kind: 'taken' }> }) {
  const { blocks } = result;
  const word =
    result.onlyServer || blocks.some((block) => block.status === 'CHECKED_IN')
      ? { text: 'Belegt', glyph: 'full' as const, tone: 'text-occupied' }
      : blocks.every((block) => block.mine)
        ? { text: 'Meine Buchung', glyph: 'full' as const, tone: 'text-accent' }
        : { text: 'Reserviert', glyph: 'half' as const, tone: 'text-reserved' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-label font-semibold ${word.tone}`}>
      <StatusGlyph glyph={word.glyph} size={12} />
      {word.text}
    </span>
  );
}

/**
 * Was Screenreader zur Vorschau hören: ein Satz, höflich, ohne die Felder zu wiederholen. Ist die
 * Zeit belegt und greift zugleich das Limit (`limited`), sagt er beides (Prüfung G1).
 */
function summaryText(result: Preview, limited = false): string {
  switch (result.kind) {
    case 'problem':
      return `${fieldLabels[result.field]}: ${result.message}`;
    case 'loading':
      return '';
    case 'taken':
      return limited
        ? `${takenText(result)} ${limitText()} Darunter stehen andere Möglichkeiten.`
        : `${takenText(result)} Darunter stehen andere Möglichkeiten.`;
    case 'limit':
      return limitText();
    case 'free':
      return `${timeRange(result.start, result.end)} frei.`;
  }
}

/**
 * Hinweis zum simulierten Standort: welcher Vorlauf gilt, wenn er am gewählten Tag zählt, was das
 * für den frühesten Beginn heißt (an einem späteren Tag hieß „Frühester Beginn: 20:00“ die Zeit von
 * heute und las sich wie eine Grenze für diesen Tag), und dass im Betrieb das MCI-Intranet den
 * Standort erkennt. Die 60 Minuten kommen aus dem Spiegel der Regeln, nie als zweite Zahl.
 *
 * Der früheste Beginn ist derselbe wie in Zeitplan, Liste und „Jetzt buchen“ (`proposedStart`,
 * eine Minute Luft): In der Minute vor einer Viertelstunde sagte der Dialog sonst „11:00“, der
 * Zeitplan daneben „ab 11:15“. `opening` ist die Öffnungszeit am gewählten Tag: Öffnet der Raum
 * erst nach dem frühesten Beginn, begrenzt nicht der Vorlauf (der Satz fällt weg, wie an einem
 * späteren Tag); liegt der früheste Beginn heute am Schluss oder danach, sagt der Hinweis das,
 * statt „Frühester Beginn: 22:00“ wie eine Möglichkeit klingen zu lassen.
 */
function leadHint(
  lead: LeadTime,
  now: Date,
  day: Date | null,
  opening: { open: Date; close: Date } | null | undefined,
  buildingName: string,
): string {
  const earliest = proposedStart(now, lead);
  const rule =
    remoteLeadText(lead) ??
    `Im Netz von ${buildingName} reicht die Gehzeit als Vorlauf (${lead.minutes} Min), außerhalb des MCI-Netzes gelten ${BOOKING_RULES.minLeadMinutesRemote} Minuten.`;
  const time = formatWhen(earliest, now);
  const close = opening?.close;
  const when =
    (day && earliest < day) || (opening && earliest <= opening.open)
      ? ''
      : day && close && isSameDay(day, now) && earliest >= close
        ? ` Frühester Beginn wäre ${time}, der Raum ist heute aber nur bis ${timeFormat.format(close)} offen.`
        : ` Frühester Beginn: ${time}.`;
  return `${rule}${when} Im Betrieb erkennt das MCI-Intranet den Standort selbst.`;
}

/**
 * Wohin der Satz nach einem 409 zeigt: was unter „Andere Möglichkeiten“ wirklich steht, nach dem
 * Filter des Dialogs (`fromServer`), nicht was der Server schickte (Prüfung L4/C4). Mit dem Limit
 * gibt es keine Räume und keinen Link; ohne Zeiten bleibt der Satz dann leer.
 */
function offerText({ times, otherRooms, largerRooms }: ServerOptions, limited: boolean): string {
  const rooms = otherRooms.length + largerRooms.length > 0;
  if (times.length > 0) {
    return rooms
      ? 'Unter „Andere Möglichkeiten“ stehen freie Zeiten und andere Räume.'
      : 'Unter „Andere Möglichkeiten“ stehen freie Zeiten.';
  }
  if (rooms) return 'Unter „Andere Möglichkeiten“ stehen andere Räume.';
  return limited ? '' : 'Unter „Andere Möglichkeiten“ führt ein Link zur Raumsuche.';
}

/** „Buchen“ auf belegter Zeit: wohin es weitergeht, je nachdem, was dasteht (Prüfung G8). */
function chooseText({ otherRooms, largerRooms }: ServerOptions): string {
  return otherRooms.length + largerRooms.length > 0
    ? 'Wähle eine andere Zeit oder einen anderen Raum unter „Andere Möglichkeiten“.'
    : 'Wähle eine andere Zeit, zum Beispiel unter „Andere Möglichkeiten“.';
}

/**
 * Erste Ansage nach dem Wechsel in einen anderen Raum oder zurück (`intro`), mit der Vorschau des
 * neuen Raums in einem Satz: Nur diese Region spricht, die des Sheets schweigt (Prüfung G7).
 */
function arrivalText(intro: string, result: Preview, limited: boolean): string {
  if (result.kind === 'free') {
    return `${intro} ${timeRange(result.start, result.end)} frei. Mit „Buchen“ bestätigst du.`;
  }
  const summary = summaryText(result, limited);
  return summary ? `${intro} ${summary}` : intro;
}

/** Was nach dem Buchen gilt, je Zugangsart, und die Frist für den Check-in (Schritt „Bestätigen“). */
function confirmText(room: RoomDetails | undefined): string {
  const checkin = `Checke innerhalb von ${BOOKING_RULES.checkinWindowMinutes} Minuten nach Beginn ein, sonst wird der Raum wieder frei.`;
  if (room?.accessType === 'OPEN') return `Der Raum ist offen zugänglich. ${checkin}`;
  if (room?.accessType === 'KEYBOX') {
    return `Den Code der Schlüsselbox siehst du nach dem Buchen. ${checkin}`;
  }
  return checkin;
}

/** Fehlerantwort beim Buchen, als Satz und, wenn sie an einem Feld hängt, mit dem Feld. */
interface SubmitError {
  text: string;
  field?: BookingField;
  /** 409 `LIMIT_REACHED`: dieselbe Meldung wie die Vorschau, mit Link zu „Meine Buchungen“. */
  limit?: boolean;
  /** Keine Antwort, auch nicht beim Nachsehen: ob die Buchung gilt, ist offen (kein „nicht geklappt“). */
  unsure?: boolean;
}

type FocusTarget = BookingField | 'alternatives' | 'submit';

/**
 * Formular des Buchungsdialogs in drei Teilen: Raum (steht fest, gewählt vor dem Öffnen), Zeit
 * (Datum, Beginn, Dauer als Schnellwahl oder Ende, dazu der simulierte Standort mit dem Vorlauf und
 * „Ändern“, das den Standort-Dialog öffnet, INT-29) mit Vorschau, und Bestätigen (was danach gilt;
 * „Buchen“ steht in der Fußzeile des Sheets).
 *
 * Kam die Zeit aus „Jetzt buchen“ und hat die Person den Beginn nicht selbst geändert, rückt er beim
 * Wechsel des Standorts auf den neuen frühesten Beginn nach (`followProposal`); die Beschreibung
 * „Spontan, so früh wie möglich“ bleibt dann wahr.
 *
 * Die Vorschau sagt, ob die Zeit frei oder belegt ist (aus der Belegung des Tages, alle 15 s neu)
 * und welche Regel nicht passt, mit der konkreten frühesten Zeit. Entscheiden tut der Server:
 * Beim Absenden prüft das Formular mit der genauen Uhr noch einmal und sendet nur, was nach
 * seinem Wissen geht. Ein 409 trägt die Zeit als belegt ein und zeigt Alternativen.
 *
 * Alle Meldungen gehen über eine höfliche Live-Region (`role="status"`), ein Satz auf einmal:
 * beim Tippen die Vorschau, nach dem Absenden der Fehler. Fehler an Feldern stehen zusätzlich
 * am Feld (`aria-describedby`), und der Fokus springt nach dem Absenden dorthin.
 */
export function BookingForm({
  draft,
  formId,
  pending,
  submitRef,
  onSubmit,
  onEdit,
  onSwitchRoom,
  onBack,
  onLeave,
}: {
  draft: BookingDraft;
  formId: string;
  /** Die Buchung wird gerade gesendet. */
  pending: boolean;
  /** „Buchen“ in der Fußzeile: nach dem Übernehmen einer Alternative steht dort der Fokus. */
  submitRef: RefObject<HTMLButtonElement | null>;
  /** Sendet die Buchung; `onError` bekommt die Antwort, wenn sie scheitert. */
  onSubmit: (request: NewBooking, onError: (error: unknown) => void) => void;
  /**
   * Jemand hat Tag, Beginn oder Ende geändert (eingetippt oder eine Alternative übernommen). Ein
   * Wechsel des Standorts zählt nicht dazu: ein Vorschlag rückt dann mit.
   */
  onEdit?: () => void;
  /**
   * Ein anderer Raum aus „Andere Möglichkeiten“ (INT-25): der Dialog wechselt dorthin, gleiche Zeit,
   * mit Vorlauf und Gehzeit des neuen Raums.
   */
  onSwitchRoom: (draft: BookingDraft, taken: TimeOption | null) => void;
  /**
   * Zurück zum Raum, aus dem gewechselt wurde (`draft.instead`), zur Zeit des Wechsels (Prüfung G10,
   * Hauptszenario Schritt 5: „wählt oder kehrt zur Auswahl zurück“).
   */
  onBack?: () => void;
  /** Ein Link führt aus dem Dialog (Raumsuche, Meine Buchungen): vorher schließen. */
  onLeave: () => void;
}) {
  const ids = {
    date: `${formId}-date`,
    start: `${formId}-start`,
    end: `${formId}-end`,
  };
  const durationId = useId();
  const locationLabelId = useId();
  const locationValueId = useId();
  const networkHintId = useId();
  const queryClient = useQueryClient();
  const now = useMinuteClock();
  const alternativesRef = useRef<HTMLHeadingElement>(null);

  const [date, setDate] = useState(() => isoDate(draft.start));
  const [from, setFrom] = useState(() => fieldValue(draft.start));
  const [to, setTo] = useState(() => fieldValue(draft.end));
  // Zeit, die der Server mit 409 abgelehnt hat: gilt in diesem Dialog als belegt
  const [serverTaken, setServerTaken] = useState<TimeOption | null>(() => draft.taken ?? null);
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  // Meldung nach einer Handlung (Absenden, Übernehmen); `n` macht gleiche Sätze neu vorlesbar
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ target: FocusTarget; n: number } | null>(null);
  // Nach dem Wechsel in einen anderen Raum oder zurück: der Anfang der ersten Ansage (G7); fällt
  // mit der ersten Eingabe oder Meldung weg
  const [intro, setIntro] = useState<string | null>(() =>
    draft.arrival === 'switched'
      ? `Raum gewechselt: ${draft.roomName}.`
      : draft.arrival === 'back'
        ? `Zurück zu ${draft.roomName}.`
        : null,
  );
  // Nach einem 409: der Anfang des Satzes, bis „Andere Möglichkeiten“ zeigt, was dasteht (L4/C4)
  const [pendingOffer, setPendingOffer] = useState<string | null>(null);
  // Fokus nach dem Wechsel: auf „Buchen“; zurück im vorigen Raum auf „Andere Möglichkeiten“,
  // sobald die Vorschau steht
  const arrivalFocus = useRef<'submit' | 'alternatives' | null>(
    draft.arrival === 'switched' ? 'submit' : draft.arrival === 'back' ? 'alternatives' : null,
  );
  // Was die Person selbst geändert hat: den Beginn (Tag, Beginn, übernommene Alternative) bzw. die
  // Dauer (Schnellwahl, Ende). Solange der Beginn der Vorschlag ist, rückt er mit dem Standort mit
  const [touched, setTouched] = useState({ start: false, end: false });
  const [locationOpen, setLocationOpen] = useState(false);
  // Ansage nach dem Standort-Dialog, erst wenn er ganz zu ist (vorher hört man diese Region nicht)
  const locationNotice = useRef<string | null>(null);

  const room = useQuery({
    queryKey: ['room', draft.roomId],
    queryFn: () => fetchRoom(draft.roomId),
  });
  const buildings = useQuery(buildingsQuery);
  // Dieselbe Abfrage wie der Zeitplan der Raumseite in der Ansicht „Tag“ (gleicher Schlüssel)
  const validDate = DATE.test(date);
  const timeline = useQuery({
    queryKey: ['timeline', 'room', draft.roomId, date, 1],
    queryFn: () => fetchRoomTimeline(draft.roomId, date, 1),
    enabled: validDate,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });
  const times = fieldTimes(date, from, to);
  const dayRange = times.day ? { from: times.day, to: addDays(times.day, 1) } : null;
  const mine = useQuery({
    queryKey: bookingKeys.mine(dayRange ?? {}),
    queryFn: () => fetchMyBookings(dayRange ?? {}),
    enabled: dayRange !== null,
  });

  // Simulierter Standort; ohne Wahl „nicht im MCI-Netz“ (booking/network.ts). Ein gewähltes
  // Gebäude, das es nicht mehr gibt (deaktiviert), zählt ebenso, wie auf Raumseite und Raumliste.
  // Zum Server geht er als Header mit jeder Anfrage (api/client.ts)
  const [stored] = useNetworkChoice();
  const choice = effectiveNetworkChoice(stored, buildings.data);
  const lead = room.data ? leadTime(room.data, networkBuildingIdFor(choice)) : null;
  const day = useMemo(() => dayContext(timeline.data, date), [timeline.data, date]);
  const own = useMemo<OwnBooking[] | undefined>(
    () =>
      mine.data?.map((booking) => ({
        start: new Date(booking.start),
        end: new Date(booking.end),
        status: booking.status,
        checkinDeadline: new Date(booking.checkinDeadline),
      })),
    [mine.data],
  );

  const evaluate = (at: Date) => preview({ date, from, to, now: at, lead, day, serverTaken, own });
  const result = evaluate(now);

  // Vorschläge des Servers (INT-25) für eine belegte Wunschzeit: nach einem 409 aus dessen Antwort
  // (im Cache unter demselben Schlüssel, `failed`), sonst über GET /bookings/alternatives, erst wenn
  // die Zeit `ALTERNATIVES_DEBOUNCE_MS` lang steht. Der Schlüssel enthält den Standort (Header):
  // ein anderer Vorlauf gibt andere Vorschläge
  const location = simulatedLocationValue(choice);
  const wish =
    result.kind === 'taken' || result.kind === 'free' || result.kind === 'limit'
      ? { roomId: draft.roomId, start: result.start, end: result.end }
      : null;
  // Entprellt wird nur die Zeit (Tippen); ein anderer Standort ist eine Wahl im Dialog und fragt
  // sofort, sein Wert steht im Schlüssel der Abfrage (Prüfung C1, F1b)
  const wishKey = wish ? `${wish.start.getTime()}/${wish.end.getTime()}` : null;
  const settledKey = useDebouncedValue(wishKey, ALTERNATIVES_DEBOUNCE_MS);
  // Zur Wunschzeit hat die Person schon so viele Buchungen, wie gleichzeitig gehen: auch wenn die
  // Zeit zudem belegt ist (die Vorschau sagt dann „belegt“), oder der Server es mit 409 sagte
  const limited =
    submitError?.limit === true ||
    (wish !== null &&
      own !== undefined &&
      parallelCount(own, wish.start, wish.end, now) >= BOOKING_RULES.maxParallelPerUser);
  // „Andere Möglichkeiten“ bei belegter Zeit und beim Limit (auch nach einem 409 LIMIT_REACHED)
  const showAlternatives =
    wish !== null &&
    (result.kind === 'taken' || result.kind === 'limit' || submitError?.limit === true);
  const alternativesQuery = useQuery({
    queryKey: wish
      ? bookingKeys.alternatives(wish, location)
      : (['bookings', 'alternatives', 'keine'] as const),
    queryFn: ({ signal }) => fetchAlternatives(wish!, { signal }),
    enabled: showAlternatives && settledKey === wishKey,
    staleTime: POLL_INTERVAL_MS,
    refetchInterval: POLL_INTERVAL_MS,
  });
  const freeSpan = freeWindow(day, times.start, serverTaken);
  const duration =
    times.start && times.end && times.end > times.start
      ? (times.end.getTime() - times.start.getTime()) / MS_PER_MINUTE
      : null;

  // Fokus nach einer Handlung, sobald das Ziel gezeichnet ist (Alternativen erscheinen erst danach)
  useEffect(() => {
    if (!focusRequest) return;
    const { target } = focusRequest;
    const element =
      target === 'submit'
        ? submitRef.current
        : target === 'alternatives'
          ? alternativesRef.current
          : document.getElementById(`${formId}-${target}`);
    element?.focus();
  }, [focusRequest, formId, submitRef]);

  function say(text: string) {
    setIntro(null);
    setNotice((current) => ({ text, n: (current?.n ?? 0) + 1 }));
  }

  function focus(target: FocusTarget) {
    setFocusRequest((current) => ({ target, n: (current?.n ?? 0) + 1 }));
  }

  /** Jede Eingabe gilt neu: alte Meldungen nach dem Absenden fallen weg, die Vorschau spricht. */
  function edited(part: 'start' | 'end') {
    setSubmitError(null);
    setNotice(null);
    setIntro(null);
    setTouched((current) => ({ ...current, [part]: true }));
    onEdit?.();
  }

  function changeStart(value: string) {
    // Die Dauer bleibt: das Ende rückt mit, wie in Kalendern
    const moved = times.day && duration ? atClockTime(times.day, value) : null;
    setFrom(value);
    if (moved && duration) {
      setTo(fieldValue(new Date(moved.getTime() + duration * MS_PER_MINUTE)));
    }
    edited('start');
  }

  function pickDuration(minutes: number) {
    if (!times.start) return;
    setTo(fieldValue(new Date(times.start.getTime() + minutes * MS_PER_MINUTE)));
    edited('end');
  }

  /**
   * Nach „Übernehmen“ im Standort-Dialog: Ein Vorschlag aus „Jetzt buchen“, dessen Beginn niemand
   * geändert hat, rückt auf den neuen frühesten Beginn (eine selbst gewählte Dauer bleibt). Die
   * Ansage sagt den neuen Standort und, was die Vorschau jetzt meint.
   */
  function locationChosen(next: NetworkChoice) {
    if (!room.data) return;
    const nextLead = leadTime(room.data, effectiveNetworkBuildingId(next, buildings.data));
    const clicked = new Date();
    let fields = { date, from, to };
    let moved = '';
    if (draft.spontaneous && !touched.start) {
      const proposal = followProposal({
        now: clicked,
        lead: nextLead,
        day,
        serverTaken,
        duration: touched.end ? duration : null,
      });
      // `null`: Mit diesem Standort geht heute nichts mehr; die Zeit bleibt, die Vorschau sagt es
      if (proposal) {
        fields = {
          date: isoDate(proposal.start),
          from: fieldValue(proposal.start),
          to: fieldValue(proposal.end),
        };
        setDate(fields.date);
        setFrom(fields.from);
        setTo(fields.to);
        if (proposal.start.getTime() !== times.start?.getTime()) {
          moved = ` Der Vorschlag rückt auf ${timeRange(proposal.start, proposal.end)}.`;
        }
      }
    }
    setSubmitError(null);
    setNotice(null);
    const after = preview({ ...fields, now: clicked, lead: nextLead, day, serverTaken, own });
    const summary = summaryText(after);
    locationNotice.current = `Standort übernommen: ${locationText(next, buildings.data)}.${moved}${summary ? ` ${summary}` : ''}`;
  }

  /** Ein anderer Raum zur selben Zeit: der Dialog wechselt dorthin (BookingSheet). */
  function switchRoom(option: RoomOption) {
    onSwitchRoom(
      {
        roomId: option.roomId,
        roomName: option.roomName,
        buildingName: option.buildingName,
        start: option.start,
        end: option.end,
      },
      serverTaken,
    );
  }

  function adopt(option: TimeOption) {
    setDate(isoDate(option.start));
    setFrom(fieldValue(option.start));
    setTo(fieldValue(option.end));
    setSubmitError(null);
    setTouched({ start: true, end: true });
    onEdit?.();
    say(`Übernommen: ${timeRange(option.start, option.end)}, frei. Mit „Buchen“ bestätigst du.`);
    focus('submit');
  }

  function failed(error: unknown, start: Date, end: Date) {
    const code = bookingConflictCode(error);
    if (code === 'ROOM_TAKEN' || code === 'LIMIT_REACHED') {
      if (code === 'ROOM_TAKEN') setServerTaken({ start, end });
      else setSubmitError({ text: limitText(), limit: true });
      // Etwas hat sich auf dem Server geändert: Belegung, Liste und Status neu laden
      refreshAfterBookingChange(queryClient);
      // Danach die Vorschläge aus der Antwort ablegen, wo die Vorschau sie sucht (INT-25; beim Limit
      // nur andere Zeiten): sie stehen sofort da, ohne zweite Anfrage; fehlen sie, fragt sie selbst
      const offered = conflictAlternatives(error);
      if (offered) {
        queryClient.setQueryData(
          bookingKeys.alternatives({ roomId: draft.roomId, start, end }, location),
          offered,
        );
      }
      // Der Rest des Satzes, sobald darunter steht, was der Dialog davon wirklich anbietet
      setPendingOffer(
        code === 'ROOM_TAKEN'
          ? 'Buchen hat nicht geklappt: Zu dieser Zeit ist der Raum inzwischen gebucht.'
          : `Buchen hat nicht geklappt: ${limitText()}`,
      );
      setIntro(null);
      focus('alternatives');
      return;
    }
    if (error instanceof BookingOutcomeUnknown) {
      // Vielleicht ist die Buchung angekommen: neu laden, damit die Vorschau es zeigt, sobald die
      // Verbindung wieder steht, und nicht „nicht geklappt“ sagen
      refreshAfterBookingChange(queryClient);
      const reason = isTimeoutError(error.original)
        ? 'Der Server hat nicht rechtzeitig geantwortet.'
        : 'Die Verbindung zum Server ist abgebrochen.';
      const text = `${reason} Ob die Buchung angekommen ist, ist offen: Zeigt die Vorschau gleich „Meine Buchung“, gilt sie. Sonst versuch es noch einmal.`;
      setSubmitError({ text, unsure: true });
      say(text);
      return;
    }
    if (!(error instanceof ApiError)) refreshAfterBookingChange(queryClient);
    const fields = fieldErrors(error);
    const field: BookingField | undefined = fields?.start
      ? 'start'
      : fields?.end
        ? 'end'
        : undefined;
    if (field && fields?.[field]) {
      setSubmitError({ field, text: fields[field] });
      say(`Buchen hat nicht geklappt. ${fieldLabels[field]}: ${fields[field]}`);
      focus(field);
      return;
    }
    const text =
      error instanceof ApiError && error.status === 404
        ? 'Diesen Raum kannst du nicht mehr buchen. Vielleicht wurde er gerade deaktiviert.'
        : loadErrorText(error);
    setSubmitError({ text });
    say(`Buchen hat nicht geklappt. ${text}`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setSubmitError(null);
    // Mit der genauen Uhr: die Vorschau rechnet minutengenau, der Server auf die Sekunde
    const check = evaluate(new Date());
    if (check.kind === 'problem') {
      // Am Feld zeigen, auch wenn die minutengenaue Vorschau es noch nicht sah (Vorlauf)
      setSubmitError({ field: check.field, text: check.message });
      say(summaryText(check));
      focus(check.field);
      return;
    }
    if (check.kind === 'taken') {
      say(`${takenText(check)} ${chooseText(offered)}`);
      focus('alternatives');
      return;
    }
    if (check.kind === 'limit') {
      const offer = offerText(offered, true);
      say(offer ? `${limitText()} ${offer}` : limitText());
      if (offered.times.length > 0) focus('alternatives');
      return;
    }
    if (!room.data) {
      say('Die Angaben zum Raum fehlen noch. Versuch es gleich noch einmal.');
      return;
    }
    // Ohne geladene Belegung entscheidet der Server allein. Den Standort trägt der Header
    const { start, end } = check;
    onSubmit({ roomId: draft.roomId, start, end }, (error) => failed(error, start, end));
  }

  const fieldError = (field: BookingField) =>
    submitError?.field === field
      ? submitError.text
      : result.kind === 'problem' && result.field === field
        ? result.message
        : undefined;

  const startHint = freeSpan
    ? freeSpan.next
      ? `Frei bis ${timeFormat.format(freeSpan.until)}, danach ${afterWord(freeSpan.next)}.`
      : `Frei bis ${timeFormat.format(freeSpan.until)}.`
    : undefined;
  // Eine Dauer, die in die nächste Buchung oder über den Schluss reicht, ist durchgestrichen
  const fits = (minutes: number) =>
    minutes <= BOOKING_RULES.maxDurationMinutes &&
    (!freeSpan ||
      !times.start ||
      times.start.getTime() + minutes * MS_PER_MINUTE <= freeSpan.until.getTime());

  // Belegte Zeiten, die die Timeline kennt, und das Limit gleichzeitiger Buchungen: was danach
  // nicht geht, schlägt der Dialog nicht vor, auch wenn der Server es (mit älterem Stand) tat
  const holding = day.busy.filter(
    (booking) => booking.status === 'RESERVED' || booking.status === 'CHECKED_IN',
  );
  const underLimit = (option: TimeOption) =>
    !own || parallelCount(own, option.start, option.end, now) < BOOKING_RULES.maxParallelPerUser;
  const serverAlternatives = showAlternatives ? alternativesQuery.data : undefined;
  const source: AlternativesSource = serverAlternatives
    ? 'server'
    : alternativesQuery.isError
      ? 'fallback'
      : 'loading';
  let offered: ServerOptions = { times: [], otherRooms: [], largerRooms: [] };
  if (showAlternatives && wish && lead && room.data) {
    const { buildingId } = room.data;
    const networkId = networkBuildingIdFor(choice);
    if (serverAlternatives) {
      offered = fromServer(serverAlternatives, {
        busy: holding,
        // Gleiche Luft wie alle Vorschläge; ein anderer Raum mit seiner Gehzeit (gleiches Gebäude)
        allowedFrom: (walkMinutes) =>
          proposedStart(
            now,
            walkMinutes === null ? lead : leadTime({ buildingId, walkMinutes }, networkId),
          ),
        allowed: underLimit,
      });
    } else {
      // Ohne Antwort des Servers (noch unterwegs oder gescheitert): andere Zeiten aus der eigenen
      // Belegung wie vor INT-25; so steht die Gruppe sofort da, auch beim Wechsel zwischen zwei
      // belegten Zeiten (Prüfung G6)
      offered = {
        times: otherTimes({
          wish,
          opening: day.opening,
          busy: [...holding, ...(serverTaken ? [serverTaken] : [])],
          earliest: proposedStart(now, lead),
          latest: latestStart(now),
          allowed: underLimit,
        }),
        otherRooms: [],
        largerRooms: [],
      };
    }
  }

  // Der Satz nach einem 409, sobald „Andere Möglichkeiten“ zeigt, was wirklich dasteht (nicht schon
  // bei „werden gesucht“); einmal, damit ein Neuladen ihn nicht wiederholt. Im Zeichnen statt in
  // einem Effekt (abgeleiteter Zustand): React zeichnet gleich neu, ohne Zwischenstand
  if (pendingOffer !== null && !(showAlternatives && source === 'loading')) {
    const offer = showAlternatives ? offerText(offered, limited) : '';
    setPendingOffer(null);
    say(offer ? `${pendingOffer} ${offer}` : pendingOffer);
  }

  // Fokus nach dem Wechsel des Raums (BookingSheet): sofort auf „Buchen“; zurück im vorigen Raum auf
  // „Andere Möglichkeiten“, sobald die Vorschau steht, sonst (inzwischen frei) auf „Buchen“
  useEffect(() => {
    const target = arrivalFocus.current;
    if (!target || (target === 'alternatives' && result.kind === 'loading')) return;
    arrivalFocus.current = null;
    (target === 'alternatives'
      ? (alternativesRef.current ?? submitRef.current)
      : submitRef.current
    )?.focus();
  });
  const searchPath = (minSeats: number | null) =>
    `/?${toSearchParams({
      ...emptyFilters,
      buildingId: minSeats !== null && room.data ? room.data.buildingId : null,
      date,
      from,
      to,
      minSeats,
    })}`;

  // Still, solange ein Satz noch auf seinen Rest wartet (409) oder die Vorschau des neuen Raums lädt
  const introWaits =
    intro !== null && result.kind === 'loading' && !room.isError && !timeline.isError;
  const liveText =
    pendingOffer !== null || introWaits
      ? ''
      : notice
        ? notice.text + (notice.n % 2 === 0 ? ' ' : '')
        : intro !== null
          ? arrivalText(intro, result, limited)
          : summaryText(result, limited);
  const buildingName = room.data?.buildingName ?? draft.buildingName;
  const instead = draft.instead ? splitRoomName(draft.instead.roomName) : null;

  return (
    <>
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5 pb-2">
        {/* Raum: steht fest, gewählt in Liste, Zeitplan oder Raumseite */}
        <dl className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5">
          <dt className="text-meta text-ink-2">Raum</dt>
          <dd className="min-w-0 font-semibold wrap-anywhere">
            <bdi>{draft.roomName}</bdi>
            {buildingName && (
              <span className="font-normal text-ink-2">
                , <bdi>{buildingName}</bdi>
              </span>
            )}
          </dd>
          {/* Nach dem Wechsel aus „Andere Möglichkeiten“: woher, und der Weg zurück (G10) */}
          {draft.instead && instead && onBack && (
            <dd className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-meta text-ink-2 wrap-anywhere">
                Statt <bdi>{draft.instead.roomName}</bdi>, dort ist die Zeit belegt.
              </span>
              {/* Ein Text in einem Element (der Button setzt Abstand zwischen seine Kinder); ein
                langer Name ohne Code wird gekürzt, ganz steht er im Satz daneben */}
              <Button variant="secondary" size="sm" className="max-w-full min-w-0" onClick={onBack}>
                <span className="min-w-0 truncate">
                  Zurück zu <bdi>{instead.code || draft.instead.roomName}</bdi>
                </span>
              </Button>
            </dd>
          )}
        </dl>

        {/* Zeit */}
        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="sr-only">Zeit</legend>
          <TextField
            id={ids.date}
            label="Datum"
            type="date"
            min={isoDate(now)}
            max={isoDate(latestStart(now))}
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              edited('start');
            }}
            // Der Tag ausgeschrieben: das Datumsfeld zeigt je nach Browser nur Ziffern
            hint={times.day ? dateFormat.format(times.day) : undefined}
            error={fieldError('date')}
          />
          <div className="grid grid-cols-2 gap-3 @max-[20rem]/sheet:grid-cols-1">
            <TextField
              id={ids.start}
              label="Beginn"
              type="time"
              step={BOOKING_RULES.gridMinutes * 60}
              value={from}
              onChange={(event) => changeStart(event.target.value)}
              hint={startHint}
              error={fieldError('start')}
            />
            <TextField
              id={ids.end}
              label="Ende"
              type="time"
              step={BOOKING_RULES.gridMinutes * 60}
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                edited('end');
              }}
              error={fieldError('end')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span id={durationId} className="text-sm font-medium text-ink">
              Dauer
            </span>
            <div
              role="group"
              aria-labelledby={durationId}
              className="grid grid-cols-4 gap-1.5 @max-[20rem]/sheet:grid-cols-2"
            >
              {DURATIONS.map((minutes) => {
                const blocked = !fits(minutes);
                return (
                  <ToggleButton
                    key={minutes}
                    compact
                    pressed={duration === minutes}
                    aria-disabled={blocked || undefined}
                    onClick={() => {
                      if (!blocked) pickDuration(minutes);
                    }}
                  >
                    {minutes} Min
                  </ToggleButton>
                );
              })}
            </div>
          </div>
          {/* Standort für die Netzwerk-Regel (INT-29): ohne Wahl „Nicht im MCI-Netz“ mit dem längeren
            Vorlauf (Entscheidung 21.10.2026). Gewählt wird im Standort-Dialog, der beim Start fragt;
            hier steht, was gilt, mit „Ändern“. Im Betrieb erkennt das MCI-Intranet den Standort */}
          {room.data && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span id={locationLabelId} className="text-sm font-medium text-ink">
                    Standort (Simulation)
                  </span>
                  <span id={locationValueId} className="text-base text-ink wrap-anywhere">
                    {locationText(choice, buildings.data)}
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  aria-label="Standort ändern"
                  aria-describedby={`${locationValueId}${lead ? ` ${networkHintId}` : ''}`}
                  onClick={() => setLocationOpen(true)}
                >
                  Ändern
                </Button>
              </div>
              {lead && (
                // Nennt das Gebäude aus den Daten: ein langer Name ohne Leerzeichen bricht um
                <p id={networkHintId} className="tnum text-meta text-ink-2 wrap-anywhere">
                  {leadHint(lead, now, times.day, day.opening, room.data.buildingName)}
                </p>
              )}
            </div>
          )}
        </fieldset>

        {/* Vorschau: wie auf den Zeichenflächen die Auswahl gestrichelt in MCI-Blau, die Zeit als
          Schild, dazu frei oder belegt mit Zeichen und Wort. Vorgelesen wird sie über die
          Live-Region darunter, ein Satz auf einmal. */}
        <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5">
          {result.kind === 'free' && (
            <>
              <span
                aria-hidden="true"
                className="h-3 w-7 shrink-0 rounded-block border border-dashed border-accent bg-accent-soft"
              />
              <span className="text-label text-ink-2">Deine Auswahl</span>{' '}
              <span className="schild text-xl">{timeRange(result.start, result.end)}</span>{' '}
              <span className="inline-flex items-center gap-1.5 text-label font-semibold text-free">
                <StatusGlyph glyph="ring" size={12} />
                Frei
              </span>
            </>
          )}
          {result.kind === 'taken' && (
            <>
              <TakenWord result={result} />{' '}
              <span className="tnum text-label text-ink">{takenText(result)}</span>
            </>
          )}
          {result.kind === 'loading' && !room.isError && (
            <span className="text-meta text-ink-2">Belegung wird geladen</span>
          )}
        </div>

        {(result.kind === 'limit' ||
          (result.kind === 'taken' && limited) ||
          submitError?.limit) && (
          <Notice>
            {limitText()}{' '}
            <Link to="/buchungen" onClick={onLeave}>
              Meine Buchungen ansehen
            </Link>
          </Notice>
        )}
        {submitError?.unsure && <Notice>{submitError.text}</Notice>}
        {submitError && !submitError.field && !submitError.limit && !submitError.unsure && (
          <Notice variant="danger">Buchen hat nicht geklappt. {submitError.text}</Notice>
        )}
        {room.isError && !room.data && (
          <Notice variant="danger">
            Die Angaben zum Raum lassen sich gerade nicht laden. {loadErrorText(room.error)}
          </Notice>
        )}
        {timeline.isError && !timeline.data && validDate && (
          <Notice>
            Die Belegung lässt sich gerade nicht laden. Ob die Zeit frei ist, prüft der Server beim
            Buchen.
          </Notice>
        )}

        {showAlternatives && (
          <BookingAlternatives
            ref={alternativesRef}
            source={source}
            times={offered.times}
            otherRooms={offered.otherRooms}
            largerRooms={offered.largerRooms}
            limited={limited}
            durationMinutes={duration ?? 0}
            otherRoomsPath={searchPath(null)}
            largerRoomsPath={searchPath((room.data?.seats ?? 0) + 1)}
            buildingName={room.data?.buildingName}
            onAdopt={adopt}
            onSwitchRoom={switchRoom}
            onLeave={onLeave}
            onGone={say}
          />
        )}

        {/* Bestätigen: was nach dem Buchen gilt */}
        <p className="text-meta text-ink-2">{confirmText(room.data)}</p>

        <p role="status" className="sr-only">
          {liveText}
        </p>
      </form>

      {/* Über dem Buchungsdialog, der Fokus kommt danach auf „Ändern“ zurück. Außerhalb des <form>:
        React reicht Ereignisse durch Portale weiter, „Übernehmen“ hätte sonst auch gebucht */}
      <LocationSheet
        nested
        open={locationOpen}
        onClose={() => setLocationOpen(false)}
        onChosen={locationChosen}
        onClosed={() => {
          const text = locationNotice.current;
          locationNotice.current = null;
          if (text) say(text);
        }}
      />
    </>
  );
}
