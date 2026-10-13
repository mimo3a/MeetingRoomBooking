import { clsx, type ClassValue } from 'clsx';

/** Klassen zusammensetzen; bedingte Klassen werden ausgelassen. */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
