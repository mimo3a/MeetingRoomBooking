import { useQuery } from '@tanstack/react-query';
import { CloudOff, DoorClosed } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useContext, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { AuthContext } from '@/auth/useAuth';
import { fetchBuildings, fetchRoom } from '@/api/rooms';
import { fetchRoomTimeline } from '@/api/timeline';
import { effectiveNetworkChoice, networkBuildingIdFor, useNetworkChoice } from '@/booking/network';
import { leadTime, proposedStart } from '@/booking/rules';
import { useOwnDocumentTitle } from '@/components/documentTitle';
import { JoinedValues } from '@/components/JoinedValues';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { isoDate } from '@/lib/zone';
import { loadErrorText } from '@/lib/loadError';
import { weekHours } from '@/rooms/openingHours';
import { RoomBookPanel } from '@/rooms/RoomBookPanel';
import { floorLabel } from '@/rooms/roomFacts';
import { RoomFactList, RoomInfo } from '@/rooms/RoomInfo';
import { cameFromRoomsList, roomsListPath } from '@/rooms/roomFilters';
import { RoomStatusNow } from '@/rooms/RoomStatusNow';
import { roomDayRows } from '@/timeline/fromApi';
import { splitRoomName } from '@/timeline/labels';
import { RoomSchedule } from '@/timeline/RoomSchedule';
import { roomNow } from '@/timeline/roomNow';

/** Status und Belegung ab heute so oft wie die Raumliste (CLAUDE.md: Polling 10–30 s). */
const POLL_INTERVAL_MS = 15_000;
/**
 * Belegung ab heute für sieben Tage: heute für Status und „Jetzt buchen“, die Tage danach für die
 * nächste freie Zeit, wenn heute nichts mehr frei ist, und für die nächste Öffnung.
 */
const AHEAD_DAYS = 7;
/** Gebäude (mit Öffnungszeiten) ändern sich selten; derselbe Cache wie auf der Raumliste. */
const MASTER_DATA_STALE_MS = 5 * 60_000;
/** Titel, solange der Raum nicht geladen ist; wie in der Titeltabelle (`navigation.ts`). */
const FALLBACK_TITLE = 'Raumdetails';

/** Ab dieser Länge steht ein Raumcode eine Stufe kleiner, sonst füllt er am Handy den Bildschirm. */
const LONG_CODE = 12;

/** Raumcode groß in der Schildstimme, der Name daneben in der Lesestimme (Zeichenfläche „Raum“). */
function RoomHeading({ name }: { name: string }) {
  const { code, label } = splitRoomName(name);
  if (!code) return <>{name}</>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 md:gap-x-4">
      {/* min-w-0 und wrap-anywhere: Ein Code ohne Leerzeichen („H4.17-Hörsaalvorbereitungsraum“)
          ist sonst als Flex-Element so breit wie das ganze Wort und schiebt die Seite seitlich */}
      <span
        className={cn('min-w-0 wrap-anywhere', code.length > LONG_CODE && 'text-4xl md:text-5xl')}
      >
        {code}
      </span>
      {label && (
        <span className="min-w-0 text-xl leading-none font-medium font-stretch-normal wrap-anywhere hyphens-auto md:text-2xl">
          {label}
        </span>
      )}
    </span>
  );
}

