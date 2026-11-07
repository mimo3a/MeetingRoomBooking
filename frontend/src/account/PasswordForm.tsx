import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { fieldErrors } from '@/api/admin';
import { ApiError } from '@/api/client';
import { changeOwnPassword } from '@/api/users';
import { focusFirstError, type FormErrors } from '@/admin/facilityForms';
import {
  EMPTY_PASSWORD_CHANGE,
  validatePasswordChange,
  type PasswordChangeValues,
} from '@/account/passwordChange';
import type { User } from '@/auth/types';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ErrorSummary } from '@/components/ui/ErrorSummary';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';

const ids = {
  current: 'password-current',
  next: 'password-new',
  repeat: 'password-repeat',
};
const focusOrder: [string, string][] = [
  ['currentPassword', ids.current],
  ['newPassword', ids.next],
  ['repeat', ids.repeat],
];

/**
 * Eigenes Passwort ändern (INT-14): aktuelles, neues, neues noch einmal. Die Regeln stehen als
 * Hinweis am neuen Passwort und gelten wie im Backend (`auth/passwordPolicy.ts`). Nach dem Ändern
 * kommt ein neues Token (`onChanged`); alle anderen Geräte sind damit abgemeldet, das sagt der
 * Hinweis über dem Formular. Ein verborgenes Feld mit der E-Mail hilft Passwort-Managern, das neue
 * Passwort dem richtigen Konto zuzuordnen.
 */
export function PasswordForm({
  user,
  onChanged,
}: {
  user: User;
  onChanged: (next: { user: User; accessToken: string }) => void;
}) {
  const [values, setValues] = useState<PasswordChangeValues>(EMPTY_PASSWORD_CHANGE);
  const [errors, setErrors] = useState<FormErrors>({});
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const doneRef = useRef<HTMLDivElement>(null);

  const change = useMutation({
    mutationFn: (current: PasswordChangeValues) => changeOwnPassword(current.current, current.next),
    onSuccess: (response) => {
      onChanged({ user: response.user, accessToken: response.accessToken });
      setValues(EMPTY_PASSWORD_CHANGE);
      setShow(false);
      setDone(true);
      // Die Felder sind leer; der Hinweis sagt, was passiert ist, und bekommt den Fokus
      requestAnimationFrame(() => doneRef.current?.focus());
    },
    onError: (failure) => {
      const next = serverErrors(failure);
      setErrors(next);
      focusFirstError(next, focusOrder);
    },
  });

  function update(patch: Partial<PasswordChangeValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
    setDone(false);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (change.isPending) return;
    const invalid = validatePasswordChange(values, user.email);
    setErrors(invalid);
    setDone(false);
    if (Object.keys(invalid).length > 0) {
      focusFirstError(invalid, focusOrder);
      return;
    }
    change.mutate(values);
  }

  const type = show ? 'text' : 'password';
  const fieldCount = Object.keys(errors).filter((key) => key !== 'notice').length;

  return (
    <form noValidate onSubmit={onSubmit} className="flex max-w-md flex-col gap-5">
      {done && (
        // Fokusziel nach dem Ändern, nur per Skript erreichbar
        <div ref={doneRef} tabIndex={-1}>
          <Notice role="status">
            Passwort geändert. Auf allen anderen Geräten bist du jetzt abgemeldet; dort meldest du
            dich mit dem neuen Passwort an.
          </Notice>
        </div>
      )}
      {/* Für Passwort-Manager: zu welchem Konto das neue Passwort gehört */}
      <input
        type="email"
        name="username"
        autoComplete="username"
        value={user.email}
        readOnly
        hidden
      />
      <TextField
        id={ids.current}
        label="Aktuelles Passwort"
        type={type}
        name="current-password"
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={values.current}
        error={errors.currentPassword}
        onChange={(event) => update({ current: event.target.value })}
      />
      <TextField
        id={ids.next}
        label="Neues Passwort"
        type={type}
        name="new-password"
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        hint="Mindestens 10 Zeichen, nicht deine E-Mail-Adresse. Am leichtesten zu merken sind ein paar Wörter, die nur du zusammen kennst."
        value={values.next}
        error={errors.newPassword}
        onChange={(event) => update({ next: event.target.value })}
      />
      <TextField
        id={ids.repeat}
        label="Neues Passwort wiederholen"
        type={type}
        name="new-password-repeat"
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={values.repeat}
        error={errors.repeat}
        onChange={(event) => update({ repeat: event.target.value })}
      />
      <Checkbox
        label="Passwörter anzeigen"
        checked={show}
        onChange={(event) => setShow(event.target.checked)}
      />
      {errors.notice && (
        <Notice variant="danger" role="alert">
          {errors.notice}
        </Notice>
      )}
      <ErrorSummary count={fieldCount} />
      {/* Bei 200 % Schrift am Handy passt „Passwort ändern“ nicht in eine Zeile: dann bricht der
          Text in der Schaltfläche um, statt die Seite seitlich scrollen zu lassen (INT-14) */}
      <Button
        type="submit"
        size="lg"
        className="h-auto! min-h-14 self-start py-2 whitespace-normal! max-md:w-full md:min-h-13"
        loading={change.isPending}
        loadingLabel="Passwort wird geändert"
      >
        Passwort ändern
      </Button>
    </form>
  );
}

/** Antwort des Servers als Fehler am Feld; ohne Antwort ein Hinweis. */
function serverErrors(error: unknown): FormErrors {
  if (!(error instanceof ApiError)) {
    return {
      notice:
        'Keine Verbindung zum Server. Versuch es noch einmal. Meldet dich die App danach ab, gilt schon das neue Passwort.',
    };
  }
  if (error.status === 400) {
    const errors: FormErrors = {};
    const sent = fieldErrors(error) ?? {};
    if (sent.currentPassword) errors.currentPassword = sent.currentPassword;
    if (sent.newPassword) errors.newPassword = sent.newPassword;
    if (Object.keys(errors).length === 0) {
      errors.notice =
        'Der Server hat die Eingaben nicht angenommen. Prüfe sie und versuch es noch einmal.';
    }
    return errors;
  }
  return { notice: 'Der Server konnte dein Passwort gerade nicht ändern. Versuch es noch einmal.' };
}
