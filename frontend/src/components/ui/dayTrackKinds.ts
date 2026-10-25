export type DayTrackBlockKind = 'occupied' | 'reserved' | 'mine' | 'past';

// Rot gefüllt ist belegt, gelb schraffiert reserviert, blau die eigene Buchung, grau ist vorbei.
// Belegt, eigene Buchung und vorbei unterscheiden sich im Bild nur durch die Farbe; siehe den
// Hinweis an der Komponente. Legenden (Raumliste, Türanzeige) nehmen dieselben Klassen.
export const dayTrackKindClass: Record<DayTrackBlockKind, string> = {
  occupied: 'bg-occupied-solid',
  reserved: 'hatch',
  mine: 'bg-accent',
  past: 'bg-past',
};
