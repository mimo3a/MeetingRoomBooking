import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { createTag } from '@/api/admin';
import type { Tag } from '@/api/rooms';
import {
  TAG_NAME_MAX,
  refreshTagData,
  tagErrorText,
  tagsKey,
  validateTagName,
  type TagErrorText,
} from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';

/**
 * Neuen Tag anlegen: ein Feld und „Anlegen“, die Hauptaktion der Seite. Leer und zu lang meldet
 * das Feld sofort, einen schon vergebenen Namen meldet der Server (409), ebenfalls am Feld. Nach
 * dem Anlegen bleibt der Fokus im leeren Feld, damit man gleich den nächsten eintragen kann.
 */
export function TagCreateForm() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<TagErrorText>({});

  const create = useMutation({
    mutationFn: (value: string) => createTag(value),
    onSuccess: (tag, value) => {
      // Sofort in der Liste zeigen; der Abgleich mit dem Server folgt über die Invalidierung
      queryClient.setQueryData<Tag[]>(tagsKey, (old) => (old ? [...old, tag] : old));
      refreshTagData(queryClient, { rooms: false });
      toast.success(`Tag „${tag.name}“ angelegt`);
      // Wer während der Anfrage schon den nächsten Namen tippt, verliert ihn nicht
      setName((current) => (current.trim() === value ? '' : current));
      inputRef.current?.focus();
    },
    onError: (failure, value) => {
      const text = tagErrorText(failure, 'create', value);
      setError(text);
      if (text.field) inputRef.current?.focus();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (create.isPending) return;
    const invalid = validateTagName(name);
    if (invalid) {
      setError({ field: invalid });
      inputRef.current?.focus();
      return;
    }
    setError({});
    create.mutate(name.trim());
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Tag anlegen" className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-start">
        <TextField
          ref={inputRef}
          label="Neuer Tag"
          hint={`Höchstens ${TAG_NAME_MAX} Zeichen, z. B. „Flipchart“`}
          error={error.field}
          value={name}
          autoComplete="off"
          onChange={(event) => {
            setName(event.target.value);
            if (error.field || error.notice) setError({});
          }}
          className="md:w-80"
        />
        {/* Ab 768 px neben dem Feld: um Beschriftung und Abstand (20 + 6 px) nach unten gerückt */}
        <Button
          type="submit"
          loading={create.isPending}
          loadingLabel="Tag wird angelegt"
          leadingIcon={<Plus className="size-5" aria-hidden />}
          className="w-full md:mt-6.5 md:w-auto"
        >
          Anlegen
        </Button>
      </div>
      {error.notice && (
        <Notice variant="danger" role="alert">
          {error.notice}
        </Notice>
      )}
    </form>
  );
}
