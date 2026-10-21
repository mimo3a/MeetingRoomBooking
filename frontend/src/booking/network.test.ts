import { act, renderHook } from '@testing-library/react';
import {
  clearNetworkChoice,
  networkBuildingIdFor,
  readNetworkChoice,
  saveNetworkChoice,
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
});
