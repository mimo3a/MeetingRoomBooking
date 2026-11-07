import type { FormErrors } from '@/admin/facilityForms';
import { passwordProblem } from '@/auth/passwordPolicy';

/** Eingaben des Formulars „Passwort ändern“ (INT-14). */
export interface PasswordChangeValues {
  current: string;
  next: string;
  repeat: string;
}
export const EMPTY_PASSWORD_CHANGE: PasswordChangeValues = { current: '', next: '', repeat: '' };

/** Prüft vor dem Senden, was ohne Server geht; die Schlüssel heißen wie die Felder der API. */
export function validatePasswordChange(values: PasswordChangeValues, email: string): FormErrors {
  const errors: FormErrors = {};
  if (!values.current) errors.currentPassword = 'Gib dein aktuelles Passwort ein.';
  const problem = passwordProblem(values.next, email);
  if (problem)
    errors.newPassword =
      problem === 'Gib ein Passwort ein.' ? 'Gib ein neues Passwort ein.' : problem;
  else if (values.next === values.current) {
    errors.newPassword = 'Das neue Passwort muss sich vom aktuellen unterscheiden.';
  }
  if (!errors.newPassword && values.repeat !== values.next) {
    errors.repeat = 'Die beiden neuen Passwörter sind nicht gleich. Tipp das neue noch einmal.';
  }
  return errors;
}
