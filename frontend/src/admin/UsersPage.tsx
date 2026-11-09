import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CloudOff, Plus, UserSearch } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { refreshAfterBookingChange } from '@/api/bookings';
import {
  fetchAdminUsers,
  refreshUsers,
  setUserActive,
  userKeys,
  type AdminUser,
} from '@/api/users';
import { AdminSection } from '@/admin/AdminSection';
import type { SheetControl } from '@/admin/FormSheet';
import { UserListHeader, UserRow, UserRowSkeleton } from '@/admin/UserRow';
import { UserSheet } from '@/admin/UserSheet';
import { UserStatusDialog } from '@/admin/UserStatusDialog';
import {
  USER_GONE,
  accountCount,
  isDefaultUserSearch,
  isUserGone,
  readUserSearch,
  roleParam,
  statusErrorText,
  userFilter,
  userIds,
} from '@/admin/users';
import { roleLabel, type Role } from '@/auth/types';
import { useAuth } from '@/auth/useAuth';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { loadErrorText } from '@/lib/loadError';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useLatestSearchParams } from '@/lib/useLatestSearchParams';

/** Pause beim Tippen, bevor die Suche fragt. */
const SEARCH_DELAY_MS = 300;

interface OpenSheet {
  user?: AdminUser;
  /** Neuer Schlüssel je Öffnen: das Formular beginnt frisch. */
  key: number;
  /** Schaltfläche, die das Sheet geöffnet hat; dorthin geht der Fokus beim Abbrechen. */
  opener: string;
}

/**
 * Verwaltung → „Nutzer“ (`/verwaltung/nutzer`, nur Admin, INT-14): alle Konten aus
 * `GET /admin/users`, alphabetisch und seitenweise, mit Suche in Name und E-Mail und Filtern nach
 * Rolle und Status (alles in der Adresse). Anlegen und Bearbeiten im Sheet wie bei Gebäuden und
 * Räumen; Deaktivieren und Aktivieren in der Zeile mit Rückfrage, die sagt, was es heißt. Danach
 * springt der Fokus auf dieselbe Schaltfläche der Zeile (sie heißt dann andersherum) oder, wenn
 * die Zeile wegen eines Filters verschwindet, auf die Überschrift der Liste.
 */
