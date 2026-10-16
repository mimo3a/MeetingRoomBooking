import { useQuery } from '@tanstack/react-query';
import { CloudOff, DoorClosed, Lock } from 'lucide-react';
import { type CSSProperties, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { fetchDisplayRoom } from '@/api/display';
import { Brand, BrandLine } from '@/components/Brand';
import { Clock } from '@/components/Clock';
import { useOwnDocumentTitle } from '@/components/documentTitle';
import { JoinedValues } from '@/components/JoinedValues';
import type { DayTrackBlockKind } from '@/components/ui/DayTrack';
import { DayTrack } from '@/components/ui/DayTrack';
import { dayTrackKindClass } from '@/components/ui/dayTrackKinds';
import { Spinner } from '@/components/ui/Spinner';
import { StatusGlyph, type Glyph } from '@/components/ui/StatusBadge';
import {
  displayNow,
  screenShift,
  toneWord,
  withoutConnection,
  type DisplayDay,
  type DisplayTone,
} from '@/display/displayNow';
import { useWakeLock } from '@/display/useWakeLock';
import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { kindWord, splitRoomName } from '@/timeline/labels';

/** So oft fragt die Anzeige nach, wie die Raumliste (CLAUDE.md: Polling 10–30 s). */
const DISPLAY_POLL_MS = 15_000;
/**
 * Ist der letzte gelungene Abruf älter, gilt die Anzeige als veraltet, auch ohne Fehler (etwa wenn
 * das Gerät die Abrufe im Standby ausgesetzt hat). Vier verpasste Abrufe. Wie lange ein veralteter
 * Stand noch stehen darf, regelt `withoutConnection` (displayNow.ts).
 */
const STALE_AFTER_MS = 4 * DISPLAY_POLL_MS;

/*
 * Größen für den Blick aus drei Metern. Sie wachsen mit der kürzeren Seite des Bildschirms (vmin),
 * damit dasselbe Layout am Tablet hoch und quer ohne Scrollen passt; die Untergrenze in rem wächst
 * mit der Schriftgröße des Browsers, die Obergrenze hält große Bildschirme im Maß.
 */
const scale = {
  // Das längste Wort (Geschlossen) mit Zeichen ist knapp 6 em breit: höchstens 14 vw, damit es
  // auch am Tablet hoch und am Handy in eine Zeile passt
  status: 'text-[length:clamp(2.75rem,min(16vmin,14vw),12rem)]',
  detail: 'text-[length:clamp(2.25rem,7.5vmin,5.5rem)]',
  room: 'text-[length:clamp(3rem,11vmin,8rem)]',
  // Lange Namen eine Stufe kleiner, sonst schieben sie „Heute“ unter den Rand
  roomLong: 'text-[length:clamp(2.25rem,7vmin,5rem)]',
  clock: 'text-[length:clamp(2.5rem,8vmin,6rem)]',
  heading: 'text-[length:clamp(1.5rem,4.5vmin,3rem)]',
  lead: 'text-[length:clamp(1.125rem,3.2vmin,2.25rem)]',
  meta: 'text-[length:clamp(1rem,2.6vmin,1.75rem)]',
  small: 'text-[length:clamp(0.875rem,2.2vmin,1.375rem)]',
};

/** Seitenrand: wie die App am Handy mindestens 16 px, auf großen Bildschirmen mehr. */
const gutter = 'px-[max(1rem,5vmin)]';

/**
 * Die Ampel als Fläche über die ganze Breite. Weißer Text nur auf Grün, Rot und Tinte, auf Gelb
 * steht Tinte (Kontrast in scripts/contrast.mjs, „Türanzeige“). „Unbekannt“ ist keine Ampel: Tinte
 * auf der ruhigen Fläche. Im Kontrastmodus ersetzt das System die Fläche; Zeichen und Wort bleiben,
 * eine Linie trennt die Fläche vom Tag darunter.
 */
const toneClasses: Record<DisplayTone, string> = {
  free: 'bg-free-solid text-on-accent',
  reserved: 'bg-reserved-solid text-ink',
  occupied: 'bg-occupied-solid text-on-accent',
  closed: 'bg-ink text-surface',
  unknown: 'bg-surface-2 text-ink',
};

const toneGlyph: Record<Exclude<DisplayTone, 'closed' | 'unknown'>, Glyph> = {
  free: 'ring',
  reserved: 'half',
  occupied: 'full',
};

/**
 * Zeichen zum Status in der Größe des Worts: Ring, halb, voll; ein Schloss für geschlossen, die
 * durchgestrichene Wolke für unbekannt.
 */
function ToneGlyph({ tone }: { tone: DisplayTone }) {
  if (tone === 'closed') {
    return <Lock className="size-[0.62em] shrink-0" strokeWidth={2.5} aria-hidden />;
  }
  if (tone === 'unknown') {
    return <CloudOff className="size-[0.62em] shrink-0" strokeWidth={2.5} aria-hidden />;
  }
  return <StatusGlyph glyph={toneGlyph[tone]} size={14} className="size-[0.62em]" />;
}

/** Ab dieser Länge steht der Raumname kleiner (`scale.roomLong`) und höchstens zweizeilig. */
const LONG_ROOM_NAME = 24;

/**
 * Raumcode in der Schildstimme, der Name daneben in der Lesestimme (wie auf der Raumseite). Ein
 * langer Name steht kleiner und jeder Teil höchstens auf zwei Zeilen: An der Tür scrollt niemand,
 * und „Heute“ muss sichtbar bleiben. Der volle Name steht für Screenreader in der Überschrift.
 */
function RoomName({ name }: { name: string }) {
  const { code, label } = splitRoomName(name);
  // Zeilenhöhe über 1: `line-clamp` schneidet am Rand der Zeilen, sonst fehlten die Unterlängen
  const clamp = name.length > LONG_ROOM_NAME && 'line-clamp-2 leading-[1.15]';
  if (!code) return <span className={cn(clamp)}>{name}</span>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-[0.3em] gap-y-[0.1em]">
      <span className={cn('min-w-0 wrap-anywhere', clamp)}>{code}</span>
      {label && (
        <span
          className={cn(
            'min-w-0 text-[0.42em] font-medium font-stretch-normal',
            clamp && 'line-clamp-2 leading-[1.25]',
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
}

/** „07“, „13“; das Ende eines Tages, der bis Mitternacht offen ist, heißt „24“. */
function hourLabel(hour: number): string {
  return String(hour).padStart(2, '0');
}

/**
 * Der Tag als Leiste mit Stunden darunter. Die Leiste ist ein Bild zum Status; Status und nächste
 * Buchung stehen darüber als Text, die Legende darunter (Regel von `DayTrack`).
 */
function DisplayDayTrack({ day }: { day: DisplayDay }) {
  const span = day.dayEnd - day.dayStart;
  const hours: number[] = [];
  for (let minutes = day.dayStart; minutes <= day.dayEnd; minutes += 60) hours.push(minutes / 60);
  const last = hours.length - 1;

  return (
    <div className="flex flex-col gap-[1.2vmin]">
      <DayTrack
        role="group"
        aria-label="Belegung heute"
        blocks={day.blocks}
        now={day.now}
        dayStart={day.dayStart}
        dayEnd={day.dayEnd}
        style={{ height: 'clamp(2.5rem, 7vmin, 4.5rem)' }}
      />
      <div aria-hidden="true" className={cn('relative h-[1.25em] tnum text-ink-2', scale.small)}>
        {hours.map((hour, index) => (
          <span
            key={hour}
            className={cn(
              // Die erste Zahl steht rechts vom Strich, die letzte links davon, alle übrigen mittig
              'absolute top-0 leading-none',
              index > 0 && (index === last ? '-translate-x-full' : '-translate-x-1/2'),
              // Bis 767 px nur jede zweite Stunde, sonst stoßen die Zahlen aneinander
              index % 2 === 1 && 'max-md:hidden',
            )}
            style={{ left: `${((hour * 60 - day.dayStart) / span) * 100}%` }}
          >
            {hourLabel(hour)}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Legende der Tagesleiste: nur die Arten, die heute vorkommen, dazu die Jetzt-Linie, solange sie zu
 * sehen ist (nach Schluss liegt sie nicht mehr auf der Leiste).
 */
function DisplayLegend({ kinds, showNow }: { kinds: DayTrackBlockKind[]; showNow: boolean }) {
  if (kinds.length === 0 && !showNow) return null;
  return (
    <ul
      aria-label="Legende"
      className={cn('flex flex-wrap gap-x-[3vmin] gap-y-1.5 text-ink-2', scale.small)}
    >
      {kinds.map((kind) => (
        <li key={kind} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'inline-block h-[0.9em] w-[1.6em] rounded-block forced-color-adjust-none',
              dayTrackKindClass[kind],
            )}
          />
          {kindWord[kind]}
        </li>
      ))}
      {showNow && (
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[1.1em] w-0.5 bg-accent forced-color-adjust-none"
          />
          Jetzt
        </li>
      )}
    </ul>
  );
}

/**
 * Ganzer Bildschirm für alles außer der Anzeige selbst: Laden, unbekannter Raum, keine Verbindung.
 * Weißer Grund, Marke oben, die Nachricht groß, linksbündig und in der Höhe mittig.
 */
function DisplayMessage({
  icon,
  title,
  text,
  role,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  role: 'status' | 'alert';
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <BrandLine />
      <main
        id="main"
        tabIndex={-1}
        className={cn(
          'flex flex-1 flex-col gap-[6vmin] py-[max(1.5rem,5vmin)] outline-none',
          gutter,
        )}
      >
        <Brand />
        <div role={role} className="my-auto flex flex-col items-start gap-[2.5vmin]">
          <span aria-hidden="true" className="text-ink-2 [&_svg]:size-[clamp(2.5rem,8vmin,4.5rem)]">
            {icon}
          </span>
          <h1 className="text-[length:clamp(2rem,6vmin,3.5rem)] leading-tight font-semibold">
            {title}
          </h1>
          {text && <p className={cn('max-w-[40ch] text-ink-2', scale.lead)}>{text}</p>}
        </div>
      </main>
    </div>
  );
}

/** Raumnummer aus dem Pfad: nur eine positive ganze Zahl, sonst `null` (auch bei `/display/12/x`). */
function roomIdFrom(path: string | undefined): number | null {
  const value = (path ?? '').replace(/\/$/, '');
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Türanzeige (`/display/{roomId}`): ein Tablet an der Tür zeigt den Raum, seinen Status als Ampel
 * über die ganze Breite, bis wann er gilt, die nächste Buchung und den Tag. Ohne Anmeldung und
 * ohne Personendaten (eigener Endpunkt), außerhalb des Rahmens der App. Fragt alle 15 Sekunden
 * nach, dazu beim Zurückkommen und wenn das Netz wieder da ist, im Hintergrund nicht. Scheitert
 * eine Aktualisierung, bleibt der letzte Stand mit Hinweis stehen, solange er stimmen kann; danach
 * heißt es „Unbekannt“.
 */
export function DisplayPage() {
  const params = useParams();
  const id = roomIdFrom(params['*']);
  const now = useMinuteClock();
  useWakeLock();

  const room = useQuery({
    queryKey: ['display', id],
    queryFn: () => fetchDisplayRoom(id!),
    enabled: id !== null,
    refetchInterval: DISPLAY_POLL_MS,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    // Auch ohne Netz anfragen: Scheitert es, steht der Hinweis da, statt dass die Abfrage still wartet
    networkMode: 'always',
    // Unbekannter Raum: sofort sagen, nicht wiederholen. Sonst einmal nachfassen wie überall
    retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 1,
  });

  const roomName = room.data?.roomName;
  const updatedAt = room.dataUpdatedAt;
  // Der Rahmen der App (RouteAnnouncer) setzt den Titel; ohne Raum heißt er „Türanzeige“
  useOwnDocumentTitle(roomName ? `Türanzeige ${roomName}` : undefined);

  const missing = id === null || (room.error instanceof ApiError && room.error.status === 404);
  if (missing) {
    return (
      <DisplayMessage
        role="alert"
        icon={<DoorClosed />}
        title="Diesen Raum gibt es nicht"
        text="Die Adresse dieser Türanzeige passt zu keinem aktiven Raum. Prüfe die Nummer am Ende der Adresse."
      />
    );
  }
  if (room.isPending) {
    return <DisplayMessage role="status" icon={<Spinner size={40} />} title="Türanzeige lädt" />;
  }
  if (!room.data) {
    // Antwortet der Server mit einem Fehler, ist die Verbindung da; sonst fehlt sie
    const answered = room.error instanceof ApiError;
    return (
      <DisplayMessage
        role="alert"
        icon={<CloudOff />}
        title={answered ? 'Der Server antwortet gerade nicht' : 'Keine Verbindung zum Server'}
        text="Die Türanzeige versucht es alle 15 Sekunden erneut."
      />
    );
  }

  const data = room.data;
  const stale = room.isRefetchError || now.getTime() - updatedAt > STALE_AFTER_MS;
  const view = stale
    ? withoutConnection(displayNow(data, now), new Date(updatedAt), now)
    : displayNow(data, now);
  const unknown = view.tone === 'unknown';
  const shift = screenShift(now);

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <BrandLine />
      {/* 2 px Weiß zwischen Markenlinie und Ampel: direkt auf Gelb verschwamm das Orange zu einem
          schmutzigen Rand, auf Grün und Rot wirkte es wie ein Farbsaum statt wie die Marke */}
      <div aria-hidden="true" className="h-0.5 shrink-0 bg-surface" />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col outline-none"
        // Die Flächen bleiben stehen, nur ihr Inhalt rückt (screenShift): kein Rand wird sichtbar
        style={{ '--display-shift': `${shift.x}px ${shift.y}px` } as CSSProperties}
      >
        <section
          aria-labelledby="display-room"
          data-tone={view.tone}
          className={cn(
            'flex flex-1 flex-col gap-[5vmin] pt-[max(1rem,4vmin)] pb-[max(1.25rem,5vmin)]',
            'forced-colors:border-b-4 [&>*]:[translate:var(--display-shift)]',
            gutter,
            toneClasses[view.tone],
          )}
        >
          <div className="flex items-start justify-between gap-x-[4vmin]">
            {/* Lange Namen ohne Leerzeichen brechen um, statt seitlich hinauszuragen */}
            <div className="flex min-w-0 flex-col gap-[1.5vmin] wrap-anywhere">
              <p className={cn('line-clamp-2 font-medium', scale.meta)}>
                <JoinedValues values={[data.buildingName, data.floorName]} />
              </p>
              {/* Im Kontrastmodus hinterlegt der Browser Text deckend; bei Zeilenhöhe 1 lägen die
                  Hinterlegungen übereinander */}
              <h1
                id="display-room"
                className={cn(
                  'schild wrap-anywhere forced-colors:leading-[1.2]',
                  data.roomName.length > LONG_ROOM_NAME ? scale.roomLong : scale.room,
                )}
              >
                <span className="sr-only">{data.roomName}</span>
                <span aria-hidden="true">
                  <RoomName name={data.roomName} />
                </span>
              </h1>
            </div>
            <Clock className={cn('shrink-0', scale.clock)} />
          </div>

          {/* Live-Region: Wechselt der Status beim Nachfragen, hören Screenreader es */}
          <div role="status" className="my-auto flex flex-col gap-[1.5vmin]">
            <p className={cn('schild flex items-center gap-[0.2em]', scale.status)}>
              <ToneGlyph tone={view.tone} />
              {toneWord[view.tone]}
            </p>
            {view.detail && <p className={cn('schild', scale.detail)}>{view.detail}</p>}
            {view.hint && <p className={cn('max-w-[40ch] font-medium', scale.lead)}>{view.hint}</p>}
            {stale && !unknown && (
              <p className={cn('flex items-center gap-[0.4em] font-semibold', scale.lead)}>
                <CloudOff className="size-[1em] shrink-0" aria-hidden />
                Stand {timeFormat.format(updatedAt)}, keine Verbindung
              </p>
            )}
          </div>
        </section>
        {/* Gelb trägt in der App immer die Schraffur; hier als Band unter der Fläche, ohne Text darauf */}
        {view.tone === 'reserved' && (
          <div aria-hidden="true" className="hatch h-[max(0.5rem,1.5vmin)] shrink-0" />
        )}

        <section
          aria-labelledby="display-today"
          className={cn(
            'flex flex-col gap-[2vmin] pt-[max(1rem,3vmin)] pb-[max(1rem,3vmin,var(--safe-bottom))]',
            '[&>*]:[translate:var(--display-shift)]',
            gutter,
          )}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-[4vmin] gap-y-2">
            <h2 id="display-today" className={cn('schild', scale.heading)}>
              Heute
            </h2>
            {/* Ohne Verbindung ist auch die nächste Buchung nicht sicher: dann steht hier nichts.
                Heute geschlossen und nichts geplant: dann auch nicht „Keine weiteren Buchungen“,
                darunter steht schon „Heute geschlossen.“ */}
            {!unknown && (view.next || view.day) && (
              <p className={scale.lead}>
                {view.next ? (
                  <>
                    Nächste Buchung {view.next.day && `${view.next.day} `}
                    <span className="schild">{view.next.range}</span>
                  </>
                ) : (
                  'Keine weiteren Buchungen'
                )}
              </p>
            )}
          </div>
          {view.day ? (
            <DisplayDayTrack day={view.day} />
          ) : (
            <p className={cn('text-ink-2', scale.lead)}>
              {unknown ? 'Die Belegung ist gerade nicht bekannt.' : 'Heute geschlossen.'}
            </p>
          )}
          {/* Legende und Marke teilen sich eine Zeile: am Tablet quer zählt jede Zeile */}
          <div className="flex flex-wrap items-center justify-between gap-x-[4vmin] gap-y-3">
            {view.day && (
              <DisplayLegend
                kinds={view.day.kinds}
                showNow={view.day.now >= view.day.dayStart && view.day.now <= view.day.dayEnd}
              />
            )}
            <Brand className="ml-auto" />
          </div>
        </section>
      </main>
    </div>
  );
}
