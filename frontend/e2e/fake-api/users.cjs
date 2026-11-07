'use strict';

/**
 * Nutzerverwaltung und eigenes Passwort im Ersatz-Backend (INT-14), als eigenes Modul neben
 * `server.cjs`. Regeln, DTOs und Meldungen wie im Backend (`identity/UserAdminService`,
 * `AuthService.changePassword`, `PasswordPolicy`, `AccountTokenValidator`):
 * - `GET /api/v1/admin/users?q=&role=&active=&page=&size=`: Suche in Name und E-Mail ohne
 *   Groß-/Kleinschreibung, alphabetisch nach Name, Seiten (höchstens 100).
 * - `POST /api/v1/admin/users`: Bean Validation (`errors`), Passwortregel an `password`, E-Mail
 *   klein geschrieben und eindeutig (409 `EMAIL_TAKEN`).
 * - `GET`/`PUT /api/v1/admin/users/{id}`: ändern wie anlegen, Passwort und Status optional (ohne
 *   `active` bleibt der Status). Am eigenen Konto 409 `OWN_ACCOUNT` (deaktivieren, Rolle) bzw. 400
 *   an `password`; der letzte aktive Admin 409 `LAST_ADMIN`. Deaktivieren storniert die aktiven
 *   Buchungen der Person. Kein DELETE (405).
 * - `POST /api/v1/admin/users/{id}/deactivate` und `/activate`: nur der Status, dieselben
 *   Schutzregeln; Name, E-Mail und Rolle bleiben, wie sie gespeichert sind.
 * - `POST /api/v1/me/password`: aktuelles Passwort falsch 400 an `currentPassword`, Regel und
 *   „anders als bisher“ an `newPassword`; Antwort wie die Anmeldung, mit neuem Token.
 *
 * Wie im Backend gilt ein Token nur, solange das Konto aktiv ist, Rolle und Passwort dieselben sind
 * und seither keine Änderung die Sitzungen beendet hat (`server.cjs`, `userFromToken`): Dafür zählt
 * jedes Konto hier `passwordVersion` (Claim `pwv`) bei einem neuen Passwort und `sessionVersion`
 * (Claim `sv`, Spalte `session_version`) bei jeder Änderung hoch, die Sitzungen beendet. Ein Konto
 * ohne eigenes `password` hat das der Testnutzer.
 */

