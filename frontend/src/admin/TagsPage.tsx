import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CloudOff, Tags } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import { deleteTag, fetchAdminRooms } from '@/api/admin';
import { fetchTags, type Tag } from '@/api/rooms';
import { AdminSection } from '@/admin/AdminSection';
import { DeleteTagDialog } from '@/admin/DeleteTagDialog';
import { TagCreateForm } from '@/admin/TagCreateForm';
import { TagEditRow, TagRow } from '@/admin/TagRow';
import {
  adminRoomsKey,
  countTagUsage,
  dropTagFromCache,
  refreshTagData,
  sortTags,
  tagActionId,
  tagErrorText,
  tagsKey,
  usageOf,
  type UsageStatus,
} from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';

const LIST_HEADING_ID = 'tag-list-heading';

function tagCount(count: number): string {
  return count === 1 ? '1 Tag' : `${count} Tags`;
}

/**
 * Verwaltung der Tags (Ausstattung): oben das Feld zum Anlegen, darunter alle Tags als Zeilen.
 * Eigene Tags lassen sich umbenennen (in der Zeile) und nach einer Rückfrage löschen; vordefinierte
 * (Kernset) sind nur lesbar. Die Liste kommt aus `GET /tags` wie im Raumfilter; wie viele Räume
 * einen Tag haben, zählt die Seite aus der Admin-Liste der Räume (`GET /admin/rooms`).
 */
