import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import { renameTag } from '@/api/admin';
import type { Tag } from '@/api/rooms';
import {
  dropTagFromCache,
  refreshTagData,
  tagActionId,
  tagErrorText,
  tagsKey,
  usageLabel,
  validateTagName,
  type TagErrorText,
  type TagUsage,
  type UsageStatus,
} from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';

interface TagRowProps {
  tag: Tag;
  usage: TagUsage;
  usageStatus: UsageStatus;
  onRename: () => void;
  onDelete: () => void;
}

/**
 * Eine Zeile der Liste: Name, darunter in wie vielen Räumen der Tag steckt, rechts die Aktionen.
 * Vordefinierte Tags haben keine Aktionen; an ihrer Stelle steht der Grund (Schloss und Text).
 * Am Handy rücken die Aktionen unter den Namen und teilen sich die Breite.
 */
export function TagRow({ tag, usage, usageStatus, onRename, onDelete }: TagRowProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line py-3">
      <div className="min-w-0 flex-[1_1_14rem]">
        <p className="text-base font-semibold wrap-anywhere hyphens-auto text-ink">{tag.name}</p>
        {usageStatus === 'success' && (
          <p className="tnum text-meta text-ink-2">{usageLabel(usage)}</p>
        )}
        {usageStatus === 'pending' && <Skeleton className="mt-1 h-3.5 w-24" />}
      </div>
      {tag.predefined ? (
        // Kurz: warum es keine Aktionen gibt, erklärt der Hinweis über der Liste
        <p className="flex items-center gap-1.5 text-meta text-ink-2 md:min-h-11">
          <Lock className="size-[18px] shrink-0" aria-hidden />
          Vordefiniert
        </p>
      ) : (
        // Bei großer Schrift steht „Löschen“ unter „Umbenennen“, statt über den Rand zu ragen (320 px,
        // 150 %: 80 px, INT-46)
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          {/* Name mit Tag, damit Screenreader in der Liste wissen, welche Zeile gemeint ist */}
          <Button
            id={tagActionId(tag.id, 'rename')}
            variant="secondary"
            aria-label={`${tag.name} umbenennen`}
            onClick={onRename}
            className="flex-1 md:flex-none"
          >
            Umbenennen
          </Button>
          <Button
            id={tagActionId(tag.id, 'delete')}
            variant="danger"
            aria-label={`${tag.name} löschen`}
            onClick={onDelete}
            className="flex-1 md:flex-none"
          >
            Löschen
          </Button>
        </div>
      )}
    </li>
  );
}

interface TagEditRowProps {
  tag: Tag;
  /** Bearbeiten beenden; `focusId` bekommt danach den Fokus (Schaltfläche oder Überschrift). */
  onDone: (focusId?: string) => void;
}

/**
 * Dieselbe Zeile im Bearbeiten: oben der bisherige Name wie in der Zeile, darunter das Feld „Neuer
 * Name“ mit „Speichern“ und „Abbrechen“. Der Name steht nicht in der sichtbaren Beschriftung (dort
 * nur für Screenreader): ein langer Name bräche sie in zwei Zeilen, und die Schaltflächen ab 768 px
 * stünden nicht mehr neben dem Feld.
 * Escape bricht ab (im Feld und auf beiden Schaltflächen). Der Fokus springt beim Öffnen ins Feld und danach zurück
 * auf „Umbenennen“. Ein unveränderter Name schließt ohne Anfrage. Läuft das Speichern, lässt sich
 * nicht mehr abbrechen: der Name wäre trotzdem geändert.
 */
export function TagEditRow({ tag, onDone }: TagEditRowProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(tag.name);
  const [error, setError] = useState<TagErrorText>({});

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const rename = useMutation({
    mutationFn: (value: string) => renameTag(tag.id, value),
    onSuccess: (renamed) => {
      queryClient.setQueryData<Tag[]>(tagsKey, (old) =>
        old?.map((entry) => (entry.id === renamed.id ? renamed : entry)),
      );
      refreshTagData(queryClient, { rooms: true });
      toast.success('Tag umbenannt', {
        description: `„${tag.name}“ heißt jetzt „${renamed.name}“.`,
      });
      onDone(tagActionId(tag.id, 'rename'));
    },
    onError: (failure, value) => {
      const text = tagErrorText(failure, 'rename', value);
      // Gelöscht, während das Feld offen war: die Zeile verschwindet, der Hinweis kommt als Toast
      if (failure instanceof ApiError && failure.status === 404) {
        dropTagFromCache(queryClient, tag.id);
        refreshTagData(queryClient, { rooms: true });
        toast.error(text.notice ?? 'Tag nicht gefunden');
        onDone();
        return;
      }
      setError(text);
      if (text.field) inputRef.current?.focus();
    },
  });

  function cancel() {
    if (!rename.isPending) onDone(tagActionId(tag.id, 'rename'));
  }

  function cancelOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    cancel();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (rename.isPending) return;
    const invalid = validateTagName(name);
    if (invalid) {
      setError({ field: invalid });
      inputRef.current?.focus();
      return;
    }
    const value = name.trim();
    if (value === tag.name) {
      onDone(tagActionId(tag.id, 'rename'));
      return;
    }
    setError({});
    rename.mutate(value);
  }

  return (
    <li className="border-t border-line py-3">
      <form
        onSubmit={submit}
        noValidate
        aria-label={`${tag.name} umbenennen`}
        className="flex flex-col gap-3"
      >
        <p className="text-base font-semibold wrap-anywhere text-ink">{tag.name}</p>
        <div className="flex flex-col gap-3 md:flex-row md:items-start">
          <TextField
            ref={inputRef}
            // Sichtbar kurz, für Screenreader mit dem Namen (2.5.3: der sichtbare Text steht vorn)
            label={
              <>
                Neuer Name<span className="sr-only"> für „{tag.name}“</span>
              </>
            }
            error={error.field}
            value={name}
            autoComplete="off"
            onChange={(event) => {
              setName(event.target.value);
              if (error.field || error.notice) setError({});
            }}
            onKeyDown={cancelOnEscape}
            className="md:w-80"
          />
          {/* Ab 768 px neben dem Feld, um Beschriftung und Abstand nach unten gerückt; bei großer
              Schrift untereinander */}
          <div className="flex flex-wrap gap-2 md:mt-6.5">
            <Button
              type="submit"
              variant="secondary"
              loading={rename.isPending}
              loadingLabel="Wird gespeichert"
              onKeyDown={cancelOnEscape}
              className="flex-1 md:flex-none"
            >
              Speichern
            </Button>
            <Button
              variant="ghost"
              disabled={rename.isPending}
              onClick={cancel}
              onKeyDown={cancelOnEscape}
              className="flex-1 md:flex-none"
            >
              Abbrechen
            </Button>
          </div>
        </div>
        {error.notice && (
          <Notice variant="danger" role="alert">
            {error.notice}
          </Notice>
        )}
      </form>
    </li>
  );
}
