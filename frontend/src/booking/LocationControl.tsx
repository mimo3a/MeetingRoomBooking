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
 * Standort im Header (INT-29): eine Schaltfläche mit Standort-Zeichen und dem kurzen Text der Wahl
 * („Nicht im MCI-Netz“ bzw. „MCI I“, ein langer Gebäudename gekürzt auf 9 rem). Mit
 * `wideNavigation` (Admins: vier Einträge in der Navigation) steht der Text erst ab 1280 px,
 * darunter reicht der Platz im Header nur für das Zeichen (sonst scrollte die Seite seitlich). Das
 * Zeichen trägt den Zustand mit (durchgestrichen außerhalb des MCI-Netzes), nicht nur der Text. Ein
 * Tipp öffnet den Standort-Dialog (`LocationSheet`).
 *
 * Unter 768 px ist die Schaltfläche ausgeblendet (INT-14): Neben dem Seitentitel ist dort nur Platz
 * für Glocke und Konto, sonst bräche der Titel mitten im Wort um. Geändert wird der Standort am
 * Handy auf der Seite „Konto“ (`account/LocationSection`) oder im Buchungsdialog („Ändern“). Die
 * Komponente bleibt aber auf jeder Breite im Header: Sie fragt nach dem Anmelden auch am Handy, und
 * ihre Live-Region sagt danach, was gilt.
 *
 * Steht nur im angemeldeten Rahmen der App (`Layout`), nicht auf der Anmeldung und nicht auf der
 * Türanzeige. Ist in diesem Tab noch nichts gewählt, öffnet der Dialog beim ersten Zeichnen von
 * selbst: also gleich nach dem Anmelden, und nach dem Abmelden oder einer abgelaufenen Sitzung
 * wieder (`AuthContext` vergisst die Wahl). Danach steht der Fokus auf dem Inhalt (`#main`), wie
 * nach einem Seitenwechsel; nur wer den Dialog über die Schaltfläche geöffnet hat und sie noch
 * sieht, kommt auf sie zurück. Sonst fiele der Fokus auf `body`, und die Tastatur stünde ganz oben.
 */
export function LocationControl({ wideNavigation = false }: { wideNavigation?: boolean }) {
  const [stored] = useNetworkChoice();
  // Beim App-Start (nach dem Anmelden) fragen, wenn in diesem Tab noch nichts gewählt ist
  const [open, setOpen] = useState(() => readNetworkChoice() === null);
  // Gebäude nur für den Namen der Wahl (und ob es sie noch gibt); „nicht im MCI-Netz“ braucht sie nicht
  const buildings = useQuery({ ...buildingsQuery, enabled: typeof stored === 'number' || open });
  const choice = effectiveNetworkChoice(stored, buildings.data);
  const trigger = useRef<HTMLButtonElement>(null);
  // Über die Schaltfläche geöffnet (sonst von selbst nach dem Anmelden)
  const openedByTrigger = useRef(false);

  const inNetwork = typeof choice === 'number';
  const Icon = inNetwork ? MapPin : MapPinOff;
  const long = locationText(choice, buildings.data);

  return (
    <>
      {/* Ab 768 px (bzw. 1280 px) Zeichen und kurzer Text, bei Admins darunter nur das Zeichen; der
          Name sagt beides und dass es eine Simulation ist (der sichtbare Text steckt darin, WCAG
          2.5.3). Unter 768 px ausgeblendet, siehe oben */}
      <Button
        ref={trigger}
        variant="ghost"
        onClick={() => {
          openedByTrigger.current = true;
          setOpen(true);
        }}
        aria-label={`Standort (Simulation): ${long}, ändern`}
        // Der Text ist gekürzt, wenn der Gebäudename lang ist: `title` zeigt ihn ganz
        title={`Standort (Simulation): ${long}, ändern`}
        leadingIcon={<Icon className="size-5" aria-hidden />}
        className={cn(
          'max-md:hidden',
          wideNavigation
            ? 'max-xl:w-11 max-xl:px-0 xl:px-2.5 xl:text-sm xl:font-medium'
            : 'md:px-2.5 md:text-sm md:font-medium',
        )}
      >
        {/* Höchstens 9 rem: Ein Gebäudename aus den Daten kann 100 Zeichen lang sein und hätte
            Glocke und Konto aus dem Header geschoben (die Seite scrollte seitlich). Gekürzt wie
            der Name rechts daneben (`truncate`, ganz im `title`); „Nicht im MCI-Netz“ passt ganz */}
        <span className={cn('hidden max-w-36 truncate', wideNavigation ? 'xl:block' : 'md:block')}>
          {locationText(choice, buildings.data, { short: true })}
        </span>
      </Button>
      <LocationDialog
        open={open}
        onClose={() => setOpen(false)}
        onCloseAutoFocus={(event) => {
          const opener = openedByTrigger.current ? trigger.current : null;
          openedByTrigger.current = false;
          // Der Dialog gibt den Fokus an die Schaltfläche zurück, solange man sie sieht
          if (opener && isShown(opener)) return;
          event.preventDefault();
          document.getElementById('main')?.focus({ preventScroll: true });
        }}
      />
    </>
  );
}

/**
 * Der Standort-Dialog mit seiner Ansage: `LocationSheet` und eine höfliche Live-Region, die nach
 * „Übernehmen“ sagt, was jetzt gilt. Gesagt wird erst, wenn der Dialog ganz zu ist: Solange er offen
 * ist, hört ein Screenreader die Region nicht. Für den Header (`LocationControl`) und die Seite
 * „Konto“ (`account/LocationSection`), damit beide gleich antworten.
 */
export function LocationDialog({
  open,
  onClose,
  onCloseAutoFocus,
}: {
  open: boolean;
  onClose: () => void;
  /** Eigenes Fokusziel nach dem Schließen (`LocationSheet`); ohne geht er an den Auslöser zurück. */
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const buildings = useQuery({ ...buildingsQuery, enabled: open });
  // `n` macht denselben Satz beim zweiten Mal wieder vorlesbar
  const [announcement, setAnnouncement] = useState<{ text: string; n: number } | null>(null);
  const pending = useRef<string | null>(null);

  return (
    <>
      <LocationSheet
        open={open}
        onClose={onClose}
        onChosen={(next) => {
          pending.current = `Standort übernommen: ${locationText(next, buildings.data)} (Simulation).`;
        }}
        onCloseAutoFocus={onCloseAutoFocus}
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

/**
 * Ob ein Element zu sehen ist (nicht per CSS ausgeblendet). jsdom kennt `checkVisibility` nicht und
 * wendet die Klassen von Tailwind nicht an: Dort gilt ein Element im Dokument als sichtbar.
 */
function isShown(element: HTMLElement): boolean {
  if (!element.isConnected) return false;
  return typeof element.checkVisibility === 'function' ? element.checkVisibility() : true;
}
