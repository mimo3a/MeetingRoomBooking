import { ApiError } from '@/api/client';
import { loadErrorText } from '@/lib/loadError';

describe('loadErrorText', () => {
  it('sagt bei einer Antwort mit Fehler nicht, der Server antworte nicht', () => {
    expect(loadErrorText(new ApiError(500, {}))).toBe(
      'Der Server hat einen Fehler gemeldet. Versuch es gleich noch einmal.',
    );
    expect(loadErrorText(new ApiError(403, {}))).toBe(
      'Dafür fehlt dir gerade die Berechtigung. Melde dich ab und wieder an.',
    );
    expect(loadErrorText(new ApiError(400, {}))).toBe(
      'Der Server hat die Anfrage abgelehnt. Lade die Seite neu und versuch es noch einmal.',
    );
  });

  it('unterscheidet Zeitlimit und fehlende Verbindung', () => {
    expect(loadErrorText(new DOMException('Zeitlimit', 'TimeoutError'))).toBe(
      'Der Server antwortet nicht. Prüfe deine Verbindung und versuch es noch einmal.',
    );
    expect(loadErrorText(new TypeError('Failed to fetch'))).toBe(
      'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
    );
  });
});
