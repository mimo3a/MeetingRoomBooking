import { StatusBadge } from '@/components/ui/StatusBadge';

export function RoomsPage() {
  return (
    <section aria-labelledby="rooms-heading">
      <h1 id="rooms-heading" className="text-2xl font-bold">
        Räume
      </h1>
      <p className="mt-2 text-slate-700">Raumliste mit Filtern folgt in INT-21.</p>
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
