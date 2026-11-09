import { useQuery } from '@tanstack/react-query';
import { MapPin, MapPinOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { buildingsQuery } from '@/api/rooms';
import { LocationSheet } from '@/booking/LocationSheet';
import {
  effectiveNetworkChoice,
  locationText,
  readNetworkChoice,
  useNetworkChoice,
} from '@/booking/network';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

/**
 * Standort im Header (INT-29): eine Schaltfläche mit Standort-Zeichen und ab 768 px dem kurzen
 * Text der Wahl („Nicht im MCI-Netz“ bzw. „MCI I“, ein langer Gebäudename gekürzt auf 9 rem), am
 * Handy nur das Zeichen auf 44 × 44 px. Mit `wideNavigation` (Admins: vier Einträge in der
 * Navigation) steht der Text erst ab 1280 px, darunter reicht der Platz im Header nur für das
 * Zeichen (sonst scrollte die Seite seitlich). Das Zeichen trägt den Zustand mit (durchgestrichen
 * außerhalb des MCI-Netzes), nicht nur der Text. Ein Tipp öffnet den Standort-Dialog
 * (`LocationSheet`).
 *
 * Steht nur im angemeldeten Rahmen der App (`Layout`), nicht auf der Anmeldung und nicht auf der
 * Türanzeige. Ist in diesem Tab noch nichts gewählt, öffnet der Dialog beim ersten Zeichnen von
 * selbst: also gleich nach dem Anmelden, und nach dem Abmelden oder einer abgelaufenen Sitzung
 * wieder (`AuthContext` vergisst die Wahl). Nach „Übernehmen“ sagt eine höfliche Live-Region, was
 * jetzt gilt.
 *
 * Eigene Komponente, damit `Layout` nur eine Zeile dazubekommt (die Glocke aus INT-34 kommt an
 * derselben Stelle dazu).
 */
export function LocationControl({ wideNavigation = false }: { wideNavigation?: boolean }) {
  const [stored] = useNetworkChoice();
  // Beim App-Start (nach dem Anmelden) fragen, wenn in diesem Tab noch nichts gewählt ist
  const [open, setOpen] = useState(() => readNetworkChoice() === null);
  // Gebäude nur für den Namen der Wahl (und ob es sie noch gibt); „nicht im MCI-Netz“ braucht sie nicht
  const buildings = useQuery({ ...buildingsQuery, enabled: typeof stored === 'number' || open });
  const choice = effectiveNetworkChoice(stored, buildings.data);
  // `n` macht denselben Satz beim zweiten Mal wieder vorlesbar. Gesagt wird erst, wenn der Dialog
  // ganz zu ist: solange er offen ist, hört ein Screenreader die Region im Header nicht
  const [announcement, setAnnouncement] = useState<{ text: string; n: number } | null>(null);
  const pending = useRef<string | null>(null);

  const inNetwork = typeof choice === 'number';
  const Icon = inNetwork ? MapPin : MapPinOff;
  const long = locationText(choice, buildings.data);

  return (
    <>
      {/* Ab 768 px (bzw. 1280 px) Zeichen und kurzer Text, darunter nur das Zeichen; der Name sagt
          beides und dass es eine Simulation ist (der sichtbare Text steckt darin, WCAG 2.5.3) */}
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        aria-label={`Standort (Simulation): ${long}, ändern`}
        // Der Text ist gekürzt, wenn der Gebäudename lang ist: `title` zeigt ihn ganz
        title={`Standort (Simulation): ${long}, ändern`}
        leadingIcon={<Icon className="size-5" aria-hidden />}
        className={
          wideNavigation
            ? 'max-xl:w-11 max-xl:px-0 xl:px-2.5 xl:text-sm xl:font-medium'
            : 'max-md:w-11 max-md:px-0 md:px-2.5 md:text-sm md:font-medium'
        }
      >
        {/* Höchstens 9 rem: Ein Gebäudename aus den Daten kann 100 Zeichen lang sein und hätte
            Name und „Abmelden“ aus dem Header geschoben (die Seite scrollte seitlich). Gekürzt wie
            der Name rechts daneben (`truncate`, ganz im `title`); „Nicht im MCI-Netz“ passt ganz */}
        <span className={cn('hidden max-w-36 truncate', wideNavigation ? 'xl:block' : 'md:block')}>
          {locationText(choice, buildings.data, { short: true })}
        </span>
      </Button>
      <LocationSheet
        open={open}
        onClose={() => setOpen(false)}
        onChosen={(next) => {
          pending.current = `Standort übernommen: ${locationText(next, buildings.data)} (Simulation).`;
        }}
        onClosed={() => {
          const text = pending.current;
          pending.current = null;
          if (text) setAnnouncement((current) => ({ text, n: (current?.n ?? 0) + 1 }));
        }}
      />
      <p role="status" className="sr-only">
        {announcement ? announcement.text + (announcement.n % 2 === 0 ? ' ' : '') : ''}
      </p>
    </>
  );
}
