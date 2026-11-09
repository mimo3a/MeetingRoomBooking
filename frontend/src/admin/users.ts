import { fieldErrors, problemDetail } from '@/api/admin';
import { ADMIN_BOOKINGS_MAX_SIZE, type AdminBookingFilter } from '@/api/bookings';
import { ApiError } from '@/api/client';
import {
  ADMIN_USERS_PAGE_SIZE,
  userConflictCode,
  type AdminUser,
  type AdminUserFilter,
  type CreateUserRequest,
  type UpdateUserRequest,
} from '@/api/users';
import type { FormErrors } from '@/admin/facilityForms';
import { passwordProblem } from '@/auth/passwordPolicy';
import type { Role } from '@/auth/types';

/*
 * Rechnen und Texte der Seite „Nutzer“ in der Verwaltung (INT-14), ohne React.
 */

// ---------- Filter in der Adresse ----------

/**
 * Filter der Liste in der Adresse, damit Zurück, Neu laden und ein geteilter Link dieselbe Liste
 * zeigen. Deutsche Namen wie in „Alle Buchungen“: `suche` (Teil von Name oder E-Mail), `rolle`,
 * `status`, `seite` ab 1.
 */
export interface UserSearch {
  text: string;
  role?: Role;
  active?: boolean;
  /** Seite ab 0. */
  page: number;
}

/** Rolle in der Adresse; lesbar statt der Werte der API. */
export const roleParam: Record<Role, string> = {
  ADMIN: 'admin',
  USER: 'mitarbeitende',
  STUDENT: 'studierende',
};

export function readUserSearch(params: URLSearchParams): UserSearch {
  const role = (Object.keys(roleParam) as Role[]).find(
    (candidate) => roleParam[candidate] === params.get('rolle'),
  );
  const status = params.get('status');
  const page = Number(params.get('seite'));
  return {
    text: params.get('suche') ?? '',
    role,
    active: status === 'aktiv' ? true : status === 'deaktiviert' ? false : undefined,
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
  };
}

export function isDefaultUserSearch(search: UserSearch): boolean {
  return !search.text.trim() && search.role === undefined && search.active === undefined;
}

/** Abfrage für `GET /admin/users`; `text` ist die Suche nach der Pause beim Tippen. */
export function userFilter(search: UserSearch, text: string): AdminUserFilter {
  return {
    q: text.trim() || undefined,
    role: search.role,
    active: search.active,
    page: search.page,
    size: ADMIN_USERS_PAGE_SIZE,
  };
}

// ---------- Anzeige ----------

/** Reihenfolge und Beschreibung der Rollen im Formular (CLAUDE.md, Rollenmodell). */
export const roleOptions: { value: Role; description: string }[] = [
  { value: 'USER', description: 'Bucht alle Räume.' },
  {
    value: 'STUDENT',
    description: 'Bucht und sieht nur Räume, die für Studierende freigegeben sind.',
  },
  {
    value: 'ADMIN',
    description: 'Wie Mitarbeitende, dazu Verwaltung, Statistik und alle Buchungen.',
  },
];

export function accountCount(count: number): string {
  return count === 1 ? '1 Konto' : `${count} Konten`;
}

/**
 * Buchungen, die das Deaktivieren storniert, für die Zahl in der Rückfrage: alle der Person, die
 * nach `from` enden (die Rückfrage zählt davon die aktiven, `booking/bookingState.ts`).
 */
export function upcomingBookingsFilter(userId: number, from: Date): AdminBookingFilter {
  return { user: userId, from, page: 0, size: ADMIN_BOOKINGS_MAX_SIZE };
}

export const userIds = {
  create: 'user-create',
  listHeading: 'user-list-heading',
  edit: (id: number) => `user-${id}-edit`,
  status: (id: number) => `user-${id}-status`,
};

// ---------- Formular ----------

/** Wie `CreateUserRequest`/`UpdateUserRequest` im Backend. */
export const userLimits = { name: 100, email: 255 };

/** Wie `UserRequests.EMAIL_PATTERN`: ein Punkt nach dem @, keine Leerzeichen. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/*
 * Dazu wie `@Email` von Hibernate (`AbstractEmailValidator`, `DomainNameUtil`): vor dem @ höchstens
 * 64 Zeichen, Teile aus erlaubten Zeichen mit einzelnen Punkten dazwischen (oder in
 * Anführungszeichen); danach Teile mit höchstens 63 Zeichen, die nicht mit einem Bindestrich
 * beginnen oder enden, mit einzelnen Punkten dazwischen und keinem am Ende, oder eine IPv4-Adresse in
 * eckigen Klammern. Ohne Flag `u`, damit Zeichen wie in Java (UTF-16) zählen.
 */
const LOCAL_ATOM = String.raw`(?:[a-z0-9!#$%&'*+/=?^_${'`'}{|}~\u0080-￿-]+|"(?:[a-z0-9!#$%&'*.(),<>\[\]:; @+/=?^_${'`'}{|}~\u0080-￿-]|\\\\|\\")+")`;
const LOCAL_PART = new RegExp(String.raw`^${LOCAL_ATOM}(?:\.${LOCAL_ATOM})*$`, 'i');
const DOMAIN_CHAR = String.raw`[a-z\u0080-￿0-9!#$%&'*+/=?^_${'`'}{|}~]`;
const DOMAIN_LABEL = `(?:${DOMAIN_CHAR}-*)*${DOMAIN_CHAR}+`;
const DOMAIN = new RegExp(
  String.raw`^(?:${DOMAIN_LABEL}(?:\.${DOMAIN_LABEL})*|\[[0-9]{1,3}(?:\.[0-9]{1,3}){3}\])$`,
  'i',
);

/**
 * Ob das Backend die Adresse annimmt (`@Email` und `UserRequests.EMAIL_PATTERN`). Dieselben
 * Beispiele prüft `UserRequestsEmailTest` im Backend; die Ersatz-Backends nutzen dieselbe Regel.
 */
export function isEmailAddress(value: string): boolean {
  if (!EMAIL_PATTERN.test(value)) return false;
  const at = value.lastIndexOf('@');
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || !LOCAL_PART.test(local)) return false;
  if (domain.endsWith('.') || !DOMAIN.test(domain)) return false;
  return domain.startsWith('[') || domain.split('.').every((label) => label.length <= 63);
}

