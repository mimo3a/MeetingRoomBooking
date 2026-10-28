'use strict';

/**
 * Demo-Daten des Ersatz-Backends, wie `backend/.../config/DemoDataSeeder.java` sie in eine leere
 * Datenbank schreibt: 4 Gebäude mit 9 Stockwerken und Öffnungszeiten, 15 Räume (8 für
 * Studierende), 3 Tags, 5 Nutzer und 13 Buchungen rund um heute (Kalendertag in Wien). IDs in der
 * Reihenfolge des Seeders wie bei einer frischen Datenbank; neue Einträge zählen dahinter weiter.
 * Ändert sich der Seeder, hier und in `e2e/support/seed.ts` nachziehen.
 */

const { randomInt } = require('node:crypto');
const { MS_PER_MINUTE, WEEKDAYS, addDays, atClock, dayOf } = require('./time.cjs');

/** Passwort aller Testnutzer wie `DemoDataSeeder.DEMO_PASSWORD` (README, nur Entwicklung). */
const DEMO_PASSWORD = process.env.FAKE_API_PASSWORD ?? process.env.E2E_PASSWORD ?? 'demo1234';

const KEY_PICKUP_INFO = 'Schlüsselbox neben der Tür, Code steht in der Buchung';

/** Beispiel-Boxcodes wie `DemoDataSeeder.KEYBOX_CODES` (INT-35). */
const KEYBOX_CODES = {
  'II-1.07 Seminar': '2580',
  'III-1.11 Workshop': '1357',
  'IV-0.01 Altbau Salon': '4711',
  'IV-1.02 Besprechung': '8642',
};

/** Tür-PIN wie `DoorPins`: 6 Ziffern, führende Nullen erlaubt. */
const newDoorPin = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

const BUILDING_ROWS = [
  ['MCI I', 'Universitätsstraße 15, 6020 Innsbruck', [0, 1, 2]],
  ['MCI II', 'Weiherburggasse 8, 6020 Innsbruck', [0, 1]],
  ['MCI III', 'Maximilianstraße 2, 6020 Innsbruck', [0, 1]],
  ['MCI IV', 'Universitätsstraße 7, 6020 Innsbruck', [0, 1]],
];

// Stockwerk, Name, Plätze, Zugang, Anzeige, Lüftung, Beschattung, Richtung, barrierefrei, Gehzeit,
// für Studierende, Tags – Reihenfolge und Werte wie im Seeder
// prettier-ignore
const ROOM_ROWS = [
  // MCI I: Neubau, digitale Türen
  ['MCI I/0', 'I-0.12 Besprechung', 6, 'DIGITAL', 'SCREEN', true, true, 'S', true, 2, true, ['Whiteboard']],
  ['MCI I/0', 'I-0.15 Projektraum', 10, 'DIGITAL', 'INTERACTIVE_DISPLAY', true, true, 'S', true, 3, true, ['Whiteboard', 'Videokonferenz']],
  ['MCI I/1', 'I-1.04 Meeting', 8, 'DIGITAL', 'PROJECTOR', true, true, 'E', true, 4, false, ['Beamer', 'Videokonferenz']],
  ['MCI I/1', 'I-1.10 Fokus', 2, 'DIGITAL', 'NONE', true, false, 'N', true, 4, true, []],
  ['MCI I/2', 'I-2.01 Konferenz', 20, 'DIGITAL', 'PROJECTOR', true, true, 'W', true, 6, false, ['Beamer', 'Whiteboard', 'Videokonferenz']],
  // MCI II
  ['MCI II/0', 'II-0.03 Lernraum', 12, 'OPEN', 'SCREEN', false, true, 'S', true, 1, true, ['Whiteboard']],
  ['MCI II/1', 'II-1.07 Seminar', 16, 'KEYBOX', 'PROJECTOR', false, true, 'SE', false, 3, false, ['Beamer']],
  ['MCI II/1', 'II-1.09 Teamraum', 6, 'OPEN', 'SCREEN', false, false, 'NE', false, 3, true, ['Videokonferenz']],
  // MCI III
  ['MCI III/0', 'III-0.02 Besprechung', 8, 'DIGITAL', 'SCREEN', true, true, 'W', true, 2, false, ['Videokonferenz']],
  ['MCI III/0', 'III-0.05 Gruppenraum', 4, 'OPEN', 'NONE', false, false, 'N', true, 2, true, ['Whiteboard']],
  ['MCI III/1', 'III-1.11 Workshop', 24, 'KEYBOX', 'INTERACTIVE_DISPLAY', true, true, 'S', true, 5, false, ['Beamer', 'Whiteboard']],
  // MCI IV: Altbau mit normalen Türen
  ['MCI IV/0', 'IV-0.01 Altbau Salon', 10, 'KEYBOX', 'PROJECTOR', false, false, 'E', false, 4, false, ['Beamer']],
  ['MCI IV/0', 'IV-0.04 Lernnische', 3, 'OPEN', 'NONE', false, false, 'S', false, 3, true, []],
  ['MCI IV/1', 'IV-1.02 Besprechung', 6, 'KEYBOX', 'SCREEN', false, false, 'W', false, 5, false, ['Whiteboard']],
  ['MCI IV/1', 'IV-1.06 Projektraum', 8, 'OPEN', 'SCREEN', false, false, 'N', false, 5, true, ['Whiteboard', 'Videokonferenz']],
];

