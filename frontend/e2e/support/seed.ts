/**
 * Testdaten aus dem Seed des Backends: `backend/src/main/java/at/mci/meetingroombooking/config/
 * DemoDataSeeder.java` (Profil `dev`, in Docker Compose Standard). Die Tests legen außer einem
 * eigenen Raum in der Verwaltung (`admin-room.spec.ts`), Tags, die sie wieder löschen
 * (`long-names.spec.ts`, `keyboard.spec.ts`), und Buchungen am nächsten Werktag, die sie wieder
 * stornieren (`room-booking.spec.ts`), nichts an und verlassen sich auf diese Namen. Ändert sich
 * der Seed, hier nachziehen.
 *
 * Zugangsdaten kommen aus der Umgebung; ohne Angabe gelten die Testnutzer aus dem README
 * („Testnutzer und Demo-Daten“). Nur für Entwicklungs- und Testumgebungen.
 */

export type SeedRole = 'ADMIN' | 'USER' | 'STUDENT';

export interface SeedUser {
  role: SeedRole;
  email: string;
  password: string;
}

const password = process.env.E2E_PASSWORD ?? 'demo1234';

export const seedUsers = {
  admin: {
    role: 'ADMIN',
    email: process.env.E2E_ADMIN_EMAIL ?? 'admin@demo.mci.local',
    password,
  },
  user: {
    role: 'USER',
    email: process.env.E2E_USER_EMAIL ?? 'lena@demo.mci.local',
    password,
  },
  student: {
    role: 'STUDENT',
    email: process.env.E2E_STUDENT_EMAIL ?? 'sara@demo.mci.local',
    password,
  },
} satisfies Record<string, SeedUser>;

export interface SeedRoom {
  name: string;
  building: string;
  floor: string;
  seats: number;
  tags: string[];
  studentBookable: boolean;
}

/** Die 15 Räume des Seeds; 8 davon dürfen Studierende buchen. */
export const seedRooms: SeedRoom[] = [
  room('I-0.12 Besprechung', 'MCI I', 'Erdgeschoss', 6, ['Whiteboard'], true),
  room('I-0.15 Projektraum', 'MCI I', 'Erdgeschoss', 10, ['Whiteboard', 'Videokonferenz'], true),
  room('I-1.04 Meeting', 'MCI I', '1. Obergeschoss', 8, ['Beamer', 'Videokonferenz'], false),
  room('I-1.10 Fokus', 'MCI I', '1. Obergeschoss', 2, [], true),
  room(
    'I-2.01 Konferenz',
    'MCI I',
    '2. Obergeschoss',
    20,
    ['Beamer', 'Whiteboard', 'Videokonferenz'],
    false,
  ),
  room('II-0.03 Lernraum', 'MCI II', 'Erdgeschoss', 12, ['Whiteboard'], true),
  room('II-1.07 Seminar', 'MCI II', '1. Obergeschoss', 16, ['Beamer'], false),
  room('II-1.09 Teamraum', 'MCI II', '1. Obergeschoss', 6, ['Videokonferenz'], true),
  room('III-0.02 Besprechung', 'MCI III', 'Erdgeschoss', 8, ['Videokonferenz'], false),
  room('III-0.05 Gruppenraum', 'MCI III', 'Erdgeschoss', 4, ['Whiteboard'], true),
  room('III-1.11 Workshop', 'MCI III', '1. Obergeschoss', 24, ['Beamer', 'Whiteboard'], false),
  room('IV-0.01 Altbau Salon', 'MCI IV', 'Erdgeschoss', 10, ['Beamer'], false),
  room('IV-0.04 Lernnische', 'MCI IV', 'Erdgeschoss', 3, [], true),
  room('IV-1.02 Besprechung', 'MCI IV', '1. Obergeschoss', 6, ['Whiteboard'], false),
  room(
    'IV-1.06 Projektraum',
    'MCI IV',
    '1. Obergeschoss',
    8,
    ['Whiteboard', 'Videokonferenz'],
    true,
  ),
];

/**
 * Raum für den Ablauf „suchen und buchen“: der einzige im MCI I mit Whiteboard und mindestens
 * 12 Plätzen. Der Seed hat für ihn nur eine stornierte Buchung von gestern, er ist also an jedem
 * Tag frei.
 */
export const bookingRoom = seedRoom('I-2.01 Konferenz');

/**
 * Raum für „buchen → einchecken → auschecken“: offen (Check-in per Schaltfläche), im Seed ohne
 * Buchungen. Bewusst nicht `bookingRoom`: Die anderen Tests brauchen dort „Jetzt buchen“ und laufen
 * parallel; eine laufende Buchung aus diesem Ablauf machte den Raum für sie „reserviert“.
 */
export const flowRoom = seedRoom('II-1.09 Teamraum');

/** Seed-Raum, den Studierende nicht sehen dürfen (`studentBookable = false`). */
export const staffOnlyRoom = seedRoom('I-1.04 Meeting');

/** Seed-Raum, den Studierende buchen dürfen, im selben Stockwerk wie ein gesperrter. */
export const studentRoom = seedRoom('I-1.10 Fokus');

export function seedRoom(name: string): SeedRoom {
  const found = seedRooms.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`Raum „${name}“ steht nicht im Seed`);
  return found;
}

function room(
  name: string,
  building: string,
  floor: string,
  seats: number,
  tags: string[],
  studentBookable: boolean,
): SeedRoom {
  return { name, building, floor, seats, tags, studentBookable };
}
