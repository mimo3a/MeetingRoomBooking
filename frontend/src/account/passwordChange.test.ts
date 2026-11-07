import { validatePasswordChange } from '@/account/passwordChange';

/** Prüfungen von „Passwort ändern“ vor dem Senden (INT-14); die Schlüssel heißen wie die API. */
describe('validatePasswordChange', () => {
  const email = 'lena@demo.mci.local';

  it('lässt ein gültiges neues Passwort durch', () => {
    expect(
      validatePasswordChange(
        {
          current: 'demo1234',
          next: 'pferd batterie heftklammer',
          repeat: 'pferd batterie heftklammer',
        },
        email,
      ),
    ).toEqual({});
  });

  it('verlangt das aktuelle und ein neues Passwort', () => {
    expect(validatePasswordChange({ current: '', next: '', repeat: '' }, email)).toEqual({
      currentPassword: 'Gib dein aktuelles Passwort ein.',
      newPassword: 'Gib ein neues Passwort ein.',
    });
  });

  it('lehnt ein neues Passwort ab, das dem aktuellen gleicht', () => {
    const same = 'pferd batterie heftklammer';

    expect(validatePasswordChange({ current: same, next: same, repeat: same }, email)).toEqual({
      newPassword: 'Das neue Passwort muss sich vom aktuellen unterscheiden.',
    });
  });

  it('meldet die Wiederholung nur, wenn das neue Passwort selbst passt', () => {
    expect(
      validatePasswordChange(
        { current: 'demo1234', next: 'pferd batterie heftklammer', repeat: 'pferd batterie' },
        email,
      ).repeat,
    ).toMatch(/nicht gleich/);
    expect(
      validatePasswordChange({ current: 'demo1234', next: 'kurz', repeat: 'anders' }, email),
    ).toEqual({ newPassword: 'Mindestens 10 Zeichen.' });
  });
});
