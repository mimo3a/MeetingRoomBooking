import { act, renderHook } from '@testing-library/react';
import {
  clearNetworkChoice,
  currentNetworkChoice,
  effectiveNetworkChoice,
  locationText,
  networkBuildingIdFor,
  readNetworkChoice,
  rememberActiveBuildings,
  saveNetworkChoice,
  simulatedLocationValue,
  useNetworkChoice,
} from '@/booking/network';

describe('Standort für die Netzwerk-Regel (booking/network)', () => {
  afterEach(() => {
    clearNetworkChoice();
    vi.restoreAllMocks();
  });

  it('gilt ohne Wahl als „nicht im MCI-Netz“ (kein Gebäude); nur eine Wahl schickt ein Gebäude', () => {
    // Entscheidung 21.10.2026: die App nimmt nie an, dass jemand vor Ort ist
    expect(readNetworkChoice()).toBeNull();
    expect(networkBuildingIdFor(null)).toBeNull();
    expect(networkBuildingIdFor('none')).toBeNull();
    expect(networkBuildingIdFor(1)).toBe(1);
  });

  it('zählt ein gespeichertes Gebäude, das es nicht mehr gibt, wie keine Wahl', () => {
    const buildings = [{ id: 1 }, { id: 4 }];
    expect(effectiveNetworkChoice(1, buildings)).toBe(1);
    expect(effectiveNetworkChoice('none', buildings)).toBe('none');
    expect(effectiveNetworkChoice(null, buildings)).toBeNull();
    // Gebäude 9 wurde deaktiviert: „nicht im MCI-Netz“, kein `networkBuildingId`
    expect(effectiveNetworkChoice(9, buildings)).toBeNull();
    expect(networkBuildingIdFor(effectiveNetworkChoice(9, buildings))).toBeNull();
    // Solange die Gebäude laden, gilt die gespeicherte Wahl
    expect(effectiveNetworkChoice(9, undefined)).toBe(9);
  });

  it('merkt sich die Wahl für den Tab, und alle Stellen sehen sie', () => {
    const first = renderHook(() => useNetworkChoice());
    const second = renderHook(() => useNetworkChoice());
    act(() => first.result.current[1]('none'));
    expect(second.result.current[0]).toBe('none');
    expect(sessionStorage.getItem('mrb.network')).toBe('none');
    act(() => saveNetworkChoice(2));
    expect(first.result.current[0]).toBe(2);
    act(() => clearNetworkChoice());
    expect(second.result.current[0]).toBeNull();
  });

  it('läuft ohne sessionStorage weiter (privater Modus)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    saveNetworkChoice(4);
    expect(readNetworkChoice()).toBe(4);
  });

  it('schickt die Wahl als Header-Wert: ohne Wahl und außerhalb „remote“ (INT-29)', () => {
    expect(simulatedLocationValue(null)).toBe('remote');
    expect(simulatedLocationValue('none')).toBe('remote');
    expect(simulatedLocationValue(4)).toBe('building:4');
  });

  it('zählt für den Header ein Gebäude, das GET /buildings nicht mehr liefert, wie keine Wahl', () => {
    saveNetworkChoice(9);
    // Noch keine Gebäude bekannt: die gespeicherte Wahl gilt
    rememberActiveBuildings([{ id: 9 }]);
    expect(currentNetworkChoice()).toBe(9);
    rememberActiveBuildings([{ id: 1 }, { id: 4 }]);
    expect(currentNetworkChoice()).toBeNull();
    saveNetworkChoice(4);
    expect(currentNetworkChoice()).toBe(4);
    saveNetworkChoice('none');
    expect(currentNetworkChoice()).toBe('none');
  });

  it('nennt den Standort in Worten, lang für Dialog und Namen, kurz für den Header', () => {
    const buildings = [{ id: 1, name: 'MCI I' }];
    expect(locationText(null, buildings)).toBe('Nicht im MCI-Netz');
    expect(locationText('none', buildings, { short: true })).toBe('Nicht im MCI-Netz');
    expect(locationText(1, buildings)).toBe('Im MCI-Netz von MCI I');
    expect(locationText(1, buildings, { short: true })).toBe('MCI I');
    // Solange die Gebäude laden
    expect(locationText(1, undefined)).toBe('Im MCI-Netz');
    expect(locationText(1, undefined, { short: true })).toBe('MCI-Netz');
  });
});