export function UsersPage() {
  const queryClient = useQueryClient();
  const { user: me, updateSession } = useAuth();
  const [params, updateParams] = useLatestSearchParams();
  const search = readUserSearch(params);
  const text = useDebouncedValue(search.text, SEARCH_DELAY_MS);
  const filter = userFilter(search, text);
  const users = useQuery({
    queryKey: userKeys.list(filter),
    queryFn: () => fetchAdminUsers(filter),
    // Beim Blättern, Filtern und Tippen bleibt die alte Liste stehen, bis die neue da ist
    placeholderData: (previous) => previous,
  });
  const listHeading = useRef<HTMLHeadingElement>(null);

  // ----- Fokus nach Sheet und Rückfrage -----
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingFocus.current) return;
    const target = document.getElementById(pendingFocus.current);
    if (target) {
      target.focus();
      pendingFocus.current = null;
    } else if (!users.isFetching) {
      // Die Zeile ist nach dem Neuladen nicht da (andere Seite, Filter): dann auf die Liste
      listHeading.current?.focus();
      pendingFocus.current = null;
    }
  });

  /** Fokus auf ein Element der Seite; fehlt es, nach dem Neuladen der Liste oder auf die Liste. */
  function focusById(id: string) {
    const target = document.getElementById(id);
    if (target) target.focus();
    else if (users.isFetching) pendingFocus.current = id;
    else listHeading.current?.focus();
  }

  // ----- Sheet -----
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetCount = useRef(0);
  const focusAfter = useRef<string | null>(null);

  function openSheet(user: AdminUser | undefined, opener: string) {
    focusAfter.current = null;
    pendingFocus.current = null;
    sheetCount.current += 1;
    setSheet({ user, key: sheetCount.current, opener });
    setSheetOpen(true);
  }

  const control: SheetControl = {
    open: sheetOpen,
    onCancel: () => {
      focusAfter.current = sheet?.opener ?? null;
      setSheetOpen(false);
    },
    onDone: (focusId) => {
      focusAfter.current = focusId;
      setSheetOpen(false);
    },
    // Das Sheet hat keinen Radix-Auslöser; ohne das läge der Fokus danach auf body
    onCloseAutoFocus: (event) => {
      event.preventDefault();
      focusById(focusAfter.current ?? sheet?.opener ?? userIds.create);
    },
  };

  // ----- Deaktivieren und Aktivieren -----
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);
  const [statusOpenedAt, setStatusOpenedAt] = useState(() => new Date());
  const [statusError, setStatusError] = useState<string>();
  // Wohin der Fokus nach der Rückfrage geht: zurück auf die Schaltfläche, sonst auf die Liste
  const statusFocus = useRef<string | null>(null);

  // Nur der Status: Die Zeile kann veraltet sein, Name, E-Mail und Rolle nimmt der Server, wie
  // sie gespeichert sind
  const toggle = useMutation({
    mutationFn: ({ user }: { user: AdminUser; cancelled: number | undefined }) =>
      setUserActive(user.id, !user.active),
    // Erst wenn die Liste neu da ist, schließt die Rückfrage: Verschwindet die Zeile (Status
    // „Aktiv“ im Filter), geht der Fokus dann auf die Liste statt auf eine Schaltfläche, die gleich weg ist
    onSuccess: async (saved, { cancelled }) => {
      await refreshUsers(queryClient);
      if (!saved.active) {
        // Deaktivieren storniert die Buchungen der Person: Listen, Status und Timelines neu laden
        refreshAfterBookingChange(queryClient);
        toast.success(`Konto von ${saved.name} deaktiviert`, {
          description:
            cancelled && cancelled > 0
              ? `${cancelled === 1 ? '1 Buchung' : `${cancelled} Buchungen`} storniert. Anmelden geht mit diesem Konto nicht mehr.`
              : 'Anmelden geht mit diesem Konto nicht mehr.',
        });
      } else {
        toast.success(`Konto von ${saved.name} wieder aktiv`);
      }
      statusFocus.current = userIds.status(saved.id);
      setStatusOpen(false);
    },
    onError: (failure) => {
      if (isUserGone(failure)) {
        void refreshUsers(queryClient);
        toast.error(USER_GONE);
        statusFocus.current = userIds.listHeading;
        setStatusOpen(false);
        return;
      }
      setStatusError(statusErrorText(failure));
    },
  });

  function askToggle(user: AdminUser) {
    setStatusTarget(user);
    setStatusOpenedAt(new Date());
    setStatusError(undefined);
    statusFocus.current = null;
    toggle.reset();
    setStatusOpen(true);
  }

  // Läuft die Änderung schon, schließen weder der Abbruch noch Escape: sie gälte trotzdem
  function changeStatusOpen(open: boolean) {
    if (!open && toggle.isPending) return;
    setStatusOpen(open);
  }

  function focusAfterStatus(event: Event) {
    event.preventDefault();
    focusById(
      statusFocus.current ?? (statusTarget ? userIds.status(statusTarget.id) : userIds.listHeading),
    );
  }

  // ----- Filter -----

  /** Ändert Filter in der Adresse; jede Änderung außer dem Blättern beginnt wieder bei Seite 1. */
  function change(values: Record<string, string | null>, keepPage = false) {
    updateParams(
      (current) => {
        for (const [name, value] of Object.entries(values)) {
          if (value === null || value === '') current.delete(name);
          else current.set(name, value);
        }
        if (!keepPage) current.delete('seite');
        return current;
      },
      { replace: true },
    );
  }

  function goToPage(page: number) {
    change({ seite: page > 0 ? String(page + 1) : null }, true);
    listHeading.current?.focus({ preventScroll: true });
    listHeading.current?.scrollIntoView?.({ block: 'start' });
  }

  const page = users.data;
  const list = page?.content ?? [];
  // Die Zahl gehört zur Suche, die gerade in der Liste steht, nicht zum halb getippten Wort
  const searching = users.isFetching && text !== search.text;

  return (
    <AdminSection
      id="users-heading"
      title="Nutzer"
      context="Konten, Rollen und Zugang"
      aside={
        <Button
          id={userIds.create}
          wrap
          leadingIcon={<Plus className="size-5" aria-hidden />}
          onClick={() => openSheet(undefined, userIds.create)}
        >
          Konto anlegen
        </Button>
      }
    >
      <div className="flex flex-col gap-8 md:gap-10">
        {/*
         * Filter untereinander, nebeneinander erst, wenn die Spalte breit genug ist (Container
         * `filters`, in rem): Bei Standardschrift ist sie ab 768 px mindestens 45 rem breit, ab
         * 1024 px 60 rem, also wie vorher zwei bzw. vier Spalten. Wächst nur die Schrift der Seite
         * (die Media Queries sehen das nicht), blieben „Rolle“ und „Status“ sonst so schmal, dass sie
         * ihren Text abschnitten. Eine Spalte heißt `grid-cols-1` (`minmax(0, 1fr)`): Mit der
         * automatischen Spalte zog „Filter zurücksetzen“ bei 200 % Schrift alle Felder 20 px in den
         * Seitenrand.
         */}
        <div className="@container/filters">
          <form
            role="search"
            aria-label="Konten filtern"
            onSubmit={(event) => event.preventDefault()}
            className="grid grid-cols-1 gap-4 md:@min-[40rem]/filters:grid-cols-2 lg:@min-[58rem]/filters:grid-cols-[minmax(0,22rem)_minmax(0,12rem)_minmax(0,12rem)_auto] lg:@min-[58rem]/filters:items-start"
          >
            <TextField
              label="Suche"
              type="search"
              hint="Teil von Name oder E-Mail-Adresse."
              value={search.text}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => change({ suche: event.target.value })}
              className="md:@min-[40rem]/filters:col-span-2 lg:@min-[58rem]/filters:col-span-1"
            />
            <SelectField
              label="Rolle"
              value={search.role ? roleParam[search.role] : ''}
              onChange={(event) => change({ rolle: event.target.value || null })}
            >
              <option value="">Alle Rollen</option>
              {(['ADMIN', 'USER', 'STUDENT'] as Role[]).map((role) => (
                <option key={role} value={roleParam[role]}>
                  {roleLabel[role]}
                </option>
              ))}
            </SelectField>
            {/* Dieselben Wörter wie der Status in der Zeile; „Nur deaktivierte“ passte bei 320 px
                und großer Schrift nicht ins Feld */}
            <SelectField
              label="Status"
              value={search.active === undefined ? '' : search.active ? 'aktiv' : 'deaktiviert'}
              onChange={(event) => change({ status: event.target.value || null })}
            >
              <option value="">Alle Konten</option>
              <option value="aktiv">Aktiv</option>
              <option value="deaktiviert">Deaktiviert</option>
            </SelectField>
            {!isDefaultUserSearch(search) && (
              // Innenabstand wie die Ränder der Sheets höchstens 6,25 % der Breite: bei 320 px und
              // 200 % Schrift passt „zurücksetzen“ sonst nicht zwischen die Innenabstände
              <Button
                variant="ghost"
                wrap
                className="self-start px-[min(1.25rem,6.25vw)]! lg:@min-[58rem]/filters:mt-6.5"
                onClick={() => {
                  change({ suche: null, rolle: null, status: null });
                  listHeading.current?.focus({ preventScroll: true });
                }}
              >
                Filter zurücksetzen
              </Button>
            )}
          </form>
        </div>

        <section aria-labelledby={userIds.listHeading}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3">
            {/* Fokusziel nach dem Blättern und wenn eine Zeile verschwindet, nur per Skript */}
            <h2
              id={userIds.listHeading}
              ref={listHeading}
              tabIndex={-1}
              className="schild text-2xl"
            >
              Konten
            </h2>
            <p className="tnum text-sm text-ink-2" role="status">
              {page && !searching ? accountCount(page.totalElements) : ''}
            </p>
          </div>

          {users.isError && page && (
            <p role="alert" className="mb-3 text-sm text-ink-2">
              Aktualisierung fehlgeschlagen. Die Liste zeigt den letzten bekannten Stand.
            </p>
          )}

          {users.isPending && (
            <>
              <p role="status" className="sr-only">
                Konten werden geladen
              </p>
              <ul className="border-b border-line">
                {Array.from({ length: 5 }, (_, index) => (
                  <UserRowSkeleton key={index} />
                ))}
              </ul>
            </>
          )}

          {!page && users.isError && (
            <EmptyState
              headingLevel={3}
              icon={<CloudOff className="size-6" />}
              title="Konten konnten nicht geladen werden"
              description={loadErrorText(users.error)}
              action={
                <Button variant="secondary" wrap onClick={() => users.refetch()}>
                  Erneut laden
                </Button>
              }
            />
          )}

          {page && list.length === 0 && (
            <EmptyState
              headingLevel={3}
              icon={<UserSearch className="size-6" />}
              title={page.totalElements > 0 ? 'Diese Seite ist leer' : 'Keine Konten gefunden'}
              description={
                page.totalElements > 0
                  ? 'Inzwischen gibt es weniger Konten. Geh zurück zur ersten Seite.'
                  : 'Zu dieser Suche und diesen Filtern passt kein Konto. Ändere sie oder lege ein Konto an.'
              }
              action={
                page.totalElements > 0 ? (
                  <Button variant="secondary" wrap onClick={() => goToPage(0)}>
                    Zur ersten Seite
                  </Button>
                ) : undefined
              }
            />
          )}

          {list.length > 0 && (
            <>
              <UserListHeader />
              <ul className="border-b border-line">
                {list.map((user) => (
                  <UserRow
                    key={user.id}
                    user={user}
                    own={me?.id === user.id}
                    onEdit={() => openSheet(user, userIds.edit(user.id))}
                    onToggleActive={() => askToggle(user)}
                  />
                ))}
              </ul>
            </>
          )}

          {page && page.totalPages > 1 && (
            <nav aria-label="Seiten" className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-4">
              <Button
                variant="secondary"
                wrap
                disabled={page.page === 0}
                onClick={() => goToPage(page.page - 1)}
              >
                Vorherige Seite
              </Button>
              <p className="tnum text-label text-ink-2">
                Seite {page.page + 1} von {page.totalPages}
              </p>
              <Button
                variant="secondary"
                wrap
                disabled={page.page + 1 >= page.totalPages}
                onClick={() => goToPage(page.page + 1)}
              >
                Nächste Seite
              </Button>
            </nav>
          )}
        </section>
      </div>

      {sheet && (
        <UserSheet
          key={sheet.key}
          user={sheet.user}
          own={sheet.user !== undefined && sheet.user.id === me?.id}
          onSessionUser={(user) => updateSession({ user })}
          {...control}
        />
      )}
      <UserStatusDialog
        open={statusOpen}
        onOpenChange={changeStatusOpen}
        user={statusTarget}
        openedAt={statusOpenedAt}
        pending={toggle.isPending}
        error={statusError}
        onConfirm={(cancelled) => {
          if (statusTarget && !toggle.isPending) toggle.mutate({ user: statusTarget, cancelled });
        }}
        onCloseAutoFocus={focusAfterStatus}
      />
    </AdminSection>
  );
}
