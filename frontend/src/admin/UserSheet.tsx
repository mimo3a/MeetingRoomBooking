import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { createUser, refreshUsers, updateUser, type AdminUser } from '@/api/users';
import {
  fieldErrorCount,
  focusFirstError,
  sameValues,
  type FormErrors,
} from '@/admin/facilityForms';
import { FormSheet, type SheetControl } from '@/admin/FormSheet';
import {
  USER_GONE,
  isUserGone,
  roleOptions,
  toCreateRequest,
  toUpdateRequest,
  userIds,
  userSaveErrors,
  userValues,
  validateUser,
  type UserFormMode,
  type UserValues,
} from '@/admin/users';
import { suggestPassword } from '@/auth/passwordPolicy';
import { roleLabel, type User } from '@/auth/types';
import { Button } from '@/components/ui/Button';
import { ErrorSummary } from '@/components/ui/ErrorSummary';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';

const FORM_ID = 'user-form';
const ids = {
  name: 'user-name',
  email: 'user-email',
  role: (role: string) => `user-role-${role}`,
  roleHint: 'user-role-hint',
  roleError: 'user-role-error',
  password: 'user-password',
};
const focusOrder: [string, string][] = [
  ['name', ids.name],
  ['email', ids.email],
  ['role', ids.role('USER')],
  ['password', ids.password],
];

/**
 * Konto anlegen (`user` fehlt) oder bearbeiten (INT-14): Name, E-Mail, Rolle und beim Anlegen das
 * Startpasswort, beim Bearbeiten optional ein neues (die Person hat ihres vergessen). Am eigenen
 * Konto (`own`) ändert ein Admin nur Name und E-Mail: die Rolle steht als Text da, ein Passwortfeld
 * gibt es nicht (dafür gibt es „Konto“, ohne Link: er verwürfe die Eingaben ohne Rückfrage).
 * Deaktivieren und Aktivieren gehen über die Zeile, nicht hier; das Speichern lässt den Status,
 * wie er gerade gespeichert ist.
 */
