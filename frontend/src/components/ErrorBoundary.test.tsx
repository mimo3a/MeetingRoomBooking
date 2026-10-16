import { render, screen } from '@testing-library/react';
import { lazy, Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary, isChunkLoadError } from '@/components/ErrorBoundary';

function Broken(): never {
  throw new Error('Kaputt beim Rendern');
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    // React meldet abgefangene Fehler selbst noch einmal; die Ausgabe gehört nicht in den Testlauf
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('zeigt nach einem Update „Neue Version verfügbar“ statt einer weißen Seite, wenn ein Teil nicht nachlädt', async () => {
    const Missing = lazy(() =>
      Promise.reject(
        new TypeError(
          'Failed to fetch dynamically imported module: https://raum.mci.at/assets/AdminPage-C8pL2lGv.js',
        ),
      ),
    );
    render(
      <ErrorBoundary>
        <Suspense fallback={null}>
          <Missing />
        </Suspense>
      </ErrorBoundary>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Neue Version verfügbar' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeInTheDocument();
  });

  it('zeigt bei einem Renderfehler eine Meldung mit „Neu laden“', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Seite konnte nicht angezeigt werden' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeInTheDocument();
  });

  it('versucht es auf einer anderen Adresse neu (`resetKey`)', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/verwaltung">
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="/">
        <p>Räume</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('Räume')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Neu laden' })).not.toBeInTheDocument();
  });
});

describe('isChunkLoadError', () => {
  it('erkennt die Meldungen von Chrome, Firefox und Safari, aber keine anderen Fehler', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /a.js')),
    ).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Kaputt'))).toBe(false);
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
  });
});
