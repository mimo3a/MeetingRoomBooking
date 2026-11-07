import type { AdminUser, CreateUserRequest, UpdateUserRequest } from '@/api/users';
import { isEmailAddress } from '@/admin/users';
import type { Role } from '@/auth/types';
import { passwordProblem } from '@/auth/passwordPolicy';
import { json, type FakeApiOverrides } from '@/test/fakeApi';

type FakeHandler = NonNullable<FakeApiOverrides['other']>;

/** Konto im Speicher: wie `AdminUser`, dazu das Passwort im Klartext (nur im Test). */
export interface FakeAccount extends AdminUser {
  password: string;
}

const DEMO = 'demo1234';

/**
 * Konten wie im Seed (IDs wie `users` in `fakeApi.ts`), dazu ein deaktiviertes. Das Demo-Passwort
 * ist kürzer als die neue Regel: sie gilt nur für neue Passwörter, wie im Backend.
 */
export const seedAccounts: FakeAccount[] = [
  {
    id: 1,
    name: 'Admin Demo',
    email: 'admin@demo.mci.local',
    role: 'ADMIN',
    active: true,
    password: DEMO,
  },
  {
    id: 2,
    name: 'Lena Lehrende',
    email: 'lena@demo.mci.local',
    role: 'USER',
    active: true,
    password: DEMO,
  },
  {
    id: 3,
    name: 'Max Mitarbeiter',
    email: 'max@demo.mci.local',
    role: 'USER',
    active: true,
    password: DEMO,
  },
  {
    id: 4,
    name: 'Sara Studentin',
    email: 'sara@demo.mci.local',
    role: 'STUDENT',
    active: true,
    password: DEMO,
  },
  {
    id: 6,
    name: 'Inge Inaktiv',
    email: 'inge@demo.mci.local',
    role: 'USER',
    active: false,
    password: DEMO,
  },
];

export interface FakeUsersApi {
  /** Aktueller Stand; Tests können ihn lesen und vorab ändern. */
  accounts: FakeAccount[];
  /**
   * Buchungen, die das Deaktivieren storniert hat (ID der Person je Aufruf); die Buchungen selbst
   * liegen im Ersatz für Buchungen (`fakeApi.ts`).
   */
  deactivated: number[];
  /** Für `installFakeApi({ other: users.handle })`. */
  handle: FakeHandler;
}

function problem(status: number, detail: string, extra: Record<string, unknown> = {}) {
  return json(status, { type: 'about:blank', status, detail, ...extra });
}

function invalid(errors: Record<string, string>) {
  return problem(400, 'Die Eingaben sind ungültig.', { title: 'Ungültige Eingabe', errors });
}

const ROLES: Role[] = ['ADMIN', 'USER', 'STUDENT'];

/** `@RequestParam Boolean` wie Springs `StringToBooleanConverter`; `undefined`: nicht lesbar (400). */
function booleanParam(raw: string | null): boolean | null | undefined {
  if (raw === null || raw === '') return null;
  const value = raw.trim().toLowerCase();
  if (['true', 'on', 'yes', '1'].includes(value)) return true;
  if (['false', 'off', 'no', '0'].includes(value)) return false;
  return undefined;
}

const response = ({ id, name, email, role, active }: FakeAccount): AdminUser => ({
  id,
  name,
  email,
  role,
  active,
});

/**
 * Nutzerverwaltung und eigenes Passwort für `installFakeApi` (INT-14), mit eigenem Stand je Aufruf.
 * Regeln wie im Backend (`UserAdminService`, `AuthService.changePassword`, `PasswordPolicy`):
 * - `GET /admin/users?q&role&active&page&size`: Suche in Name und E-Mail ohne Groß-/Kleinschreibung,
 *   alphabetisch nach Name, Seiten.
 * - `POST /admin/users`: Bean Validation (`errors`), Passwortregel an `password`, E-Mail
 *   klein und eindeutig (409 `EMAIL_TAKEN`).
 * - `PUT /admin/users/{id}`: wie Anlegen, ohne `active` bleibt der Status; am eigenen Konto 409
 *   `OWN_ACCOUNT` (deaktivieren, Rolle) bzw. 400 an `password`; der letzte aktive Admin 409
 *   `LAST_ADMIN`; 404 für unbekannte.
 * - `POST /admin/users/{id}/deactivate`, `/activate`: nur der Status, dieselben Schutzregeln.
 * - `POST /me/password`: aktuelles falsch 400 an `currentPassword`, Regel und „anders als bisher“
 *   an `newPassword`; Antwort wie eine Anmeldung mit dem Token `token-<id>` (wie `fakeApi.ts`).
 * Angemeldet ist, wessen Token `token-<id>` lautet (Standard: der Admin mit ID 1).
 */
