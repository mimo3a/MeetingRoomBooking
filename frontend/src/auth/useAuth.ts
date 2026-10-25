import { createContext, useContext } from 'react';
import type { Role, User } from '@/auth/types';

export interface AuthContextValue {
  /** `error`: Die Prüfung beim Start ist gescheitert, ohne dass der Server das Token abgelehnt hat. */
  status: 'loading' | 'anonymous' | 'authenticated' | 'error';
  user: User | null;
  /** Wie die letzte Sitzung endete: selbst abgemeldet oder vom Server abgelehnt. Sonst `null`. */
  sessionEnd: 'logout' | 'expired' | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  /** Wiederholt die Prüfung beim Start; wirkt nur im Status `error`. */
  retry: () => void;
  hasRole: (...roles: Role[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Anmeldestatus und -aktionen; nur innerhalb von `<AuthProvider>` nutzbar. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth muss innerhalb von <AuthProvider> verwendet werden');
  }
  return context;
}
