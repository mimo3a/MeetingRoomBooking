import { CalendarClock, CalendarX, CloudOff, History } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { MyBooking } from '@/api/bookings';
import { BookingActionDialog } from '@/booking/BookingActionDialog';
import { CalendarSubscription } from '@/booking/CalendarSubscription';
import { dayPhrase, groupByPhase, type BookingPhase } from '@/booking/bookingState';
import {
  BookingRowSkeleton,
  CurrentBookingCard,
  MyBookingRow,
  type OnBookingAction,
} from '@/booking/MyBookingItems';
import { ReleasedNotices } from '@/booking/CheckIn';
import { SeriesRuleNotice } from '@/booking/SeriesBadge';
import { followingOccurrences } from '@/booking/series';
import { useBookingActions } from '@/booking/useBookingActions';
import { useCheckIn } from '@/booking/useCheckIn';
import { useReleasedNotices } from '@/booking/useReleasedNotices';
import { PageTitle, Today } from '@/components/PageTitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { tabIds } from '@/components/ui/tabIds';
import { loadErrorText } from '@/lib/loadError';
import { timeFormat } from '@/lib/time';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { PAST_DAYS, useMyBookings } from '@/booking/useMyBookings';

type TabId = 'aktuell' | 'kommend' | 'vergangen';

const ID_BASE = 'my-bookings';

const tabs: { id: TabId; phase: BookingPhase; label: string; heading: string }[] = [
  { id: 'aktuell', phase: 'current', label: 'Aktuell', heading: 'Aktuelle Buchungen' },
  { id: 'kommend', phase: 'upcoming', label: 'Kommend', heading: 'Kommende Buchungen' },
  { id: 'vergangen', phase: 'past', label: 'Vergangen', heading: 'Vergangene Buchungen' },
];

function parseTab(value: string | null): TabId | null {
  return tabs.some((tab) => tab.id === value) ? (value as TabId) : null;
}

/** Ohne Wahl in der Adresse: was gerade läuft, sonst was als Nächstes kommt. */
function firstUsefulTab(groups: Record<BookingPhase, MyBooking[]>): TabId {
  if (groups.current.length > 0) return 'aktuell';
  if (groups.upcoming.length > 0) return 'kommend';
  return 'aktuell';
}

/** „Raum suchen“: der Weg aus jedem leeren Reiter zur Raumliste. */
function FindRoom() {
  return (
    <Button variant="secondary" asChild>
      <Link to="/">Raum suchen</Link>
    </Button>
  );
}

/** „heute um 13:00“, „morgen um 09:00“, „am Do., 15. Okt. um 09:00“ */
function startsText(booking: MyBooking, now: Date): string {
  const start = new Date(booking.start);
  return `${dayPhrase(start, now)} um ${timeFormat.format(start)}`;
}

function EmptyTab({ tab, next, now }: { tab: TabId; next?: MyBooking; now: Date }): ReactNode {
  if (tab === 'aktuell') {
    return (
      <EmptyState
        headingLevel={3}
        icon={<CalendarClock className="size-6" />}
        title="Gerade läuft keine Buchung"
        description={
          next
            ? `Deine nächste beginnt ${startsText(next, now)} in ${next.roomName}.`
            : 'Sobald eine Buchung beginnt, steht sie hier mit Zutritt und Check-in.'
        }
        action={<FindRoom />}
      />
    );
  }
  if (tab === 'kommend') {
    return (
      <EmptyState
        headingLevel={3}
        icon={<CalendarX className="size-6" />}
        title="Keine kommenden Buchungen"
        description="Such dir einen freien Raum und buch ihn. Deine Buchung steht dann hier, mit Zutritt und Check-in-Zeit."
        action={<FindRoom />}
      />
    );
  }
  return (
    <EmptyState
      headingLevel={3}
      icon={<History className="size-6" />}
      title="Keine vergangenen Buchungen"
      description={`Hier stehen beendete, stornierte und freigegebene Buchungen der letzten ${PAST_DAYS} Tage.`}
      action={<FindRoom />}
    />
  );
}

/**
 * Meine Buchungen (`/buchungen`, Zeichenflächen „Meine Buchungen“ und „Phone-Buchungen“): eigene
 * Buchungen aus `GET /bookings/me` in drei Reitern. „Aktuell“ (läuft gerade oder Check-in-Fenster
 * offen) als umrandete Fläche mit Zutritt, Check-in und Aktionen, „Kommend“ und „Vergangen“ als
 * Zeilen. Welcher Reiter offen ist, steht in der Adresse (`?ansicht=kommend`); ohne Angabe der erste
 * mit Einträgen. Stornieren und Auschecken fragen nach (`useBookingActions`). Gerechnet wird mit der
 * Uhr der Seite (`bookingState.ts`), weil `/bookings/me` den gespeicherten Status liefert. Unter
 * den Reitern das Kalender-Abo (INT-41, `CalendarSubscription`).
 */
