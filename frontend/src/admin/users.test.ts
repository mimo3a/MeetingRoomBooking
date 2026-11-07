import { ApiError } from '@/api/client';
import {
  isDefaultUserSearch,
  isEmailAddress,
  readUserSearch,
  toUpdateRequest,
  userFilter,
  userSaveErrors,
  validateUser,
} from '@/admin/users';

describe('readUserSearch', () => {
  it('liest Suche, Rolle, Status und Seite aus der Adresse', () => {
    const search = readUserSearch(
      new URLSearchParams('suche=lena&rolle=studierende&status=deaktiviert&seite=3'),
    );

    expect(search).toEqual({ text: 'lena', role: 'STUDENT', active: false, page: 2 });
    expect(isDefaultUserSearch(search)).toBe(false);
  });

  it('lässt Unbrauchbares weg', () => {
    const search = readUserSearch(new URLSearchParams('rolle=chef&status=vielleicht&seite=x'));

    expect(search).toEqual({ text: '', role: undefined, active: undefined, page: 0 });
    expect(isDefaultUserSearch(search)).toBe(true);
  });

  it('fragt mit der Suche nach der Pause beim Tippen, getrimmt', () => {
    const search = readUserSearch(new URLSearchParams('suche=len&rolle=admin&status=aktiv'));

    expect(userFilter(search, ' lena ')).toEqual({
      q: 'lena',
      role: 'ADMIN',
      active: true,
      page: 0,
      size: 20,
    });
    expect(userFilter(search, '  ').q).toBeUndefined();
  });
});

describe('validateUser', () => {
  const valid = { name: 'Mia Muster', email: 'mia@mci.edu', role: 'USER' as const };

  it('verlangt beim Anlegen Name, gültige E-Mail und ein Startpasswort nach der Regel', () => {
    expect(validateUser({ ...valid, password: 'start-geheim-1' }, 'create')).toEqual({});
    expect(
      validateUser({ name: ' ', email: 'mia@mci', role: 'USER', password: 'mia' }, 'create'),
    ).toEqual({
      name: 'Gib einen Namen ein.',
      email: 'Das ist keine gültige E-Mail-Adresse, zum Beispiel „name@mci.edu“.',
      password: 'Mindestens 10 Zeichen.',
    });
  });

  it('prüft beim Bearbeiten das Passwort nur, wenn eines eingegeben ist', () => {
    expect(validateUser({ ...valid, password: '' }, 'edit')).toEqual({});
    expect(validateUser({ ...valid, password: 'mia' }, 'edit').password).toBe(
      'Mindestens 10 Zeichen.',
    );
    expect(validateUser({ ...valid, password: 'mia' }, 'own')).toEqual({});
  });

  it('schickt ein leeres neues Passwort als null und keinen Status (er bleibt, wie er ist)', () => {
    expect(toUpdateRequest({ ...valid, name: ' Mia ', password: '' })).toStrictEqual({
      name: 'Mia',
      email: 'mia@mci.edu',
      role: 'USER',
      password: null,
    });
  });
});

/*
 * Dieselben Beispiele wie `UserRequestsEmailTest` im Backend (`@Email` von Hibernate und
 * `UserRequests.EMAIL_PATTERN`): was das Backend ablehnt, lehnt auch das Formular ab.
 */
describe('isEmailAddress', () => {
  const valid = { name: 'Mia Muster', role: 'USER' as const };
  const rejected = [
    'lena@mci',
    'lena mci@mci.edu',
    'a@b@mci.edu',
    '@mci.edu',
    'lena@',
    'a..b@x.de',
    '.lena@x.de',
    'lena.@x.de',
    'lena@x..de',
    'lena@mci.at.',
    'lena@.mci.at',
    'a@-x.de',
    'a@x-.de',
    'a@x.-de',
    `${'a'.repeat(65)}@x.de`,
    `a@${'b'.repeat(64)}.de`,
  ];
  const accepted = [
    'lena@mci.edu',
    'Mia.Muster@MCI.edu',
    'max+test@mci.edu',
    "o'brien@mci.edu",
    'a-b@x-y.de',
    'a_b@sub.mci.edu',
    'jörg@mci.edu',
    'lena@mül.de',
    `${'a'.repeat(64)}@x.de`,
    `a@${'b'.repeat(63)}.de`,
    'a@b--c.de',
  ];

  it.each(rejected)('lehnt %s ab wie das Backend', (email) => {
    expect(isEmailAddress(email)).toBe(false);
    expect(validateUser({ ...valid, email, password: '' }, 'edit').email).toBe(
      'Das ist keine gültige E-Mail-Adresse, zum Beispiel „name@mci.edu“.',
    );
  });

  it.each(accepted)('nimmt %s an wie das Backend', (email) => {
    expect(isEmailAddress(email)).toBe(true);
  });
});

describe('userSaveErrors', () => {
  it('setzt Feldfehler des Servers an ihre Felder, Unbekanntes in den Hinweis', () => {
    const error = new ApiError(400, {
      errors: { email: 'Keine gültige E-Mail-Adresse.', active: 'Status fehlt.' },
    });

    expect(userSaveErrors(error)).toEqual({
      email: 'Keine gültige E-Mail-Adresse.',
      notice: 'Status fehlt.',
    });
  });

  it('setzt eine vergebene E-Mail an das Feld, Schutzregeln mit dem Satz des Servers in den Hinweis', () => {
    expect(
      userSaveErrors(
        new ApiError(409, { code: 'EMAIL_TAKEN', detail: 'Für x gibt es schon ein Konto.' }),
      ).email,
    ).toMatch(/schon ein Konto/);
    expect(
      userSaveErrors(
        new ApiError(409, { code: 'LAST_ADMIN', detail: 'Ben Admin ist der letzte aktive Admin.' }),
      ),
    ).toEqual({ notice: 'Ben Admin ist der letzte aktive Admin.' });
    expect(userSaveErrors(new ApiError(409, { code: 'OWN_ACCOUNT' })).notice).toMatch(
      /eigenes Konto/,
    );
  });

  it('sagt ohne Antwort, dass die Verbindung fehlt', () => {
    expect(userSaveErrors(new TypeError('Failed to fetch')).notice).toMatch(/Keine Verbindung/);
  });
});