export function TagsPage() {
  const queryClient = useQueryClient();
  const tags = useQuery({ queryKey: tagsKey, queryFn: fetchTags });
  const rooms = useQuery({ queryKey: adminRoomsKey, queryFn: fetchAdminRooms });

  const sorted = useMemo(() => (tags.data ? sortTags(tags.data) : undefined), [tags.data]);
  const usage = useMemo(() => (rooms.data ? countTagUsage(rooms.data) : undefined), [rooms.data]);
  // Liegt eine Liste vor, gilt sie, auch wenn eine spätere Aktualisierung scheitert
  const usageStatus: UsageStatus = rooms.data ? 'success' : rooms.isError ? 'error' : 'pending';

  const [editingId, setEditingId] = useState<number | null>(null);
  // Derselbe Wert für Rückrufe, die nach einem späteren Rendern ankommen (Antwort aufs Umbenennen)
  const editing = useRef<number | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Tag | null>(null);
  const [deleteError, setDeleteError] = useState<string>();

  // Wer nach dem Bearbeiten den Fokus bekommt, sobald die Schaltfläche wieder im Dokument steht
  const pendingFocus = useRef<string | null>(null);
  // Ob der Tag aus dem Dialog nicht mehr existiert (gelöscht oder schon weg)
  const deleteDone = useRef(false);

  useEffect(() => {
    if (!pendingFocus.current) return;
    const target = document.getElementById(pendingFocus.current);
    // Das neue Ergebnis aus dem Cache kann die Seite rendern, bevor das Bearbeiten endet; dann
    // steht noch das Feld da, und der Fokus wartet auf das nächste Rendern
    if (!target) return;
    target.focus();
    pendingFocus.current = null;
  });

  function startEdit(tagId: number | null) {
    editing.current = tagId;
    setEditingId(tagId);
  }

  function endEdit(tagId: number, focusId?: string) {
    // Eine späte Antwort darf ein inzwischen anderes Bearbeiten (oder den Löschdialog) nicht
    // schließen und den Fokus nicht wegziehen
    if (editing.current !== tagId) return;
    pendingFocus.current = focusId ?? LIST_HEADING_ID;
    startEdit(null);
  }

  const remove = useMutation({
    mutationFn: (tag: Tag) => deleteTag(tag.id),
    onSuccess: (_result, tag) => {
      const affected = usageStatus === 'success' ? usageOf(usage, tag.id).total : 0;
      deleteDone.current = true;
      dropTagFromCache(queryClient, tag.id);
      refreshTagData(queryClient, { rooms: true });
      toast.success(`Tag „${tag.name}“ gelöscht`, {
        description:
          affected > 0
            ? `Aus ${affected === 1 ? '1 Raum' : `${affected} Räumen`} entfernt.`
            : undefined,
      });
      setDeleteOpen(false);
    },
    onError: (failure, tag) => {
      const notice = tagErrorText(failure, 'delete', tag.name).notice;
      // Schon weg (z. B. in einem anderen Fenster gelöscht): Liste auffrischen, Dialog schließen
      if (failure instanceof ApiError && failure.status === 404) {
        deleteDone.current = true;
        dropTagFromCache(queryClient, tag.id);
        refreshTagData(queryClient, { rooms: true });
        toast.error(notice ?? 'Tag nicht gefunden');
        setDeleteOpen(false);
        return;
      }
      setDeleteError(notice);
    },
  });

  function askDelete(tag: Tag) {
    startEdit(null);
    setDeleteTarget(tag);
    setDeleteError(undefined);
    deleteDone.current = false;
    remove.reset();
    // Die Zahl im Dialog soll stimmen, auch wenn jemand anderes inzwischen Räume geändert hat
    if (rooms.isStale) void rooms.refetch();
    setDeleteOpen(true);
  }

  // Läuft das Löschen schon, schließen weder „Behalten“ noch Escape: der Tag wäre trotzdem weg
  function changeDeleteOpen(open: boolean) {
    if (!open && remove.isPending) return;
    setDeleteOpen(open);
  }

  // Abgebrochen: zurück auf „Löschen“ in der Zeile. Gelöscht: die Zeile ist weg, also auf die
  // Überschrift der Liste. Der Dialog hat keinen Radix-Auslöser, ohne das läge der Fokus auf body.
  function focusAfterDialog(event: Event) {
    event.preventDefault();
    const target =
      !deleteDone.current && deleteTarget
        ? document.getElementById(tagActionId(deleteTarget.id, 'delete'))
        : null;
    (target ?? document.getElementById(LIST_HEADING_ID))?.focus();
  }

  const predefinedCount = sorted?.filter((tag) => tag.predefined).length ?? 0;

  return (
    <AdminSection id="tags-heading" title="Tags" context="Ausstattung der Räume">
      <div className="flex max-w-3xl flex-col gap-8 md:gap-10">
        <TagCreateForm />

        <section aria-labelledby={LIST_HEADING_ID}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3">
            {/* Fokusziel nach dem Löschen, nur per Skript erreichbar. Mit Fokusrahmen: kein Behälter
                wie `main`, und wer per Tastatur gelöscht hat, soll sehen, wo er jetzt steht */}
            <h2 id={LIST_HEADING_ID} tabIndex={-1} className="schild text-2xl">
              Alle Tags
            </h2>
            {sorted && <p className="tnum text-sm text-ink-2">{tagCount(sorted.length)}</p>}
          </div>

          {(predefinedCount > 0 || usageStatus === 'error') && (
            <div className="mb-4 flex flex-col gap-2">
              {predefinedCount > 0 && (
                <Notice>
                  Vordefinierte Tags gehören zum Kernset der App. Du kannst sie Räumen zuweisen,
                  aber nicht umbenennen oder löschen.
                </Notice>
              )}
              {usageStatus === 'error' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {/* Am Handy steht „Räume neu zählen“ unter dem Hinweis statt ihn zu quetschen */}
                  <Notice role="status" className="min-w-0 flex-[1_1_16rem]">
                    Wie viele Räume einen Tag haben, konnte gerade nicht geladen werden.
                  </Notice>
                  <Button variant="secondary" size="sm" onClick={() => rooms.refetch()}>
                    Räume neu zählen
                  </Button>
                </div>
              )}
            </div>
          )}

          {tags.isPending && (
            <>
              <p role="status" className="sr-only">
                Tags werden geladen
              </p>
              <ul aria-hidden="true" className="border-b border-line">
                {Array.from({ length: 4 }, (_, index) => (
                  <li key={index} className="flex items-center gap-6 border-t border-line py-3">
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-40" />
                      <Skeleton className="h-3.5 w-24" />
                    </div>
                    <Skeleton className="hidden h-11 w-56 md:block" />
                  </li>
                ))}
              </ul>
            </>
          )}

          {tags.isError && !sorted && (
            <EmptyState
              headingLevel={3}
              icon={<CloudOff className="size-6" />}
              title="Tags konnten nicht geladen werden"
              description="Der Server antwortet nicht. Prüfe deine Verbindung und versuch es noch einmal."
              action={
                <Button variant="secondary" onClick={() => tags.refetch()}>
                  Erneut laden
                </Button>
              }
            />
          )}

          {sorted && sorted.length === 0 && (
            <EmptyState
              headingLevel={3}
              icon={<Tags className="size-6" />}
              title="Noch keine Tags"
              description="Lege oben den ersten an. Danach kannst du ihn Räumen zuweisen."
            />
          )}

          {sorted && sorted.length > 0 && (
            <ul className="border-b border-line">
              {sorted.map((tag) =>
                tag.id === editingId && !tag.predefined ? (
                  <TagEditRow
                    key={tag.id}
                    tag={tag}
                    onDone={(focusId) => endEdit(tag.id, focusId)}
                  />
                ) : (
                  <TagRow
                    key={tag.id}
                    tag={tag}
                    usage={usageOf(usage, tag.id)}
                    usageStatus={usageStatus}
                    onRename={() => startEdit(tag.id)}
                    onDelete={() => askDelete(tag)}
                  />
                ),
              )}
            </ul>
          )}
        </section>
      </div>

      <DeleteTagDialog
        open={deleteOpen}
        onOpenChange={changeDeleteOpen}
        tag={deleteTarget}
        usage={usageOf(usage, deleteTarget?.id ?? -1)}
        usageStatus={usageStatus}
        pending={remove.isPending}
        error={deleteError}
        onConfirm={() => {
          if (deleteTarget && !remove.isPending) remove.mutate(deleteTarget);
        }}
        onCloseAutoFocus={focusAfterDialog}
      />
    </AdminSection>
  );
}