const USER_ROWS = [
  ['Admin Demo', 'admin@demo.mci.local', 'ADMIN'],
  ['Lena Lehrende', 'lena@demo.mci.local', 'USER'],
  ['Max Mitarbeiter', 'max@demo.mci.local', 'USER'],
  ['Sara Studentin', 'sara@demo.mci.local', 'STUDENT'],
  ['Tom Student', 'tom@demo.mci.local', 'STUDENT'],
];

// Raum, Person, Tag ab heute, Stunde, Minuten, Status, Check-in-Quelle (nur bei COMPLETED) –
// wie `DemoDataSeeder.seedBookings`
// prettier-ignore
const BOOKING_ROWS = [
  // Vergangenheit: genutzt, nicht genutzt (Ghost), storniert – Grundlage für die Statistik
  ['I-0.15 Projektraum', 'lena', -3, 9, 60, 'COMPLETED', 'DOOR_SYSTEM'],
  ['I-1.04 Meeting', 'max', -3, 13, 90, 'COMPLETED', 'APP'],
  ['II-0.03 Lernraum', 'sara', -2, 10, 120, 'COMPLETED', 'APP'],
  ['III-0.02 Besprechung', 'lena', -2, 14, 60, 'RELEASED'],
  ['I-2.01 Konferenz', 'max', -1, 9, 120, 'CANCELLED'],
  ['IV-0.01 Altbau Salon', 'lena', -1, 11, 60, 'COMPLETED', 'APP'],
  ['III-0.05 Gruppenraum', 'tom', -1, 15, 60, 'RELEASED'],
  // Zukunft: offene Reservierungen für Timeline und „Meine Buchungen“
  ['I-0.12 Besprechung', 'lena', 1, 9, 60, 'RESERVED'],
  ['I-0.15 Projektraum', 'max', 1, 10, 120, 'RESERVED'],
  ['II-1.07 Seminar', 'lena', 1, 14, 90, 'RESERVED'],
  ['II-0.03 Lernraum', 'sara', 2, 9, 120, 'RESERVED'],
  ['III-1.11 Workshop', 'max', 2, 13, 180, 'RESERVED'],
  ['IV-1.06 Projektraum', 'tom', 3, 10, 60, 'RESERVED'],
];

function seedHours() {
  return [
    ...WEEKDAYS.slice(0, 5).map((weekday) => ({ weekday, open: '07:00:00', close: '22:00:00' })),
    { weekday: 'SATURDAY', open: '08:00:00', close: '18:00:00' },
  ];
}

