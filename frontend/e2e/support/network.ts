import type { Page } from '@playwright/test';
import { buildingIdFor } from './api';
import type { SeedUser } from './seed';

/** Unter diesem Schlüssel hält die App die Simulation des MCI-Netzes (src/booking/network.ts). */
const NETWORK_KEY = 'mrb.network';

/**
 * Simuliert, dass das Gerät im MCI-Netz eines Gebäudes ist, wie die Wahl „Im Netz von MCI I“ unter
 * „MCI-Netz (Simulation)“ im Buchungsdialog: Für Räume dieses Gebäudes gilt dann die Gehzeit als
 * Vorlauf, und die Buchung schickt das Gebäude als `networkBuildingId`. Ohne diesen Aufruf ist die
 * App „nicht im MCI-Netz“ (Entscheidung 21.10.2026) und schlägt Buchungen erst ab jetzt plus
 * 60 Minuten vor. Wie `signIn` über ein Init-Skript, vor jedem Laden der Seite. Liefert die ID des
 * Gebäudes.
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
