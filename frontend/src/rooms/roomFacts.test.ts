import { walkLabel, walkShortLabel } from '@/rooms/roomFacts';

describe('Gehzeit', () => {
  it('nennt die Minuten ab dem Haupteingang', () => {
    expect(walkLabel(4)).toBe('4 Min ab Haupteingang');
    expect(walkShortLabel(4)).toBe('4 Min Gehzeit');
  });

  it('sagt bei 0 Minuten „direkt am Haupteingang“ statt „0 Min“', () => {
    expect(walkLabel(0)).toBe('Direkt am Haupteingang');
    expect(walkShortLabel(0)).toBe('Direkt am Haupteingang');
  });
});