export function createFakeUsersApi(): FakeUsersApi {
  const state = {
    accounts: structuredClone(seedAccounts),
    deactivated: [] as number[],
  };
  let nextId = 100;

  function fields(body: Partial<Record<keyof UpdateUserRequest, unknown>>, create: boolean) {
    const errors: Record<string, string> = {};
    const name = typeof body.name === 'string' ? body.name : '';
    const email = typeof body.email === 'string' ? body.email : '';
    if (!name.trim()) errors.name = 'Name fehlt.';
    else if (name.length > 100) errors.name = 'Höchstens 100 Zeichen.';
    if (!email.trim()) errors.email = 'E-Mail fehlt.';
    else if (email.length > 255) errors.email = 'Höchstens 255 Zeichen.';
    else if (!isEmailAddress(email)) errors.email = 'Keine gültige E-Mail-Adresse.';
    if (!ROLES.includes(body.role as Role)) errors.role = 'Rolle fehlt.';
    if (create && (typeof body.password !== 'string' || !body.password.trim())) {
      errors.password = 'Passwort fehlt.';
    }
    return errors;
  }

  const taken = (email: string, exceptId?: number) =>
    state.accounts.some((account) => account.id !== exceptId && account.email === email);
  const emailTaken = (email: string) =>
    problem(409, `Für ${email} gibt es schon ein Konto.`, {
      title: 'E-Mail-Adresse vergeben',
      code: 'EMAIL_TAKEN',
    });
  const conflict = (code: 'OWN_ACCOUNT' | 'LAST_ADMIN', detail: string) =>
    problem(409, detail, {
      title: code === 'OWN_ACCOUNT' ? 'Eigenes Konto' : 'Letzter Admin',
      code,
    });

  function list(query: URLSearchParams) {
    const text = (query.get('q') ?? '').trim().toLowerCase();
    const role = query.get('role');
    const active = booleanParam(query.get('active'));
    if (active === undefined) {
      return problem(400, `Failed to convert 'active' with value: '${query.get('active')}'`);
    }
    const page = Number(query.get('page') ?? 0);
    const size = Number(query.get('size') ?? 20);
    const hits = state.accounts
      .filter(
        (account) =>
          !text ||
          account.name.toLowerCase().includes(text) ||
          account.email.toLowerCase().includes(text),
      )
      .filter((account) => !role || account.role === role)
      .filter((account) => active === null || account.active === active)
      .sort(
        (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase(), 'de') || a.id - b.id,
      );
    return json(200, {
      content: hits.slice(page * size, page * size + size).map(response),
      page,
      size,
      totalElements: hits.length,
      totalPages: Math.ceil(hits.length / size),
    });
  }

  const handle: FakeHandler = ({ url, init, headers }) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const body = (init?.body ? JSON.parse(String(init.body)) : {}) as Record<string, unknown>;
    const token = headers.get('Authorization')?.replace('Bearer ', '');
    const me =
      state.accounts.find((account) => token === `token-${account.id}`) ?? state.accounts[0]!;

    if (path === '/me/password' && method === 'POST') {
      const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const next = typeof body.newPassword === 'string' ? body.newPassword : '';
      const errors: Record<string, string> = {};
      if (!current.trim()) errors.currentPassword = 'Gib dein aktuelles Passwort ein.';
      if (!next.trim()) errors.newPassword = 'Gib ein neues Passwort ein.';
      if (Object.keys(errors).length > 0) return invalid(errors);
      if (current !== me.password) {
        return invalid({ currentPassword: 'Das aktuelle Passwort stimmt nicht.' });
      }
      const policy = passwordProblem(next, me.email);
      if (policy) return invalid({ newPassword: policy });
      if (next === me.password) {
        return invalid({ newPassword: 'Das neue Passwort muss sich vom aktuellen unterscheiden.' });
      }
      me.password = next;
      return json(200, {
        accessToken: `token-${me.id}`,
        tokenType: 'Bearer',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        user: { id: me.id, name: me.name, email: me.email, role: me.role },
      });
    }

    if (path === '/admin/users' && method === 'GET') return list(url.searchParams);
    if (path === '/admin/users' && method === 'POST') {
      const request = body as Partial<CreateUserRequest>;
      const errors = fields(request, true);
      if (Object.keys(errors).length > 0) return invalid(errors);
      const email = request.email!.trim().toLowerCase();
      const policy = passwordProblem(request.password!, email);
      if (policy) return invalid({ password: policy });
      if (taken(email)) return emailTaken(email);
      const account: FakeAccount = {
        id: nextId++,
        name: request.name!.trim(),
        email,
        role: request.role!,
        active: true,
        password: request.password!,
      };
      state.accounts.push(account);
      return json(201, response(account));
    }

    /** `UserAdminService.checkOwnAccount` und `checkLastAdmin`; `undefined`, wenn es passt. */
    function guard(account: FakeAccount, role: Role, active: boolean) {
      if (account.id === me.id) {
        if (!active)
          return conflict('OWN_ACCOUNT', 'Dein eigenes Konto kannst du nicht deaktivieren.');
        if (role !== account.role) {
          return conflict(
            'OWN_ACCOUNT',
            'Deine eigene Rolle kannst du nicht ändern. Das kann nur ein anderer Admin.',
          );
        }
      }
      const activeAdmins = state.accounts.filter((entry) => entry.role === 'ADMIN' && entry.active);
      if (
        account.role === 'ADMIN' &&
        account.active &&
        (role !== 'ADMIN' || !active) &&
        activeAdmins.length <= 1
      ) {
        return conflict(
          'LAST_ADMIN',
          `${account.name} ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.`,
        );
      }
      return undefined;
    }

    const status = path.match(/^\/admin\/users\/(\d+)\/(deactivate|activate)$/);
    if (status && method === 'POST') {
      const target = state.accounts.find((entry) => entry.id === Number(status[1]));
      if (!target) return problem(404, `Konto ${status[1]} existiert nicht.`);
      const active = status[2] === 'activate';
      const refused = guard(target, target.role, active);
      if (refused) return refused;
      if (target.active && !active) state.deactivated.push(target.id);
      target.active = active;
      return json(200, response(target));
    }

    const match = path.match(/^\/admin\/users\/(\d+)$/);
    if (!match) return undefined;
    const id = Number(match[1]);
    const account = state.accounts.find((entry) => entry.id === id);
    if (method !== 'GET' && method !== 'PUT') {
      return problem(405, `Method '${method}' is not supported.`);
    }
    if (!account) return problem(404, `Konto ${id} existiert nicht.`);
    if (method === 'GET') return json(200, response(account));

    const request = body as Partial<UpdateUserRequest>;
    const errors = fields(request, false);
    if (Object.keys(errors).length > 0) return invalid(errors);
    const role = request.role!;
    // Ohne `active` bleibt der Status, wie er gespeichert ist
    const active = typeof request.active === 'boolean' ? request.active : account.active;
    const refused = guard(account, role, active);
    if (refused) return refused;
    if (account.id === me.id && request.password != null) {
      return invalid({
        password: 'Dein eigenes Passwort änderst du unter „Konto“, mit deinem aktuellen Passwort.',
      });
    }
    const email = request.email!.trim().toLowerCase();
    if (email !== account.email && taken(email, id)) return emailTaken(email);
    if (request.password != null) {
      const policy = passwordProblem(request.password, email);
      if (policy) return invalid({ password: policy });
      account.password = request.password;
    }
    if (account.active && !active) state.deactivated.push(id);
    Object.assign(account, { name: request.name!.trim(), email, role, active });
    return json(200, response(account));
  };

  return {
    get accounts() {
      return state.accounts;
    },
    set accounts(value) {
      state.accounts = value;
    },
    get deactivated() {
      return state.deactivated;
    },
    handle,
  };
}
