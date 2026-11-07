import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { buildingsQuery } from '@/api/rooms';
import { LocationDialog } from '@/booking/LocationControl';
import { effectiveNetworkChoice, locationText, useNetworkChoice } from '@/booking/network';
import { BOOKING_RULES } from '@/booking/rules';
import { Button } from '@/components/ui/Button';
import { SimulationBadge } from '@/components/ui/SimulationBadge';

/**
 * Standort auf der Seite „Konto“ (INT-14, INT-29): die Wahl in Worten, warum sie zählt, und
 * „Standort ändern“ mit demselben Standort-Dialog wie im Header. Auf jeder Breite; am Handy ist
 * das neben dem Buchungsdialog der Weg dorthin, denn der Header hat dort keine Schaltfläche mehr.
 * Der Dialog gibt den Fokus an „Standort ändern“ zurück, die Live-Region sagt danach, was gilt.
 */
export function LocationSection() {
  const valueId = useId();
  const [stored] = useNetworkChoice();
  const [open, setOpen] = useState(false);
  // Den Namen des Gebäudes gibt es nur aus der Liste; „nicht im MCI-Netz“ braucht sie nicht
  const buildings = useQuery({ ...buildingsQuery, enabled: typeof stored === 'number' });
  const choice = effectiveNetworkChoice(stored, buildings.data);

  return (
    <section aria-labelledby="account-location-heading">
      {/* Wie der Titel des Standort-Dialogs: „Standort“ mit dem Schild „Simulation“ daneben. Der
          Name der Überschrift sagt beides; das Schild selbst ist nur fürs Auge. „(Simulation)“ in
          der Schildstimme lief bei 200 % Schrift am Handy 2 px über den Rand */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1">
        <h2 id="account-location-heading" className="schild text-2xl">
          Standort <span className="sr-only">(Simulation)</span>
        </h2>
        <span aria-hidden="true" className="flex">
          <SimulationBadge />
        </span>
      </div>
      {/* Ein Gebäudename aus den Daten kann lang sein und ohne Leerzeichen: bricht um */}
      <p id={valueId} className="text-base font-semibold text-ink wrap-anywhere">
        <bdi>{locationText(choice, buildings.data)}</bdi>
      </p>
      <p className="max-w-prose pt-1 text-sm text-ink-2">
        Im MCI-Netz eines Gebäudes reicht für Räume dort die Gehzeit als Vorlauf, sonst buchst du
        frühestens {BOOKING_RULES.minLeadMinutesRemote} Minuten im Voraus. In dieser Simulation
        wählst du den Standort selbst; im Betrieb erkennt ihn das MCI-Intranet.
      </p>
      {/* Bei 200 % Schrift am Handy bricht der Text um, statt über den Rand zu laufen */}
      <Button
        variant="secondary"
        className="mt-4 h-auto! min-h-11 max-w-full py-2 whitespace-normal!"
        aria-describedby={valueId}
        onClick={() => setOpen(true)}
      >
        Standort ändern
      </Button>
      <LocationDialog open={open} onClose={() => setOpen(false)} />
    </section>
  );
}
