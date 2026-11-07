import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CalendarSync, ShieldAlert } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  calendarKeys,
  createCalendarFeed,
  deleteCalendarFeed,
  fetchCalendarFeed,
  webcalUrl,
  type CalendarFeed,
  type CreatedCalendarFeed,
} from '@/api/calendar';
import { dayPhrase } from '@/booking/bookingState';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { loadErrorText } from '@/lib/loadError';
import { timeFormat } from '@/lib/time';

type Confirm = 'renew' | 'revoke';

/** „heute um 10:42“, „am Sa., 7. Nov. um 10:42“ */
function when(value: string, now: Date): string {
  const date = new Date(value);
  return `${dayPhrase(date, now)} um ${timeFormat.format(date)}`;
}

/** Stand des Abos in einem Satz: seit wann, zuletzt abgerufen. */
function statusText(feed: CalendarFeed, now: Date): string {
  const since = feed.createdAt ? `Link erstellt ${when(feed.createdAt, now)}.` : 'Link erstellt.';
  const used = feed.lastUsedAt
    ? `Zuletzt von einer Kalender-App abgerufen ${when(feed.lastUsedAt, now)}.`
    : 'Noch von keiner Kalender-App abgerufen.';
  return `${since} ${used}`;
}

const dialogs: Record<
  Confirm,
  {
    title: string;
    description: string;
    confirm: string;
    keep: string;
    variant: 'primary' | 'danger';
  }
> = {
  renew: {
    title: 'Neuen Link erstellen?',
    description:
      'Der bisherige Link gilt dann sofort nicht mehr. Kalender, in denen er steht, bekommen keine Buchungen mehr; dort trägst du den neuen Link ein.',
    confirm: 'Neuen Link erstellen',
    keep: 'Abbrechen',
    variant: 'primary',
  },
  revoke: {
    title: 'Kalender-Abo beenden?',
    description:
      'Der Link gilt dann sofort nicht mehr, und dein Kalender bekommt keine neuen Buchungen mehr. Termine, die schon dort stehen, bleiben, bis du das Abo im Kalender entfernst.',
    confirm: 'Abo beenden',
    keep: 'Behalten',
    variant: 'danger',
  },
};

/**
 * „Kalender-Abo“ auf „Meine Buchungen“ (INT-41): ein persönlicher Link, über den Outlook, Google
 * und Apple Kalender alle eigenen Buchungen von selbst abholen (`GET /bookings/me.ics?token=…`).
 * Ohne Abo eine Schaltfläche „Link erstellen“. Direkt danach steht der Link in einem nur lesbaren
 * Feld (der Fokus landet dort, der Text ist markiert) mit „Link kopieren“, „In Kalender-App
 * öffnen“ (`webcal:`), dem Hinweis, ihn nicht weiterzugeben, und kurz, wo man ihn in Google,
 * Outlook und Apple einträgt. Das Backend speichert nur einen Hash: Nach dem Neuladen gibt es den
 * Link nicht mehr, nur „Neuen Link erstellen“ (der alte gilt dann nicht mehr) und „Abo beenden“,
 * beides mit Rückfrage, weil es Kalender trennt, in denen der Link steht. Was passiert ist, sagt
 * eine höfliche Live-Region; Fehler stehen als Hinweis da, im Dialog im Dialog.
 */
