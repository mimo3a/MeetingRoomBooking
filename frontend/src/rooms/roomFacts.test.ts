import { roomCountLabel, walkLabel, walkShortLabel } from '@/rooms/roomFacts';

describe('roomCountLabel', () => {
  it('sagt „1 Raum“ und sonst „Räume“', () => {
    expect(roomCountLabel(1)).toBe('1 Raum');
    expect(roomCountLabel(0)).toBe('0 Räume');
    expect(roomCountLabel(3)).toBe('3 Räume');
  });
});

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
