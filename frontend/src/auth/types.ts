export type Role = 'ADMIN' | 'USER' | 'STUDENT';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  user: User;
}

export const roleLabel: Record<Role, string> = {
  ADMIN: 'Admin',
  USER: 'Mitarbeitende',
  STUDENT: 'Studierende',
};
