'use strict';

/**
 * Nutzerverwaltung und eigenes Passwort im Ersatz-Backend (INT-14), als eigenes Modul neben
 * `server.cjs`. Regeln, DTOs und Meldungen wie im Backend (`identity/UserAdminService`,
 * `AuthService.changePassword`, `PasswordPolicy`, `AccountTokenValidator`):
 * - `GET /api/v1/admin/users?q=&role=&active=&page=&size=`: Suche in Name und E-Mail ohne
 *   Groß-/Kleinschreibung, alphabetisch nach Name, Seiten (höchstens 100).
 * - `POST /api/v1/admin/users`: Bean Validation (`errors`), Passwortregel an `password`, E-Mail
 *   klein geschrieben und eindeutig (409 `EMAIL_TAKEN`).
 * - `GET`/`PUT /api/v1/admin/users/{id}`: ändern wie anlegen, Passwort optional. Am eigenen Konto
 *   409 `OWN_ACCOUNT` (deaktivieren, Rolle) bzw. 400 an `password`; der letzte aktive Admin 409
 *   `LAST_ADMIN`. Deaktivieren storniert die aktiven Buchungen der Person. Kein DELETE (405).
 * - `POST /api/v1/me/password`: aktuelles Passwort falsch 400 an `currentPassword`, Regel und
 *   „anders als bisher“ an `newPassword`; Antwort wie die Anmeldung, mit neuem Token.
 *
 * Wie im Backend gilt ein Token nur, solange das Konto aktiv ist und Rolle und Passwort dieselben
 * sind (`server.cjs`, `userFromToken`): Dafür zählt jedes Konto hier `passwordVersion` hoch, wenn
 * es ein neues Passwort bekommt. Ein Konto ohne eigenes `password` hat das der Testnutzer.
 */

const MAX_PAGE_SIZE = 100;
const MIN_LENGTH = 10;
const MAX_BYTES = 72;
const ROLES = ['ADMIN', 'USER', 'STUDENT'];
/** Wie `UserRequests.EMAIL_PATTERN`. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** `PasswordPolicy.problem`: Satz für das Feld oder `null`. */
function passwordProblem(password, email) {
  if (password == null || password.trim() === '') return 'Gib ein Passwort ein.';
  if ([...password].length < MIN_LENGTH) return `Mindestens ${MIN_LENGTH} Zeichen.`;
  if (Buffer.byteLength(password, 'utf8') > MAX_BYTES) {
    return `Zu lang: höchstens ${MAX_BYTES} Zeichen, Umlaute und Sonderzeichen zählen mehrfach.`;
  }
  const candidate = password.trim().toLowerCase();
  const address = email.trim().toLowerCase();
  const at = address.indexOf('@');
  if (candidate === address || (at > 0 && candidate === address.slice(0, at))) {
    return 'Darf nicht die E-Mail-Adresse sein, auch nicht der Teil vor dem @.';
  }
  return null;
}

/**
 * Baut die Routen. `ctx` kommt aus `createFakeApi`: Zugriff auf den aktuellen Stand (`db()`, nach
 * `reset` ein neuer), Uhr, Fehler, Antworten und die Anmeldung wie dort.
 */
