import { createContext, useContext } from 'react';
import type { Role, User } from '@/auth/types';

export interface AuthContextValue {
  status: 'loading' | 'anonymous' | 'authenticated';
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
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
