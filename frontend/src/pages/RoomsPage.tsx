import { Clock } from '@/components/Clock';
import { PageTitle, Today } from '@/components/PageTitle';
import { StatusBadge, type RoomStatus } from '@/components/ui/StatusBadge';

// Was die drei Zustände bedeuten, in der Reihenfolge der Ampel
const statusLegend: { status: RoomStatus; meaning: string }[] = [
  { status: 'FREE', meaning: 'Niemand nutzt den Raum. Du kannst ihn buchen.' },
  {
    status: 'RESERVED',
    meaning: 'Gebucht, aber noch nicht eingecheckt. Ohne Check-in wird der Raum wieder frei.',
  },
  { status: 'OCCUPIED', meaning: 'Jemand hat eingecheckt und nutzt den Raum.' },
];

/** Räume. Die Liste mit Status und Tagesplan folgt; bis dahin erklärt die Seite die drei Zustände. */
export function RoomsPage() {
  return (
    <section aria-labelledby="rooms-heading">
      {/* Ab 768 px steht die Uhrzeit rechts im Titelblock; am Handy zeigt sie der Header */}
      <PageTitle
        id="rooms-heading"
        title="Räume"
        context={<Today />}
        aside={<Clock className="hidden md:block md:text-5xl lg:text-display" />}
      />
      <p className="max-w-prose text-ink-2">
        Hier siehst du bald alle Räume und ob sie gerade frei, reserviert oder belegt sind.
      </p>
      <ul aria-label="Legende Raumstatus" className="mt-6 border-b border-line">
        {statusLegend.map(({ status, meaning }) => (
          <li
            key={status}
            className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line py-3"
          >
            <StatusBadge status={status} className="min-w-32" />
            <span className="text-label text-ink-2">{meaning}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
