import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Sheet } from '@/components/ui/Sheet';

describe('Sheet', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('öffnet ohne Warnung zu Refs (Scrim nimmt die Ref des Portals an)', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Sheet open onOpenChange={() => {}} title="Filter">
        <p>Inhalt</p>
      </Sheet>,
    );

    expect(screen.getByRole('dialog', { name: 'Filter' })).toBeInTheDocument();
    const refWarnings = consoleError.mock.calls.filter(([message]) =>
      String(message).includes('cannot be given refs'),
    );
    expect(refWarnings).toHaveLength(0);
  });
});