/** Platzhalter in der Form von Titel und Angaben, solange der Raum zum ersten Mal lädt. */
function LoadingRoom({ back }: { back: { to: string; label: string; viaHistory: boolean } }) {
  return (
    <>
      <PageTitle
        id="room-heading"
        title={FALLBACK_TITLE}
        back={back}
        showOnPhone
        heading={
          <span className="inline-block h-[0.85em] w-56 max-w-full animate-pulse-soft rounded-control bg-line align-bottom" />
        }
      />
      <p role="status" className="sr-only">
        Raum wird geladen
      </p>
      <div aria-hidden="true" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 border-t border-line py-3 pr-4">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-5 w-24" />
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Raumdetails (`/raeume/:roomId`): Raumcode als großes Schild, der Status jetzt mit Zeiten, die
 * Angaben des Raums, darunter die Woche ab heute als Timeline mit „Jetzt buchen“ und „Zeit wählen“
 * daneben, dann Zugang mit Erklärung, Öffnungszeiten und weitere Angaben. „Zurück zur Raumliste“ führt zu den Filtern, von denen man kam
 * (Router-State der Raumkarte); Zurück im Browser behält sie ohnehin, sie stehen in der URL.
 */
export function RoomDetailPage() {
  const { roomId } = useParams();
  const { state: routerState } = useLocation();
  const back = {
    to: roomsListPath(routerState),
    label: 'Zurück zur Raumliste',
    viaHistory: cameFromRoomsList(routerState),
  };
  const id = Number(roomId);
  const valid = Number.isInteger(id) && id > 0;
  const now = useMinuteClock();
  const todayIso = isoDate(now);
  const reduceMotion = useReducedMotion();
  const scheduleHeading = useRef<HTMLHeadingElement>(null);
  const scheduleArea = useRef<HTMLDivElement>(null);
  // Nur Admins richten Tablets an der Tür ein. Ohne AuthProvider (Tests der Seite allein) kein Admin
  const isAdmin = useContext(AuthContext)?.user?.role === 'ADMIN';
  // Simuliertes MCI-Netz (Wahl im Buchungsdialog, ohne Wahl „nicht im MCI-Netz“): bestimmt den
  // Vorlauf von „Jetzt buchen“
  const [network] = useNetworkChoice();

  const room = useQuery({
    queryKey: ['room', id],
    queryFn: () => fetchRoom(id),
    enabled: valid,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });
  const buildings = useQuery({
    queryKey: ['buildings'],
    queryFn: fetchBuildings,
    staleTime: MASTER_DATA_STALE_MS,
    enabled: valid,
  });
  // Derselbe Schlüssel wie die erste Woche des Zeitplans (sieben Tage ab heute): eine Abfrage für
  // beide. Lädt neben dem Raum statt danach; gibt es den Raum nicht, zählt nur dessen 404.
  const ahead = useQuery({
    queryKey: ['timeline', 'room', id, todayIso, AHEAD_DAYS],
    queryFn: () => fetchRoomTimeline(id, todayIso, AHEAD_DAYS),
    enabled: valid,
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: 'always',
  });

  // Die Titeltabelle kennt nur „Raumdetails“; Tab, Verlauf und Lesezeichen sollen den Raum nennen
  const roomName = room.data?.name;
  useOwnDocumentTitle(roomName);

  const missing = room.error instanceof ApiError && room.error.status === 404;

  if (!valid || missing) {
    return (
      <section aria-labelledby="room-heading">
        <PageTitle id="room-heading" title={FALLBACK_TITLE} />
        <EmptyState
          icon={<DoorClosed className="size-6" />}
          title="Diesen Raum gibt es nicht"
          description={
            missing
              ? 'Vielleicht wurde er entfernt, oder du darfst ihn nicht buchen.'
              : 'Der Link ist unvollständig. Wähle den Raum in der Raumliste.'
          }
          action={
            <Button variant="secondary" asChild>
              <Link to={back.to}>Zur Raumliste</Link>
            </Button>
          }
        />
      </section>
    );
  }

  if (room.isPending) {
    return (
      <section aria-labelledby="room-heading" aria-busy="true">
        <LoadingRoom back={back} />
      </section>
    );
  }

  if (!room.data) {
    return (
      <section aria-labelledby="room-heading">
        <PageTitle id="room-heading" title={FALLBACK_TITLE} back={back} />
        <EmptyState
          icon={<CloudOff className="size-6" />}
          title="Raum konnte nicht geladen werden"
          description={loadErrorText(room.error)}
          action={
            <Button variant="secondary" onClick={() => room.refetch()}>
              Erneut laden
            </Button>
          }
        />
      </section>
    );
  }

  const data = room.data;
  const building = buildings.data?.find((candidate) => candidate.id === data.buildingId);
  const week = building ? weekHours(data.openingHours, building.openingHours) : null;
  const weekState = week ? 'ready' : buildings.isPending ? 'pending' : 'error';
  const [today = null, ...later] = ahead.data ? roomDayRows(ahead.data, todayIso, AHEAD_DAYS) : [];
  // Ein gespeichertes Gebäude, das es nicht mehr gibt, zählt wie „nicht im MCI-Netz“ (wie im Dialog)
  const lead = leadTime(
    data,
    networkBuildingIdFor(effectiveNetworkChoice(network, buildings.data)),
  );
  const state = today ? roomNow(today, now, later, proposedStart(now, lead)) : null;
  const todayState = today ? 'ready' : ahead.isError ? 'error' : 'pending';

  // „Zeit wählen“: zum Wochenplan scrollen und den Fokus auf seine Überschrift setzen, damit
  // Tastatur und Screenreader dort weitermachen, wo man eine Zeit wählt
  function chooseTime() {
    const target = scheduleHeading.current ?? scheduleArea.current;
    target?.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    scheduleHeading.current?.focus({ preventScroll: true });
  }

  return (
    // Gebäude- und Raumnamen stehen in mehreren Sätzen (Öffnungszeiten, Zugang): lange brechen um
    <section
      aria-labelledby="room-heading"
      className="flex flex-col gap-8 pb-4 wrap-anywhere md:gap-10"
    >
      <div>
        <PageTitle
          id="room-heading"
          title={data.name}
          heading={<RoomHeading name={data.name} />}
          showOnPhone
          back={back}
          context={
            <JoinedValues
              values={[
                data.buildingName,
                floorLabel(data.floorLevel, data.floorName),
                building?.address,
              ]}
            />
          }
          aside={<RoomStatusNow status={data.status} state={state} now={now} />}
        />
        {room.isError && (
          <p role="alert" className="mb-3 text-sm text-ink-2">
            Aktualisierung fehlgeschlagen. Die Seite zeigt den letzten bekannten Stand.
          </p>
        )}
        <RoomFactList room={data} />
      </div>

      {/* Plan und Buchen gehören zusammen (Zeichenfläche „Raum“): ab 1024 px der Plan links, „Buchen“
          rechts daneben; am Handy und Tablet steht „Buchen“ davor (es trägt die Hauptaktion). Die
          übrigen Angaben folgen darunter. */}
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <RoomBookPanel
          className="lg:col-start-2 lg:row-start-1 lg:self-start"
          room={data}
          state={state}
          todayState={todayState}
          onRetryToday={() => ahead.refetch()}
          now={now}
          lead={lead}
          onChooseTime={chooseTime}
        />
        {/* Die Seite selbst lädt schon nach (App.tsx); die Timeline kommt im selben Schritt mit,
            so hat „Zeit wählen“ sofort ein Ziel. Anderer Raum, neue Timeline: Zeitraum und Woche
            beginnen wieder bei heute. */}
        <div ref={scheduleArea} className="min-w-0 lg:col-start-1 lg:row-start-1">
          <RoomSchedule
            key={id}
            roomId={id}
            headingRef={scheduleHeading}
            lead={lead}
            buildingName={data.buildingName}
          />
        </div>
      </div>

      <RoomInfo
        room={data}
        week={week}
        weekState={weekState}
        onRetryWeek={() => buildings.refetch()}
        now={now}
      />

      {/* Die Türanzeige läuft ohne Anmeldung und ohne Rahmen der App, deshalb in einem neuen Tab */}
      {isAdmin && (
        <p className="text-label text-ink-2">
          Für ein Tablet an der Tür:{' '}
          <a href={`/display/${id}`} target="_blank" rel="noreferrer">
            Türanzeige öffnen (neuer Tab)
          </a>
        </p>
      )}
    </section>
  );
}