function createUserAdmin(ctx) {
  const { db, now, Problem, invalid, invalidField, ok, created, longParam, intParam } = ctx;
  const { readString, readEnum, readBoolean, issueLogin, isActiveAt, defaultPassword } = ctx;

  const response = ({ id, name, email, role, active }) => ({ id, name, email, role, active });
  const conflict = (code, title, detail) => new Problem(409, detail, { title, code });
  const emailTaken = (email) =>
    conflict('EMAIL_TAKEN', 'E-Mail-Adresse vergeben', `Für ${email} gibt es schon ein Konto.`);
  const passwordOf = (user) => user.password ?? defaultPassword;

  function userFor(id) {
    const user = db().users.find((candidate) => candidate.id === id);
    if (!user) throw new Problem(404, `Konto ${id} existiert nicht.`);
    return user;
  }

  /** Bean Validation von `CreateUserRequest`/`UpdateUserRequest`, Body in der Reihenfolge der Felder. */
  function readRequest(body, create) {
    const name = readString(body.name);
    const email = readString(body.email);
    const role = readEnum(body.role, ROLES);
    const password = readString(body.password);
    const active = create ? true : readBoolean(body.active);
    const errors = {};
    if (name == null || name.trim() === '') errors.name = 'Name fehlt.';
    else if (name.length > 100) errors.name = 'Höchstens 100 Zeichen.';
    if (email == null || email.trim() === '') errors.email = 'E-Mail fehlt.';
    else if (email.length > 255) errors.email = 'Höchstens 255 Zeichen.';
    else if (!EMAIL_PATTERN.test(email)) errors.email = 'Keine gültige E-Mail-Adresse.';
    if (role == null) errors.role = 'Rolle fehlt.';
    if (create && (password == null || password.trim() === '')) errors.password = 'Passwort fehlt.';
    if (!create && active == null) errors.active = 'Status fehlt.';
    if (Object.keys(errors).length > 0) throw invalid(errors);
    return { name: name.trim(), email: email.trim().toLowerCase(), role, password, active };
  }

  const taken = (email, exceptId) =>
    db().users.some((user) => user.id !== exceptId && user.email.toLowerCase() === email);

  function listUsers({ params }) {
    const text = (params.get('q') ?? '').trim().toLowerCase();
    const role = params.get('role');
    if (role !== null && !ROLES.includes(role)) {
      throw new Problem(400, `Failed to convert 'role' with value: '${role}'`);
    }
    const active = params.get('active');
    const page = intParam(params, 'page', 0);
    const size = intParam(params, 'size', 20);
    if (page < 0) throw invalidField('page', 'page darf nicht negativ sein.');
    if (size < 1 || size > MAX_PAGE_SIZE) {
      throw invalidField('size', `size muss zwischen 1 und ${MAX_PAGE_SIZE} liegen.`);
    }
    const hits = db()
      .users.filter(
        (user) =>
          !text ||
          user.name.toLowerCase().includes(text) ||
          user.email.toLowerCase().includes(text),
      )
      .filter((user) => role === null || user.role === role)
      .filter((user) => active === null || String(user.active) === active)
      .sort(
        (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase(), 'en') || a.id - b.id,
      );
    return ok({
      content: hits.slice(page * size, page * size + size).map(response),
      page,
      size,
      totalElements: hits.length,
      totalPages: Math.ceil(hits.length / size),
    });
  }

  function createUser({ body }) {
    const request = readRequest(body, true);
    const problem = passwordProblem(request.password, request.email);
    if (problem) throw invalidField('password', problem);
    if (taken(request.email)) throw emailTaken(request.email);
    const state = db();
    state.nextId.user ??= Math.max(0, ...state.users.map((user) => user.id)) + 1;
    const user = {
      id: state.nextId.user++,
      name: request.name,
      email: request.email,
      role: request.role,
      active: true,
      password: request.password,
      passwordVersion: 0,
    };
    state.users.push(user);
    return created(response(user));
  }

  function updateUser({ match, body, user: actor }) {
    const id = longParam('id', match[1]);
    const request = readRequest(body, false);
    const user = userFor(id);
    if (user.id === actor.id) {
      if (!request.active) {
        throw conflict(
          'OWN_ACCOUNT',
          'Eigenes Konto',
          'Dein eigenes Konto kannst du nicht deaktivieren.',
        );
      }
      if (request.role !== user.role) {
        throw conflict(
          'OWN_ACCOUNT',
          'Eigenes Konto',
          'Deine eigene Rolle kannst du nicht ändern. Das kann nur ein anderer Admin.',
        );
      }
      if (request.password != null) {
        throw invalidField(
          'password',
          'Dein eigenes Passwort änderst du unter „Konto“, mit deinem aktuellen Passwort.',
        );
      }
    }
    const activeAdmins = db().users.filter((entry) => entry.role === 'ADMIN' && entry.active);
    const takesAdmin = request.role !== 'ADMIN' || !request.active;
    if (user.role === 'ADMIN' && user.active && takesAdmin && activeAdmins.length <= 1) {
      throw conflict(
        'LAST_ADMIN',
        'Letzter Admin',
        `${user.name} ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.`,
      );
    }
    if (request.email !== user.email.toLowerCase() && taken(request.email, id)) {
      throw emailTaken(request.email);
    }
    if (request.password != null) {
      const problem = passwordProblem(request.password, request.email);
      if (problem) throw invalidField('password', problem);
    }

    const deactivated = user.active && !request.active;
    Object.assign(user, {
      name: request.name,
      email: request.email,
      role: request.role,
      active: request.active,
    });
    if (request.password != null) {
      user.password = request.password;
      user.passwordVersion = (user.passwordVersion ?? 0) + 1;
    }
    if (deactivated) {
      // `BookingService.cancelAllActiveOf`: aktive Buchungen der Person storniert der Admin
      const at = now();
      for (const booking of db().bookings) {
        if (booking.userId === id && isActiveAt(booking, at)) booking.status = 'CANCELLED';
      }
    }
    return ok(response(user));
  }

  function changePassword({ body, user }) {
    const current = readString(body.currentPassword);
    const next = readString(body.newPassword);
    const errors = {};
    if (current == null || current.trim() === '') {
      errors.currentPassword = 'Gib dein aktuelles Passwort ein.';
    }
    if (next == null || next.trim() === '') errors.newPassword = 'Gib ein neues Passwort ein.';
    if (Object.keys(errors).length > 0) throw invalid(errors);
    if (current !== passwordOf(user)) {
      throw invalidField('currentPassword', 'Das aktuelle Passwort stimmt nicht.');
    }
    const problem = passwordProblem(next, user.email);
    if (problem) throw invalidField('newPassword', problem);
    if (next === passwordOf(user)) {
      throw invalidField('newPassword', 'Das neue Passwort muss sich vom aktuellen unterscheiden.');
    }
    user.password = next;
    user.passwordVersion = (user.passwordVersion ?? 0) + 1;
    return ok(issueLogin(user));
  }

  return {
    routes: [
      ['GET', /^\/api\/v1\/admin\/users$/, 'admin', listUsers],
      ['POST', /^\/api\/v1\/admin\/users$/, 'admin', createUser],
      [
        'GET',
        /^\/api\/v1\/admin\/users\/([^/]+)$/,
        'admin',
        ({ match }) => ok(response(userFor(longParam('id', match[1])))),
      ],
      ['PUT', /^\/api\/v1\/admin\/users\/([^/]+)$/, 'admin', updateUser],
      ['POST', /^\/api\/v1\/me\/password$/, 'user', changePassword],
    ],
    withBody: [createUser, updateUser, changePassword],
    passwordOf,
  };
}

module.exports = { createUserAdmin, passwordProblem };
