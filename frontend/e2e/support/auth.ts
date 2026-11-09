import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { SeedUser } from './seed';

/** Unter diesem Schlüssel hält die App das Token im sessionStorage (src/auth/tokenStore.ts). */
const TOKEN_KEY = 'mrb.token';
/** Unter diesem Schlüssel hält die App den simulierten Standort (src/booking/network.ts). */
const NETWORK_KEY = 'mrb.network';

export interface SignInOptions {
  /**
   * Standort-Dialog nach dem Anmelden (INT-29): `'preset'` (Standard) legt vorher „nicht im
   * MCI-Netz“ in den sessionStorage, wie nach einem Schließen ohne Wahl, damit der Dialog die
   * Seiten nicht verdeckt; `'ask'` lässt ihn fragen (Tests des Dialogs).
   */
  location?: 'preset' | 'ask';
}

/**
 * Wie jemand, der den Standort-Dialog ohne Wahl geschlossen hat: „nicht im MCI-Netz“, solange in
 * diesem Tab nichts anderes steht. Ein Init-Skript vor jedem Laden; eine Wahl, die schon da ist
 * (etwa aus `simulateMciNetwork` oder dem Dialog), bleibt.
 */
async function presetLocation(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    if (window.sessionStorage.getItem(key) === null) window.sessionStorage.setItem(key, 'none');
  }, NETWORK_KEY);
}

/** Anmeldung über die API wie das Formular (`POST /api/v1/auth/login`); liefert das Token. */
export async function apiToken(request: APIRequestContext, user: SeedUser): Promise<string> {
  const response = await request.post('/api/v1/auth/login', {
    data: { email: user.email, password: user.password },
  });
  expect(response.status(), `Anmeldung von ${user.email} über die API`).toBe(200);
  const body = (await response.json()) as { accessToken?: unknown };
  expect(typeof body.accessToken, 'Antwort der Anmeldung enthält ein Token').toBe('string');
  return body.accessToken as string;
}

/**
 * Meldet die Seite ohne Formular an. Die App liest das Token beim Start aus dem sessionStorage;
 * den speichert Playwright im `storageState` nicht mit. Deshalb legt ein Init-Skript das Token vor
 * jedem Laden der Seite hinein. Das Formular selbst prüft `login.spec.ts` für jede Rolle.
 * Standardmäßig ist der Standort schon gewählt („nicht im MCI-Netz“, `SignInOptions`).
 */
export async function signIn(
  page: Page,
  user: SeedUser,
  { location = 'preset' }: SignInOptions = {},
): Promise<void> {
  const token = await apiToken(page.request, user);
  await page.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [
    TOKEN_KEY,
    token,
  ] as const);
  if (location === 'preset') await presetLocation(page);
}

/**
 * Anmeldung über das Formular, wie ein Mensch es tut; endet auf der Raumliste. Standardmäßig ist
 * der Standort schon gewählt; mit `location: 'ask'` steht danach der Standort-Dialog offen.
 */
export async function signInWithForm(
  page: Page,
  user: SeedUser,
  { location = 'preset' }: SignInOptions = {},
): Promise<void> {
  if (location === 'preset') await presetLocation(page);
  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
  await page.getByLabel('E-Mail').fill(user.email);
  await page.getByLabel('Passwort', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/\/$/);
  if (location === 'ask') return;
  await expect(page.getByRole('heading', { level: 1, name: 'Räume' })).toBeAttached();
}

/**
 * Abmelden wie ein Mensch: im Header zum Konto (am Handy das Zeichen der Person), dort „Abmelden“
 * in der Randspalte des Titels; endet auf der Anmeldung. Seit INT-14 (gemeinsamer Header mit
 * Standort und Glocke) steht „Abmelden“ nicht mehr im Header.
 */
export async function signOut(page: Page): Promise<void> {
  await page
    .getByRole('banner')
    .getByRole('link', { name: /^Konto/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Konto' })).toBeAttached();
  await page.getByRole('main').getByRole('button', { name: 'Abmelden' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
}

/** Anfragen an die API mit dem Token einer Rolle, etwa um Erwartungen aus den Daten abzuleiten. */
export function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