export function CalendarSubscription({ now }: { now: Date }) {
  const headingId = useId();
  const client = useQueryClient();
  const feed = useQuery({ queryKey: calendarKeys.feed, queryFn: fetchCalendarFeed });
  const [created, setCreated] = useState<CreatedCalendarFeed | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [lastConfirm, setLastConfirm] = useState<Confirm>('renew');
  const [announcement, setAnnouncement] = useState('');
  const [copyText, setCopyText] = useState('');
  const [copyFailed, setCopyFailed] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const createRef = useRef<HTMLButtonElement>(null);
  const renewRef = useRef<HTMLButtonElement>(null);
  const revokeRef = useRef<HTMLButtonElement>(null);
  /** Wohin der Fokus nach dem Schließen des Dialogs geht; ohne Angabe zurück auf den Auslöser. */
  const focusAfterDialog = useRef<(() => HTMLElement | null) | null>(null);

  /**
   * „Link erstellen“ setzt den Fokus ins Feld mit dem neuen Link, sobald es gerendert ist (ein
   * Effekt statt `requestAnimationFrame`: unter Last kam der Frame vor dem Rendern, das Feld fehlte
   * noch). Beim Ersetzen über den Dialog übernimmt das `onCloseAutoFocus`.
   */
  const focusLinkWhenShown = useRef(false);
  useEffect(() => {
    if (!created || !focusLinkWhenShown.current) return;
    focusLinkWhenShown.current = false;
    linkRef.current?.focus();
  }, [created]);

  const create = useMutation({
    mutationFn: createCalendarFeed,
    onSuccess: (result) => {
      setCreated(result);
      setCopyText('');
      client.setQueryData<CalendarFeed>(calendarKeys.feed, {
        active: true,
        createdAt: result.createdAt,
        lastUsedAt: null,
      });
      void client.invalidateQueries({ queryKey: calendarKeys.feed });
      setAnnouncement('Neuer Kalender-Link erstellt. Er steht im Feld „Dein Kalender-Link“.');
    },
  });

  const revoke = useMutation({
    mutationFn: deleteCalendarFeed,
    onSuccess: () => {
      setCreated(null);
      client.setQueryData<CalendarFeed>(calendarKeys.feed, {
        active: false,
        createdAt: null,
        lastUsedAt: null,
      });
      void client.invalidateQueries({ queryKey: calendarKeys.feed });
      setAnnouncement('Kalender-Abo beendet. Der Link gilt nicht mehr.');
    },
  });

  function createFirst() {
    setCreateError(null);
    focusLinkWhenShown.current = true;
    create.mutate(undefined, {
      onError: (error) => {
        focusLinkWhenShown.current = false;
        setCreateError(`Der Link konnte nicht erstellt werden. ${loadErrorText(error)}`);
      },
    });
  }

  function ask(kind: Confirm) {
    setDialogError(null);
    setLastConfirm(kind);
    focusAfterDialog.current = null;
    setConfirm(kind);
  }

  function confirmDialog() {
    if (confirm === 'renew') {
      create.mutate(undefined, {
        onSuccess: () => {
          focusAfterDialog.current = () => linkRef.current;
          setConfirm(null);
        },
        onError: (error) =>
          setDialogError(`Der Link konnte nicht erstellt werden. ${loadErrorText(error)}`),
      });
    } else if (confirm === 'revoke') {
      revoke.mutate(undefined, {
        onSuccess: () => {
          focusAfterDialog.current = () => createRef.current;
          setConfirm(null);
        },
        onError: (error) =>
          setDialogError(`Das Abo konnte nicht beendet werden. ${loadErrorText(error)}`),
      });
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(false);
      setCopyText('Link kopiert. Füge ihn jetzt in deinem Kalender ein.');
    } catch {
      // Ohne Zwischenablage (unsicherer Kontext, verweigert): der Link ist markiert, kopieren geht
      // mit der Tastatur oder dem Menü des Systems
      linkRef.current?.focus();
      linkRef.current?.select();
      setCopyFailed(true);
      setCopyText('Kopieren ging nicht. Der Link im Feld ist markiert, kopiere ihn selbst.');
    }
  }

  const pendingDialog = create.isPending || revoke.isPending;
  const shown = dialogs[confirm ?? lastConfirm];
  const active = feed.data?.active ?? false;

  return (
    <section aria-labelledby={headingId} className="mt-10 md:mt-14">
      {/* Fokusziel, wenn nach dem Dialog keine Schaltfläche mehr da ist */}
      <h2 id={headingId} tabIndex={-1} className="schild text-2xl">
        Kalender-Abo
      </h2>
      <p className="mt-2 max-w-prose text-ink-2">
        Mit einem persönlichen Link zeigt dein Kalender (Outlook, Google, Apple) deine Buchungen von
        selbst: neue kommen dazu, stornierte verschwinden. PIN und Codes stehen nicht im Kalender,
        die siehst du nur hier.
      </p>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      {feed.isPending && (
        <div aria-hidden="true" className="mt-5 flex flex-col gap-3">
          <Skeleton className="h-5 w-72 max-w-full" />
          <Skeleton className="h-9 w-40" />
        </div>
      )}

      {feed.isError && !feed.data && (
        <div className="mt-5 flex flex-col items-start gap-3">
          <Notice variant="danger" role="alert">
            Ob es ein Kalender-Abo gibt, konnte nicht geladen werden. {loadErrorText(feed.error)}
          </Notice>
          <Button variant="secondary" size="sm" onClick={() => void feed.refetch()}>
            Erneut laden
          </Button>
        </div>
      )}

      {feed.data && !active && !created && (
        <div className="mt-5 flex flex-col items-start gap-3">
          <Button
            ref={createRef}
            variant="secondary"
            leadingIcon={<CalendarSync className="size-4.5" aria-hidden="true" />}
            loading={create.isPending}
            loadingLabel="Link wird erstellt"
            onClick={createFirst}
          >
            Link erstellen
          </Button>
          {createError && (
            <Notice variant="danger" role="alert">
              {createError}
            </Notice>
          )}
        </div>
      )}

      {feed.data && active && (
        <div className="mt-5 flex flex-col items-start gap-3">
          <p className="flex max-w-prose items-start gap-2.5 text-label">
            <CalendarCheck className="mt-0.5 size-4.5 shrink-0 text-ink-2" aria-hidden="true" />
            <span>
              <span className="font-semibold">Kalender-Abo aktiv.</span>{' '}
              <span className="tnum text-ink-2">{statusText(feed.data, now)}</span>
            </span>
          </p>
          {!created && (
            <p className="max-w-prose text-sm text-ink-2">
              Den Link zeigt die App nur beim Erstellen. Brauchst du ihn noch einmal, erstell einen
              neuen; der bisherige gilt dann nicht mehr.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button ref={renewRef} variant="secondary" size="sm" onClick={() => ask('renew')}>
              Neuen Link erstellen
            </Button>
            <Button ref={revokeRef} variant="danger" size="sm" onClick={() => ask('revoke')}>
              Abo beenden
            </Button>
          </div>
        </div>
      )}

      {created && (
        <div className="mt-6 flex max-w-2xl flex-col gap-4 border-t border-line pt-6">
          <TextField
            ref={linkRef}
            label="Dein Kalender-Link"
            readOnly
            value={created.url}
            onFocus={(event) => event.currentTarget.select()}
            hint="Nur jetzt sichtbar. Kopiere ihn und füge ihn in deinem Kalender ein; brauchst du ihn später noch einmal, erstell einen neuen."
            className="min-w-0"
            spellCheck={false}
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void copy(created.url)}>
              Link kopieren
            </Button>
            <Button variant="secondary" asChild>
              <a href={webcalUrl(created.url)}>In Kalender-App öffnen</a>
            </Button>
          </div>
          <p role="status" className={copyFailed ? 'text-sm text-danger' : 'text-sm text-ink-2'}>
            {copyText}
          </p>
          <Notice icon={<ShieldAlert className="size-4.5" />}>
            Wer den Link kennt, sieht deine Buchungen: Raum, Zeit, Zugangsart. Gib ihn nicht weiter.
            Gerät er in falsche Hände, erstell einen neuen.
          </Notice>
          <div>
            <h3 className="schild text-xl">So trägst du den Link ein</h3>
            <ul className="mt-2 flex max-w-prose list-disc flex-col gap-2 pl-5">
              <li>
                <span className="font-semibold">Google Kalender</span> (im Browser am Computer):
                links neben <span className="font-medium">Weitere Kalender</span> auf{' '}
                <span className="font-medium">+</span> und dann auf{' '}
                <span className="font-medium">Per URL</span> klicken, den Link einfügen und{' '}
                <span className="font-medium">Kalender hinzufügen</span> klicken. Google holt
                Änderungen nur alle paar Stunden.
              </li>
              <li>
                <span className="font-semibold">Outlook</span>:{' '}
                <span className="font-medium">Kalender hinzufügen</span> und dann{' '}
                <span className="font-medium">Aus dem Internet abonnieren</span> wählen (Outlook für
                Windows: <span className="font-medium">Aus dem Internet</span>), den Link einfügen
                und bestätigen.
              </li>
              <li>
                <span className="font-semibold">Apple Kalender</span>: am iPhone oder iPad auf{' '}
                <span className="font-medium">In Kalender-App öffnen</span> tippen und{' '}
                <span className="font-medium">Abonnieren</span> wählen. Am Mac{' '}
                <span className="font-medium">Ablage</span> und dann{' '}
                <span className="font-medium">Neues Kalenderabonnement</span> wählen und den Link
                einfügen.
              </li>
            </ul>
            <p className="mt-2 max-w-prose text-meta text-ink-2">
              Die Menüs heißen je nach Version etwas anders.
            </p>
          </div>
        </div>
      )}

      <Dialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open && !pendingDialog) setConfirm(null);
        }}
        title={shown.title}
        description={shown.description}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const target =
            focusAfterDialog.current?.() ??
            (lastConfirm === 'renew' ? renewRef.current : revokeRef.current);
          (target ?? document.getElementById(headingId))?.focus();
          focusAfterDialog.current = null;
        }}
        actions={
          <>
            <Button variant="secondary" disabled={pendingDialog} onClick={() => setConfirm(null)}>
              {shown.keep}
            </Button>
            <Button variant={shown.variant} loading={pendingDialog} onClick={confirmDialog}>
              {shown.confirm}
            </Button>
          </>
        }
      >
        {dialogError && (
          <Notice variant="danger" role="alert">
            {dialogError}
          </Notice>
        )}
      </Dialog>
    </section>
  );
}