/**
 * Frischer Stand wie nach dem ersten Start des Backends mit Profil `dev`. `now` ist die Uhr des
 * Ersatzes: Die Buchungen liegen an Tagen rund um ihren Kalendertag in Wien.
 */
function createSeed(now, checkinWindowMinutes) {
  const tags = ['Beamer', 'Whiteboard', 'Videokonferenz'].map((name, index) => ({
    id: index + 1,
    name,
    predefined: true,
  }));

  const buildings = [];
  const floors = [];
  BUILDING_ROWS.forEach(([name, address, levels], index) => {
    const id = index + 1;
    buildings.push({ id, name, address, active: true, openingHours: seedHours() });
    for (const level of levels) {
      const floorName = level === 0 ? 'Erdgeschoss' : `${level}. Obergeschoss`;
      floors.push({ id: floors.length + 1, buildingId: id, level, name: floorName });
    }
  });

  const floorId = (key) => {
    const [buildingName, level] = key.split('/');
    const building = buildings.find((candidate) => candidate.name === buildingName);
    const floor = floors.find(
      (candidate) => candidate.buildingId === building.id && candidate.level === Number(level),
    );
    return floor.id;
  };
  const tagId = (name) => tags.find((tag) => tag.name === name).id;

  const rooms = ROOM_ROWS.map((row, index) => {
    const [floor, name, seats, accessType, displayType, hasVentilation, hasShading] = row;
    const [orientation, accessible, walkMinutes, studentBookable, tagNames] = row.slice(7);
    return {
      id: index + 1,
      floorId: floorId(floor),
      name,
      seats,
      doors: 1,
      displayType,
      hasVentilation,
      hasShading,
      orientation,
      accessible,
      walkMinutes,
      accessType,
      studentBookable,
      keyPickupInfo: accessType === 'KEYBOX' ? KEY_PICKUP_INFO : null,
      keyboxPin: accessType === 'KEYBOX' ? KEYBOX_CODES[name] : null,
      active: true,
      tagIds: tagNames.map(tagId),
      openingHours: [],
    };
  });

  const users = USER_ROWS.map(([name, email, role], index) => ({
    id: index + 1,
    name,
    email,
    role,
    active: true,
  }));

  const today = dayOf(now);
  const bookings = BOOKING_ROWS.map((row, index) => {
    const [roomName, person, dayOffset, hour, minutes, status, checkinSource] = row;
    const start = atClock(addDays(today, dayOffset), `${hour}:00`);
    // `completed(…)`: zwei Minuten nach Beginn eingecheckt, danach beendet
    const checkedIn = status === 'COMPLETED';
    const room = rooms.find((candidate) => candidate.name === roomName);
    return {
      id: index + 1,
      roomId: room.id,
      userId: users.find((user) => user.email === `${person}@demo.mci.local`).id,
      start,
      end: new Date(start.getTime() + minutes * MS_PER_MINUTE),
      status,
      checkinDeadline: new Date(start.getTime() + checkinWindowMinutes * MS_PER_MINUTE),
      checkedInAt: checkedIn ? new Date(start.getTime() + 2 * MS_PER_MINUTE) : null,
      checkinSource: checkedIn ? checkinSource : null,
      // Tür-PIN pro Buchung bei DIGITAL; ausgeliefert nur, solange die Buchung aktiv ist
      doorPin: room.accessType === 'DIGITAL' ? newDoorPin() : null,
      createdAt: now,
    };
  });

  // Nächste ID je Tabelle (`GENERATED ALWAYS AS IDENTITY`)
  const nextId = {
    tag: tags.length + 1,
    building: buildings.length + 1,
    floor: floors.length + 1,
    room: rooms.length + 1,
    booking: bookings.length + 1,
  };
  return { tags, buildings, floors, rooms, users, bookings, nextId };
}

module.exports = { DEMO_PASSWORD, createSeed, newDoorPin };
