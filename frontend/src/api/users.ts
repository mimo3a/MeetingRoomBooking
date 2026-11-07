import type { QueryClient } from '@tanstack/react-query';
import { ApiError, apiFetch } from '@/api/client';
import type { Problem } from '@/api/admin';
import type { LoginResponse, Role } from '@/auth/types';

/**
 * Nutzerverwaltung (`/admin/users`, nur Admin) und das eigene Passwort (`POST /me/password`), INT-14.
 * Gelöscht wird kein Konto: deaktiviert wird mit `POST /admin/users/{id}/deactivate`.
 */

/** Konto aus Sicht der Verwaltung (`AdminUserResponse`), ohne Passwort. */
export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

/** Seite der Nutzerliste (`AdminUserPageResponse`), alphabetisch nach Name. */
export interface AdminUserPage {
  content: AdminUser[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Filter von `GET /admin/users`; leer schränkt nicht ein. `q` sucht in Name und E-Mail. */
export interface AdminUserFilter {
  q?: string;
  role?: Role;
  active?: boolean;
  page?: number;
  size?: number;
}

/** `CreateUserRequest`: Startpasswort nach der Passwortregel (`auth/passwordPolicy.ts`). */
export interface CreateUserRequest {
  name: string;
  email: string;
  role: Role;
  password: string;
}

/**
 * `UpdateUserRequest`: PUT ersetzt Name, E-Mail und Rolle; `password` nur für ein neues. Ohne
 * `active` bleibt der Status, wie er gerade gespeichert ist: Das Formular schickt ihn nie mit,
 * damit es ein inzwischen deaktiviertes Konto nicht wieder aktiviert.
 */
export interface UpdateUserRequest {
  name: string;
  email: string;
  role: Role;
  active?: boolean;
  password: string | null;
}

/** `code` eines 409 der Nutzerverwaltung (`UserConflictException.Code`). */
export type UserConflictCode = 'EMAIL_TAKEN' | 'OWN_ACCOUNT' | 'LAST_ADMIN';

/** Seitengröße der Liste; das Backend erlaubt höchstens 100. */
export const ADMIN_USERS_PAGE_SIZE = 20;

export const userKeys = {
  all: ['admin-users'] as const,
  list: (filter: AdminUserFilter) => ['admin-users', filter] as const,
};

export async function fetchAdminUsers(filter: AdminUserFilter): Promise<AdminUserPage> {
  const params = new URLSearchParams();
  if (filter.q?.trim()) params.set('q', filter.q.trim());
  if (filter.role) params.set('role', filter.role);
  if (filter.active !== undefined) params.set('active', String(filter.active));
  params.set('page', String(filter.page ?? 0));
  params.set('size', String(filter.size ?? ADMIN_USERS_PAGE_SIZE));
  const page = await apiFetch<AdminUserPage | undefined>(`/admin/users?${params}`);
  // Ein fremder Proxy antwortet auch mit 200: ohne Liste lieber ein Fehler als ein Absturz
  if (!page || !Array.isArray(page.content))
    throw new Error('GET /admin/users lieferte keine Seite.');
  return page;
}

export function createUser(request: CreateUserRequest): Promise<AdminUser> {
  return apiFetch<AdminUser>('/admin/users', { method: 'POST', body: JSON.stringify(request) });
}

export function updateUser(id: number, request: UpdateUserRequest): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(request),
  });
}

/**
 * Deaktiviert oder aktiviert ein Konto und ändert sonst nichts (`POST …/deactivate`, `…/activate`).
 * So setzt eine veraltete Zeile der Liste keine Rolle, E-Mail oder Namen zurück, die ein anderer
 * Admin inzwischen gespeichert hat. Die Antwort ist das Konto, wie es jetzt gespeichert ist.
 */
export function setUserActive(id: number, active: boolean): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${id}/${active ? 'activate' : 'deactivate'}`, {
    method: 'POST',
  });
}

/**
 * Ändert das eigene Passwort. Die Antwort ist eine neue Anmeldung: Das bisherige Token gilt danach
 * nicht mehr (auch auf allen anderen Geräten nicht), weiter geht es mit dem neuen.
 */
export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<LoginResponse> {
  const response = await apiFetch<Partial<LoginResponse> | undefined>('/me/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (typeof response?.accessToken !== 'string' || !response.accessToken || !response.user) {
    // Wie ein 502: es kam eine Antwort, aber keine brauchbare
    throw new ApiError(502, response);
  }
  return response as LoginResponse;
}

/** `code` eines 409 der Nutzerverwaltung, sonst `undefined`. */
export function userConflictCode(error: unknown): UserConflictCode | undefined {
  if (!(error instanceof ApiError) || error.status !== 409) return undefined;
  const code = (error.body as (Problem & { code?: unknown }) | undefined)?.code;
  return code === 'EMAIL_TAKEN' || code === 'OWN_ACCOUNT' || code === 'LAST_ADMIN'
    ? code
    : undefined;
}

/**
 * Nach jeder Änderung an einem Konto: alle Seiten der Liste neu laden. Erfüllt sich, wenn die
 * sichtbare Liste neu da ist (auch wenn das scheitert), damit der Fokus danach eine Zeile findet.
 */
export function refreshUsers(client: QueryClient): Promise<void> {
  return client.invalidateQueries({ queryKey: userKeys.all });
}