export function MyBookingsPage() {
  const now = useMinuteClock();
  const bookings = useMyBookings(now);
  const groups = useMemo(
    () => (bookings.data ? groupByPhase(bookings.data, now) : null),
    [bookings.data, now],
  );

  const [params, updateParams] = useLatestSearchParams();
  // Der erste nützliche Reiter wird einmal festgelegt, wenn die Liste da ist; sonst spränge die
  // Seite beim Neuladen um, sobald eine Buchung endet
  const [initialTab, setInitialTab] = useState<TabId | null>(null);
  if (initialTab === null && groups) setInitialTab(firstUsefulTab(groups));
  const tab = parseTab(params.get('ansicht')) ?? initialTab ?? 'aktuell';
  const current = tabs.find((candidate) => candidate.id === tab) ?? tabs[0]!;

  function changeTab(id: TabId) {
    updateParams(
      (search) => {
        search.set('ansicht', id);
        return search;
      },
      { replace: true },
    );
  }

  const actions = useBookingActions({
    now,
    // Die Buchung wechselt nach dem Stornieren den Reiter: der Fokus geht auf den offenen Reiter
    fallbackFocus: () => document.getElementById(tabIds(ID_BASE, tab).tab),
  });
  const onAction: OnBookingAction = (action, booking) =>
    actions.ask(action, {
      ...booking,
      accessType: booking.access.type,
      // Termin einer Serie (INT-94): „Diesen und alle folgenden“ zählt die geladenen Termine
      following:
        action === 'cancel'
          ? followingOccurrences(booking, bookings.data ?? [], new Date())
          : undefined,
    });
  const checkIn = useCheckIn();
  const released = useReleasedNotices(bookings.data, now);

  const list = groups?.[current.phase] ?? [];

  return (
    <section aria-labelledby="bookings-heading">
      <PageTitle id="bookings-heading" title="Meine Buchungen" context={<Today />} />
      <Tabs
        label="Buchungen"
        idBase={ID_BASE}
        items={tabs.map(({ id, label, phase }) => ({ id, label, count: groups?.[phase].length }))}
        value={tab}
        onChange={changeTab}
      />
      <ReleasedNotices notices={released.notices} onDismiss={released.dismiss} className="mt-4" />
      {bookings.isError && groups && (
        <p role="alert" className="mt-3 text-sm text-ink-2">
          Aktualisierung fehlgeschlagen. Die Seite zeigt den letzten bekannten Stand.
        </p>
      )}

      <TabPanel idBase={ID_BASE} id={tab} className="pt-6 pb-4 md:pt-8">
        <h2 className="sr-only">{current.heading}</h2>
        {bookings.isPending && (
          <>
            <p role="status" className="sr-only">
              Buchungen werden geladen
            </p>
            <ul className="border-b border-line">
              {Array.from({ length: 3 }, (_, index) => (
                <BookingRowSkeleton key={index} />
              ))}
            </ul>
          </>
        )}

        {!groups && bookings.isError && (
          <EmptyState
            headingLevel={3}
            icon={<CloudOff className="size-6" />}
            title="Buchungen konnten nicht geladen werden"
            description={loadErrorText(bookings.error)}
            action={
              <Button variant="secondary" onClick={() => bookings.refetch()}>
                Erneut laden
              </Button>
            }
          />
        )}

        {groups && list.length === 0 && <EmptyTab tab={tab} next={groups.upcoming[0]} now={now} />}

        {groups && list.length > 0 && tab === 'aktuell' && (
          <ul className="flex flex-col gap-6">
            {list.map((booking) => (
              <CurrentBookingCard
                key={booking.id}
                booking={booking}
                now={now}
                onAction={onAction}
                checkIn={checkIn}
              />
            ))}
          </ul>
        )}

        {groups && list.length > 0 && tab !== 'aktuell' && (
          <>
            {/* Hinweis auf das Auto-Storno (INT-94), sobald eine kommende Buchung zu einer Serie
              gehört: zwei verpasste Check-ins hintereinander stornieren die übrigen Termine */}
            {tab === 'kommend' && list.some((booking) => booking.series) && (
              <SeriesRuleNotice className="mb-4" />
            )}
            {tab === 'vergangen' && (
              <p className="pb-3 text-sm text-ink-2">
                Beendete, stornierte und freigegebene Buchungen der letzten {PAST_DAYS} Tage, die
                letzte zuerst.
              </p>
            )}
            <ul className="border-b border-line">
              {list.map((booking) => (
                <MyBookingRow key={booking.id} booking={booking} now={now} onAction={onAction} />
              ))}
            </ul>
          </>
        )}
      </TabPanel>

      <CalendarSubscription now={now} />

      <BookingActionDialog {...actions.dialog} />
    </section>
  );
}