export interface UserValues {
  name: string;
  email: string;
  role: Role;
  /** Beim Anlegen das Startpasswort, beim Bearbeiten ein neues (leer: bleibt). */
  password: string;
}

/** Wer bearbeitet wird: neues Konto, fremdes oder das eigene (dann ohne Rolle und Passwort). */
export type UserFormMode = 'create' | 'edit' | 'own';

export function userValues(user?: AdminUser): UserValues {
  return {
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? 'USER',
    password: '',
  };
}

export function validateUser(values: UserValues, mode: UserFormMode): FormErrors {
  const errors: FormErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  if (!name) errors.name = 'Gib einen Namen ein.';
  else if (name.length > userLimits.name) {
    errors.name = `Höchstens ${userLimits.name} Zeichen, du hast ${name.length}.`;
  }
  if (!email) errors.email = 'Gib die E-Mail-Adresse ein.';
  else if (email.length > userLimits.email) {
    errors.email = `Höchstens ${userLimits.email} Zeichen, du hast ${email.length}.`;
  } else if (!isEmailAddress(email)) {
    errors.email = 'Das ist keine gültige E-Mail-Adresse, zum Beispiel „name@mci.edu“.';
  }
  if (mode === 'create' || (mode === 'edit' && values.password !== '')) {
    const problem = passwordProblem(values.password, email);
    if (problem) errors.password = problem;
  }
  return errors;
}

export function toCreateRequest(values: UserValues): CreateUserRequest {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    role: values.role,
    password: values.password,
  };
}

/**
 * Ohne `active`: Der Status bleibt, wie er gerade gespeichert ist (deaktivieren und aktivieren
 * gehen über die Zeile). So aktiviert das Formular kein Konto, das inzwischen deaktiviert wurde.
 */
export function toUpdateRequest(values: UserValues): UpdateUserRequest {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    role: values.role,
    password: values.password === '' ? null : values.password,
  };
}

const NO_CONNECTION =
  'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.';
const NO_ADMIN = 'Dafür brauchst du eine gültige Anmeldung als Admin.';
const FORM_FIELDS = ['name', 'email', 'role', 'password'];

/**
 * Übersetzt die Antwort aufs Speichern in Fehler am Feld: 400 bringt die Felder mit (`errors`),
 * 409 `EMAIL_TAKEN` gehört an die E-Mail, die Schutzregeln (`OWN_ACCOUNT`, `LAST_ADMIN`) stehen als
 * Hinweis unter dem Formular. Alles andere wird ebenfalls ein Hinweis.
 */
export function userSaveErrors(error: unknown): FormErrors {
  if (!(error instanceof ApiError)) return { notice: NO_CONNECTION };
  if (error.status === 400) {
    const errors: FormErrors = {};
    const notices: string[] = [];
    for (const [field, message] of Object.entries(fieldErrors(error) ?? {})) {
      if (FORM_FIELDS.includes(field)) errors[field] ??= message;
      else notices.push(message);
    }
    if (notices.length > 0 || Object.keys(errors).length === 0) {
      errors.notice =
        notices.join(' ') ||
        'Der Server hat die Eingaben nicht angenommen. Prüfe sie und versuch es noch einmal.';
    }
    return errors;
  }
  const code = userConflictCode(error);
  if (code === 'EMAIL_TAKEN') {
    return { email: 'Für diese E-Mail-Adresse gibt es schon ein Konto. Such es in der Liste.' };
  }
  if (code) return { notice: guardText(error) };
  if (error.status === 409) {
    return {
      notice: problemDetail(error) ?? 'Die Änderung passt nicht zu den gespeicherten Daten.',
    };
  }
  if (error.status === 401 || error.status === 403) return { notice: NO_ADMIN };
  return { notice: 'Der Server konnte gerade nicht speichern. Versuch es noch einmal.' };
}

/**
 * Text zu einer Schutzregel: der Satz des Servers (er nennt beim letzten Admin die Person und beim
 * eigenen Konto, was nicht geht); fehlt er, ein eigener.
 */
export function guardText(error: unknown): string {
  const code = userConflictCode(error);
  const fallback =
    code === 'LAST_ADMIN'
      ? 'Das ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.'
      : code === 'OWN_ACCOUNT'
        ? 'Dein eigenes Konto kannst du nicht deaktivieren und deine Rolle nicht ändern. Das kann nur ein anderer Admin.'
        : 'Die Änderung passt nicht zu den gespeicherten Daten.';
  return problemDetail(error) ?? fallback;
}

/** Text zu einem gescheiterten Deaktivieren oder Aktivieren (Rückfrage in der Zeile). */
export function statusErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) return NO_CONNECTION;
  if (userConflictCode(error)) return guardText(error);
  if (error.status === 401 || error.status === 403) return NO_ADMIN;
  return 'Der Server konnte das Konto gerade nicht ändern. Versuch es noch einmal.';
}

/** Ob es das Konto nicht mehr gibt (404). */
export function isUserGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export const USER_GONE = 'Dieses Konto gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.';