const MAX_PAGE_SIZE = 100;
const MIN_LENGTH = 10;
const MAX_BYTES = 72;
const ROLES = ['ADMIN', 'USER', 'STUDENT'];
/** Wie `UserRequests.EMAIL_PATTERN`. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// Dazu wie `@Email` von Hibernate, Regel und Beispiele wie `isEmailAddress` in `src/admin/users.ts`
const LOCAL_ATOM = String.raw`(?:[a-z0-9!#$%&'*+/=?^_${'`'}{|}~\u0080-\uFFFF-]+|"(?:[a-z0-9!#$%&'*.(),<>\[\]:; @+/=?^_${'`'}{|}~\u0080-\uFFFF-]|\\\\|\\")+")`;
const LOCAL_PART = new RegExp(String.raw`^${LOCAL_ATOM}(?:\.${LOCAL_ATOM})*$`, 'i');
const DOMAIN_CHAR = String.raw`[a-z\u0080-\uFFFF0-9!#$%&'*+/=?^_${'`'}{|}~]`;
const DOMAIN_LABEL = `(?:${DOMAIN_CHAR}-*)*${DOMAIN_CHAR}+`;
const DOMAIN = new RegExp(
  String.raw`^(?:${DOMAIN_LABEL}(?:\.${DOMAIN_LABEL})*|\[[0-9]{1,3}(?:\.[0-9]{1,3}){3}\])$`,
  'i',
);

/** `@Email` und `UserRequests.EMAIL_PATTERN` (Beispiele: `UserRequestsEmailTest`). */
function isEmailAddress(value) {
  if (!EMAIL_PATTERN.test(value)) return false;
  const at = value.lastIndexOf('@');
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || !LOCAL_PART.test(local)) return false;
  if (domain.endsWith('.') || !DOMAIN.test(domain)) return false;
  return domain.startsWith('[') || domain.split('.').every((label) => label.length <= 63);
}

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
  const { readString, readEnum, readBoolean, booleanParam, issueLogin, isActiveAt } = ctx;
  const { defaultPassword } = ctx;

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

  /**
   * Bean Validation von `CreateUserRequest`/`UpdateUserRequest`, Body in der Reihenfolge der Felder.
   * `active` fehlt beim Ändern: `null`, der Status bleibt.
   */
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
    else if (!isEmailAddress(email)) errors.email = 'Keine gültige E-Mail-Adresse.';
    if (role == null) errors.role = 'Rolle fehlt.';
    if (create && (password == null || password.trim() === '')) errors.password = 'Passwort fehlt.';
    if (Object.keys(errors).length > 0) throw invalid(errors);
    return { name: name.trim(), email: email.trim().toLowerCase(), role, password, active };
  }

  const taken = (email, exceptId) =>
    db().users.some((user) => user.id !== exceptId && user.email.toLowerCase() === email);

  function listUsers({ params }) {
    const text = (params.get('q') ?? '').trim().toLowerCase();
    // Wie Spring: leer ist kein Filter, `active` auch als 1/0, yes/no, on/off in jeder Schreibung
    const role = params.get('role') || null;
    if (role !== null && !ROLES.includes(role)) {
      throw new Problem(400, `Failed to convert 'role' with value: '${role}'`);
    }
    const active = booleanParam(params, 'active');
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
      .filter((user) => active === null || user.active === active)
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

  /** `UserAdminService.checkOwnAccount`: am eigenen Konto weder Status noch Rolle ändern. */
  function checkOwnAccount(user, role, active) {
    if (!active) {
      throw conflict(
        'OWN_ACCOUNT',
        'Eigenes Konto',
        'Dein eigenes Konto kannst du nicht deaktivieren.',
      );
    }
    if (role !== user.role) {
      throw conflict(
        'OWN_ACCOUNT',
        'Eigenes Konto',
        'Deine eigene Rolle kannst du nicht ändern. Das kann nur ein anderer Admin.',
      );
    }
  }

  /** `UserAdminService.checkLastAdmin`: danach gibt es noch einen aktiven Admin. */
  function checkLastAdmin(user, role, active) {
    const activeAdmins = db().users.filter((entry) => entry.role === 'ADMIN' && entry.active);
    const before = user.role === 'ADMIN' && user.active;
    if (before && !(role === 'ADMIN' && active) && activeAdmins.length <= 1) {
      throw conflict(
        'LAST_ADMIN',
        'Letzter Admin',
        `${user.name} ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.`,
      );
    }
  }

  /** `UserAdminService.apply`: speichern, Sitzungen beenden, beim Deaktivieren stornieren. */
  function apply(user, { name, email, role, active, password }) {
    const deactivated = user.active && !active;
    const sessionsEnd = password != null || role !== user.role || active !== user.active;
    Object.assign(user, { name, email, role, active });
    if (password != null) {
      user.password = password;
      user.passwordVersion = (user.passwordVersion ?? 0) + 1;
    }
    if (sessionsEnd) user.sessionVersion = (user.sessionVersion ?? 0) + 1;
    if (deactivated) {
      // `BookingService.cancelAllActiveOf`: aktive Buchungen der Person storniert der Admin
      const at = now();
      for (const booking of db().bookings) {
        if (booking.userId === user.id && isActiveAt(booking, at)) booking.status = 'CANCELLED';
      }
    }
    return ok(response(user));
  }

  function updateUser({ match, body, user: actor }) {
    const id = longParam('id', match[1]);
    const request = readRequest(body, false);
    const user = userFor(id);
    const active = request.active ?? user.active;
    if (user.id === actor.id) {
      checkOwnAccount(user, request.role, active);
      if (request.password != null) {
        throw invalidField(
          'password',
          'Dein eigenes Passwort änderst du unter „Konto“, mit deinem aktuellen Passwort.',
        );
      }
    }
    checkLastAdmin(user, request.role, active);
    if (request.email !== user.email.toLowerCase() && taken(request.email, id)) {
      throw emailTaken(request.email);
    }
    if (request.password != null) {
      const problem = passwordProblem(request.password, request.email);
      if (problem) throw invalidField('password', problem);
    }
    return apply(user, { ...request, active });
  }

  /** `UserAdminService.changeStatus`: nur der Status, alles andere wie gespeichert. */
  function changeStatus({ match, user: actor }) {
    const id = longParam('id', match[1]);
    const active = match[2] === 'activate';
    const user = userFor(id);
    if (user.id === actor.id) checkOwnAccount(user, user.role, active);
    checkLastAdmin(user, user.role, active);
    return apply(user, { name: user.name, email: user.email, role: user.role, active });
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
    user.sessionVersion = (user.sessionVersion ?? 0) + 1;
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
      ['POST', /^\/api\/v1\/admin\/users\/([^/]+)\/(deactivate|activate)$/, 'admin', changeStatus],
      ['POST', /^\/api\/v1\/me\/password$/, 'user', changePassword],
    ],
    withBody: [createUser, updateUser, changePassword],
    passwordOf,
  };
}

module.exports = { createUserAdmin, passwordProblem, isEmailAddress };
