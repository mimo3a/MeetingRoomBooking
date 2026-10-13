import { StatusBadge } from '@/components/ui/StatusBadge';

export function RoomsPage() {
  return (
    <section aria-labelledby="rooms-heading">
      <h1 id="rooms-heading" className="text-3xl font-semibold text-ink">
        Räume
      </h1>
      <p className="mt-2 max-w-prose text-ink-2">
        Hier siehst du bald alle Räume und ob sie frei, reserviert oder belegt sind.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Legende Raumstatus">
        <li>
          <StatusBadge status="FREE" />
        </li>
        <li>
          <StatusBadge status="RESERVED" />
        </li>
        <li>
          <StatusBadge status="OCCUPIED" />
        </li>
      </ul>
    </section>
  );
}