export function UserSheet({
  user,
  own = false,
  onSessionUser,
  open,
  onCancel,
  onDone,
  onCloseAutoFocus,
}: SheetControl & {
  user?: AdminUser;
  own?: boolean;
  /** Das eigene Konto wurde gespeichert: neuer Name und neue E-Mail für den Header. */
  onSessionUser?: (user: User) => void;
}) {
  const queryClient = useQueryClient();
  const mode: UserFormMode = !user ? 'create' : own ? 'own' : 'edit';
  // Stand beim Öffnen: weicht `values` davon ab, fragt Schließen ohne Speichern nach
  const [initial] = useState<UserValues>(() => userValues(user));
  const [values, setValues] = useState<UserValues>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [suggested, setSuggested] = useState('');

  const save = useMutation({
    mutationFn: (current: UserValues) =>
      user ? updateUser(user.id, toUpdateRequest(current)) : createUser(toCreateRequest(current)),
    // Erst wenn die Liste neu da ist, schließt das Sheet: dann findet der Fokus die neue Zeile
    onSuccess: async (saved, current) => {
      await refreshUsers(queryClient);
      if (own) {
        onSessionUser?.({ id: saved.id, name: saved.name, email: saved.email, role: saved.role });
      }
      if (!user) {
        toast.success(`Konto für ${saved.name} angelegt`, {
          description:
            'Gib das Startpasswort persönlich weiter. Ändern lässt es sich unter „Konto“.',
        });
      } else {
        const ended = current.password !== '' || current.role !== user.role;
        toast.success(`Konto von ${saved.name} gespeichert`, {
          description: ended
            ? 'Die Person ist überall abgemeldet und meldet sich neu an.'
            : undefined,
        });
      }
      onDone(userIds.edit(saved.id));
    },
    onError: (failure) => {
      if (user && isUserGone(failure)) {
        void refreshUsers(queryClient);
        toast.error(USER_GONE);
        onDone(userIds.listHeading);
        return;
      }
      const next = userSaveErrors(failure);
      setErrors(next);
      focusFirstError(next, focusOrder);
    },
  });

  function change(patch: Partial<UserValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  function suggest() {
    const password = suggestPassword();
    change({ password });
    setShowPassword(true);
    setSuggested(password);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    const invalid = validateUser(values, mode);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) {
      focusFirstError(invalid, focusOrder);
      return;
    }
    save.mutate(values);
  }

  const passwordLabel = mode === 'create' ? 'Startpasswort' : 'Neues Passwort';

  return (
    <FormSheet
      open={open}
      onCancel={onCancel}
      onCloseAutoFocus={onCloseAutoFocus}
      title={user ? 'Konto bearbeiten' : 'Konto anlegen'}
      description={user?.name}
      formId={FORM_ID}
      pending={save.isPending}
      saving={save.isPending}
      dirty={!sameValues(initial, values)}
      className="md:max-w-xl!"
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-5 pt-2 pb-4">
        {user && !user.active && (
          <Notice role="status">
            Dieses Konto ist deaktiviert. Anmelden geht erst wieder, wenn du es in der Liste
            aktivierst.
          </Notice>
        )}
        <TextField
          id={ids.name}
          label="Name"
          hint="Vor- und Nachname, so wie ihn die Verwaltung in Buchungen sieht."
          value={values.name}
          error={errors.name}
          autoComplete="off"
          onChange={(event) => change({ name: event.target.value })}
        />
        <TextField
          id={ids.email}
          label="E-Mail"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          hint="Damit meldet sich die Person an."
          value={values.email}
          error={errors.email}
          autoComplete="off"
          onChange={(event) => change({ email: event.target.value })}
        />

        {mode === 'own' ? (
          // Nur eine Angabe, die sich hier nicht ändern lässt: als Text statt drei gesperrter Optionen
          <dl>
            <dt className="text-sm font-medium text-ink">Rolle</dt>
            <dd className="mt-1 text-label font-semibold text-ink">{roleLabel[values.role]}</dd>
            <dd className="mt-1 text-meta text-ink-2">
              Deine eigene Rolle kann nur ein anderer Admin ändern.
            </dd>
          </dl>
        ) : (
          <fieldset
            className="min-w-0"
            aria-describedby={
              [mode === 'edit' ? ids.roleHint : null, errors.role ? ids.roleError : null]
                .filter(Boolean)
                .join(' ') || undefined
            }
          >
            <legend className="text-sm font-medium text-ink">Rolle</legend>
            {mode === 'edit' && (
              <p id={ids.roleHint} className="mt-1 text-meta text-ink-2">
                Mit einer neuen Rolle ist die Person überall abgemeldet und meldet sich neu an.
              </p>
            )}
            <div className="mt-1 border-b border-line">
              {roleOptions.map((option) => {
                const descriptionId = `${ids.role(option.value)}-description`;
                const label = roleLabel[option.value];
                return (
                  <label
                    key={option.value}
                    // Name und Beschreibung stehen direkt im label (ein Raster statt verschachtelter
                    // Spans): am Handy die Beschreibung unter dem Namen, ab 640 px daneben
                    className="grid min-h-11 cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 border-t border-line py-3 wrap-break-word hyphens-auto sm:grid-cols-[1.25rem_8rem_minmax(0,1fr)]"
                  >
                    <input
                      type="radio"
                      id={ids.role(option.value)}
                      name="user-role"
                      value={option.value}
                      checked={values.role === option.value}
                      onChange={() => change({ role: option.value })}
                      // Hinweis und Fehler hängen auch an jeder Option: die Beschreibung der Gruppe
                      // lesen nicht alle Screenreader vor, wenn der Fokus auf eine Option springt
                      aria-describedby={[
                        descriptionId,
                        mode === 'edit' ? ids.roleHint : null,
                        errors.role ? ids.roleError : null,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      className="row-span-2 size-5 self-start cursor-pointer sm:row-span-1"
                    />
                    <span className="text-label font-semibold text-ink">{label}</span>
                    <span
                      id={descriptionId}
                      aria-hidden="true"
                      className="col-start-2 text-sm text-ink-2 sm:col-start-3"
                    >
                      {option.description}
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.role && (
              <p id={ids.roleError} className="mt-2 text-sm font-medium text-danger">
                {errors.role}
              </p>
            )}
          </fieldset>
        )}

        {mode === 'own' ? (
          <Notice>
            Dein eigenes Passwort änderst du auf der Seite „Konto“, mit deinem aktuellen Passwort.
            Dorthin führt oben im Kopf der Seite dein Name oder das Zeichen der Person.
          </Notice>
        ) : (
          <div className="flex flex-col gap-2">
            <TextField
              id={ids.password}
              label={passwordLabel}
              optional={mode === 'edit'}
              type={showPassword ? 'text' : 'password'}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              hint={
                mode === 'create'
                  ? 'Mindestens 10 Zeichen, nicht die E-Mail-Adresse. Gib es der Person persönlich weiter; sie ändert es danach unter „Konto“.'
                  : 'Nur, wenn die Person ihr Passwort vergessen hat. Leer lassen, dann bleibt es. Mit einem neuen Passwort ist die Person überall abgemeldet.'
              }
              value={values.password}
              error={errors.password}
              onChange={(event) => change({ password: event.target.value })}
              trailing={
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? (
                    <EyeOff className="size-5 text-ink-2" aria-hidden />
                  ) : (
                    <Eye className="size-5 text-ink-2" aria-hidden />
                  )}
                </Button>
              }
            />
            <Button variant="secondary" size="sm" wrap className="self-start" onClick={suggest}>
              Passwort vorschlagen
            </Button>
            {/* Sagt einmal, dass der Vorschlag im Feld steht; das Feld liest ihn dann vor */}
            <p role="status" className="sr-only">
              {suggested && values.password === suggested
                ? `Vorschlag steht im Feld „${passwordLabel}“ und ist sichtbar.`
                : ''}
            </p>
          </div>
        )}

        {errors.notice && (
          <Notice variant="danger" role="alert">
            {errors.notice}
          </Notice>
        )}
        <ErrorSummary count={fieldErrorCount(errors)} />
      </form>
    </FormSheet>
  );
}
