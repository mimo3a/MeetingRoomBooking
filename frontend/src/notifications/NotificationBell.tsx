import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { Bell, BellOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NOTIFICATION_POLL_MS,
  fetchNotifications,
  markNotificationsRead,
  notificationKeys,
  type AppNotification,
  type NotificationList,
} from '@/api/notifications';
import { useAuth } from '@/auth/useAuth';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { loadErrorText } from '@/lib/loadError';
import {
  arrivalText,
  badgeText,
  bellLabel,
  notificationTime,
} from '@/notifications/notificationText';
import { usePushController } from '@/notifications/push';
import { appPath } from '@/notifications/pushMessage';
import { PushSettings } from '@/notifications/PushSettings';

/**
 * Glocke im Header (INT-34): Zahl der ungelesenen Benachrichtigungen, ein Klick öffnet die Liste.
 * Dieselben Einträge wie die Push-Nachrichten (`GET /notifications`), auch ohne Push. Abgefragt im
 * Takt der übrigen Live-Daten, beim Zurückkehren in die App und wenn der Service Worker einen Push
 * meldet (`ServiceWorkerBridge`). Prüft nach dem Anmelden auch die Erinnerungen dieses Geräts
 * (`push.sync`), damit Liste, Buchungsdialog und iPhone-Hinweis denselben Stand sehen.
 */
export function NotificationBell() {
  const { user } = useAuth();
  const controller = usePushController();
  const queryClient = useQueryClient();
  const userId = user?.id;

  useEffect(() => {
    if (userId !== undefined) void controller.sync(userId);
  }, [controller, userId]);

  const query = useQuery({
    queryKey: notificationKeys.list(),
    queryFn: fetchNotifications,
    refetchInterval: NOTIFICATION_POLL_MS,
  });
  const unread = query.data?.unreadCount ?? 0;

  // Neue Einträge beim Polling höflich ansagen; verglichen wird mit dem zuletzt gesehenen Stand.
  // Jede Ansage zählt hoch: Bei gleichem Text (zweimal „Buchung freigegeben“) hängt ein
  // geschütztes Leerzeichen an oder fällt weg, sonst bliebe die Live-Region gleich und stumm
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 });
  const [seen, setSeen] = useState<NotificationList | undefined>(undefined);
  if (query.data !== seen) {
    setSeen(query.data);
    const text = query.data ? arrivalText(seen, query.data) : '';
    if (text) setAnnouncement({ text, count: announcement.count + 1 });
  }

  const markRead = useMutation({
    mutationFn: markNotificationsRead,
    // Eine Abfrage, die vor dem Markieren losging, brächte die alte Zahl zurück: verwerfen
    onMutate: () => queryClient.cancelQueries({ queryKey: notificationKeys.list() }),
    onSuccess: () =>
      queryClient.setQueryData<NotificationList>(notificationKeys.list(), (old) =>
        old ? { unreadCount: 0, items: old.items.map((item) => ({ ...item, read: true })) } : old,
      ),
  });

  // Was beim Öffnen ungelesen war, bleibt als „Neu“ markiert, bis die Liste zu ist
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());
  const markAllRead = () => {
    if ((query.data?.unreadCount ?? 0) > 0 && !markRead.isPending) markRead.mutate();
  };
  const openList = () => {
    setFresh(new Set(query.data?.items.filter((item) => !item.read).map((item) => item.id)));
    setOpen(true);
    void controller.retry();
    markAllRead();
  };
  const changeOpen = (next: boolean) => {
    // Was beim Offensein dazukam, ist jetzt auch gesehen
    if (!next) markAllRead();
    setOpen(next);
  };

  return (
    <>
      <Button
        variant="ghost"
        iconOnly
        aria-label={bellLabel(unread)}
        aria-haspopup="dialog"
        onClick={openList}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden="true"
            // Blau wie alles, was einem selbst gehört; eckig wie jedes Bedienelement (rund ist
            // nur das Statuszeichen). Im Kontrastmodus trägt ein Rahmen die Form
            className="tnum absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-control bg-accent px-1 text-xs leading-none font-semibold text-on-accent forced-colors:border"
          >
            {badgeText(unread)}
          </span>
        )}
      </Button>
      <p role="status" className="sr-only">
        {announcement.text}
        {announcement.count % 2 === 1 ? ' ' : ''}
      </p>
      <NotificationSheet open={open} onOpenChange={changeOpen} query={query} fresh={fresh} />
    </>
  );
}

interface NotificationSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: UseQueryResult<NotificationList>;
  fresh: ReadonlySet<number>;
}

/** Liste der Benachrichtigungen im Sheet: oben die Erinnerungen dieses Geräts, darunter die Einträge. */
function NotificationSheet({ open, onOpenChange, query, fresh }: NotificationSheetProps) {
  // Nach einem Tipp auf einen Eintrag steht der Fokus auf der neuen Seite, nicht auf der Glocke
  const navigated = useRef(false);
  const now = new Date();

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Benachrichtigungen"
      onCloseAutoFocus={(event) => {
        if (!navigated.current) return;
        navigated.current = false;
        event.preventDefault();
        document.getElementById('main')?.focus({ preventScroll: true });
      }}
    >
      <PushSettings />
      <div className="border-t border-line pt-2">
        {query.data ? (
          query.data.items.length > 0 ? (
            <ul aria-label="Benachrichtigungen" className="flex flex-col">
              {query.data.items.map((item) => (
                <li key={item.id} className="border-b border-line last:border-b-0">
                  <NotificationRow
                    item={item}
                    isNew={!item.read || fresh.has(item.id)}
                    now={now}
                    onOpen={() => {
                      navigated.current = true;
                      onOpenChange(false);
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<BellOff className="size-6" />}
              title="Keine Benachrichtigungen"
              description="Hier stehen Erinnerungen an den Check-in und Hinweise zu deinen Buchungen, sobald es welche gibt."
              headingLevel={3}
              className="py-6"
            />
          )
        ) : query.isError ? (
          <div className="flex flex-col items-start gap-3 py-4">
            <Notice variant="danger" role="alert">
              {loadErrorText(query.error)}
            </Notice>
            <Button
              variant="secondary"
              size="sm"
              loading={query.isFetching}
              loadingLabel="Wird geladen"
              onClick={() => void query.refetch()}
            >
              Erneut laden
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}

function NotificationRow({
  item,
  isNew,
  now,
  onOpen,
}: {
  item: AppNotification;
  isNew: boolean;
  now: Date;
  onOpen: () => void;
}) {
  const content = (
    <>
      <span className={cn('block wrap-anywhere text-ink', isNew ? 'font-semibold' : 'font-medium')}>
        {item.title}
      </span>
      {item.body && (
        <span className="mt-0.5 block text-sm wrap-anywhere text-ink-2">{item.body}</span>
      )}
      <span className="tnum mt-1 block text-meta text-ink-2">
        {isNew && <span className="font-semibold text-accent">Neu, </span>}
        {notificationTime(item.createdAt, now)}
      </span>
    </>
  );
  if (!item.url) return <div className="py-3">{content}</div>;
  return (
    <Link
      to={appPath(item.url)}
      onClick={onOpen}
      // Die ganze Zeile ist das Ziel (mit Klasse ohne Unterstreichung, index.css)
      className="pressable -mx-2 block rounded-control px-2 py-3 hover:bg-surface-2 active:bg-surface-2"
    >
      {content}
    </Link>
  );
}
