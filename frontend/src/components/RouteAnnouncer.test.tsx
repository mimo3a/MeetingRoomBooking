import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Role } from '@/auth/types';
import { AuthContext, type AuthContextValue } from '@/auth/useAuth';
import { useOwnDocumentTitle } from '@/components/documentTitle';
import { RouteAnnouncer } from '@/components/RouteAnnouncer';
import { users } from '@/test/fakeApi';

function auth(role: Role, status: AuthContextValue['status'] = 'authenticated'): AuthContextValue {
  const user = users[role];
  return {
    status,
    user,
    sessionEnd: null,
    login: async () => user,
    logout: () => {},
    retry: () => {},
    updateSession: () => {},
    hasRole: (...roles: Role[]) => roles.includes(role),
  };
}

/** Eine Seite, die ihren eigenen Titel meldet, wie die Raumseite mit dem Namen des Raums. */
function RoomPage({ name }: { name?: string }) {
  useOwnDocumentTitle(name);
  return null;
}

function renderWith(value: AuthContextValue, page: React.ReactNode) {
  return (
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/raeume/11']}>
        <RouteAnnouncer />
        {page}
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('RouteAnnouncer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    document.title = 'MCI Raumbuchung';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('behält den eigenen Titel einer Seite, wenn sich danach die Rolle ändert', () => {
    const { rerender } = render(renderWith(auth('USER'), <RoomPage name="I-1.04 Meeting" />));
    expect(document.title).toBe('I-1.04 Meeting – MCI Raumbuchung');

    // Vorher setzte der Rahmen hier wieder den allgemeinen Titel „Raumdetails“
    rerender(renderWith(auth('ADMIN'), <RoomPage name="I-1.04 Meeting" />));
    expect(document.title).toBe('I-1.04 Meeting – MCI Raumbuchung');
  });

  it('nimmt den allgemeinen Titel, solange die Seite keinen eigenen kennt oder wenn sie weg ist', () => {
    const { rerender } = render(renderWith(auth('USER'), <RoomPage />));
    expect(document.title).toBe('Raumdetails – MCI Raumbuchung');

    rerender(renderWith(auth('USER'), <RoomPage name="I-1.04 Meeting" />));
    expect(document.title).toBe('I-1.04 Meeting – MCI Raumbuchung');
    rerender(renderWith(auth('USER'), null));
    expect(document.title).toBe('Raumdetails – MCI Raumbuchung');
  });
});
