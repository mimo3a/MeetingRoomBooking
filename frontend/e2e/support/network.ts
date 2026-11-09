import type { Page } from '@playwright/test';
import { buildingIdFor } from './api';
import type { SeedUser } from './seed';

/** Unter diesem Schlüssel hält die App die Simulation des MCI-Netzes (src/booking/network.ts). */
const NETWORK_KEY = 'mrb.network';

/**
 * Simuliert, dass das Gerät im MCI-Netz eines Gebäudes ist, wie die Wahl „Im MCI-Netz von MCI I“ im
 * Standort-Dialog (INT-29): Für Räume dieses Gebäudes gilt dann die Gehzeit als Vorlauf, und jede
 * Anfrage schickt `X-Simulated-Location: building:<id>`. Ohne diesen Aufruf ist die App „nicht im
 * MCI-Netz“ (Entscheidung 21.10.2026; `signIn` legt das so ab) und schlägt Buchungen erst ab jetzt
 * plus 60 Minuten vor. Wie `signIn` über ein Init-Skript, vor jedem Laden der Seite; es überschreibt
 * die Wahl jedes Mal. Liefert die ID des Gebäudes.
 */
export async function simulateMciNetwork(
  page: Page,
  user: SeedUser,
  building: string,
): Promise<number> {
  const id = await buildingIdFor(page.request, user, building);
  await page.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [
    NETWORK_KEY,
    String(id),
  ] as const);
  return id;
}
