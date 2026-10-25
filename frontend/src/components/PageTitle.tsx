import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate, type To } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { dateFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';

interface PageTitleProps {
  title: string;
  /**
   * Sichtbare Form der Überschrift, wenn sie mehr als Text braucht (Raumcode groß, Name daneben,
   * Platzhalter beim Laden). Vorgelesen wird weiter `title`; beides muss dasselbe sagen.
   */
  heading?: ReactNode;
  /** Kleine Zeile über dem Titel: das Datum oder worum es auf der Seite geht. */
  context?: ReactNode;
  /** Rechts neben dem Titel: eine Kennzahl oder die Aktion der Seite. */
  aside?: ReactNode;
  /**
   * Rückweg über dem Titelblock, für Unterseiten (Raumdetails zurück zur Raumliste). Mit
   * `viaHistory` (der vorige Eintrag im Verlauf ist genau dieses Ziel) geht ein Klick im Verlauf
   * zurück, statt einen neuen Eintrag anzulegen: sonst führte „Zurück“ im Browser danach wieder
   * auf die Unterseite. Der Link behält `to`, damit „In neuem Tab öffnen“ funktioniert.
   */
  back?: { to: To; label: string; viaHistory?: boolean };
  /**
   * Überschrift auch am Handy zeigen, nicht nur im Header: für Unterseiten, deren Header nur sagt,
   * was für eine Seite es ist („Raum“), und deren Titel als großes Schild dasteht (Raumcode).
   */
  showOnPhone?: boolean;
  /** Für `aria-labelledby` am umgebenden Abschnitt. */
  id?: string;
}

type Back = NonNullable<PageTitleProps['back']>;

/** Der Rückweg über dem Titel; eigene Komponente, weil nur er den Router braucht. */
function BackLink({ back }: { back: Back }) {
  const navigate = useNavigate();
  return (
    <Link
      to={back.to}
      onClick={(event) => {
        // Mit Strg, Umschalt oder mittlerer Taste öffnet der Browser den Link selbst
        const plain =
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey;
        if (!back.viaHistory || !plain) return;
        event.preventDefault();
        navigate(-1);
      }}
      className="inline-flex min-h-11 items-center gap-1 rounded-control text-label font-medium text-accent underline underline-offset-[0.15em] hover:text-accent-hover"
    >
      <ChevronLeft className="-ml-1.5 size-4.5 shrink-0" aria-hidden />
      {back.label}
    </Link>
  );
}

/**
 * Titelblock einer Seite. Ab 768 px steht die Kontextzeile über einer großen Überschrift in der
 * Schildstimme, rechts daneben die Randspalte. Darunter zeigt der Header des Layouts den Titel:
 * die Überschrift bleibt für Screenreader und Gliederung im Dokument, sichtbar sind nur
 * Kontextzeile und Randspalte (außer mit `showOnPhone`).
 */
export function PageTitle({
  title,
  heading,
  context,
  aside,
  back,
  showOnPhone = false,
  id,
}: PageTitleProps) {
  const hasContent = Boolean(context) || Boolean(aside) || showOnPhone;

  return (
    <>
      {back && (
        // Der Rückweg steht über dem Titel wie im Entwurf; der Titel rückt dafür näher heran
        <div className="md:pt-4">
          <BackLink back={back} />
        </div>
      )}
      <div
        className={cn(
          'flex flex-wrap items-end justify-between gap-x-10 gap-y-4 md:pb-5 lg:pb-7',
          back ? 'md:pt-2 lg:pt-3' : 'md:pt-7 lg:pt-10',
          // Am Handy ohne Kontext, Randspalte und sichtbare Überschrift unsichtbar: dann kein Abstand
          hasContent && 'pb-4',
        )}
      >
        {/* Abstand über `gap` statt Außenabstand an der Überschrift: `md:not-sr-only` setzt margin auf 0 */}
        {/* Die Kontextzeile nennt oft einen Namen (Gebäude): lange brechen um */}
        <div
          className={cn(
            'flex min-w-0 flex-col wrap-anywhere md:gap-2 lg:gap-1.5',
            showOnPhone && 'gap-1.5',
          )}
        >
          {/* Ohne Kontextzeile bleibt ihr Platz ab 768 px frei: sonst stünde die Überschrift auf
              404 und „Kein Zugriff“ 26 px höher als auf allen anderen Seiten */}
          {context ? (
            <p className="text-label text-ink-2">{context}</p>
          ) : (
            !back && <p aria-hidden="true" className="hidden min-h-5 md:block" />
          )}
          {/* Im Kontrastmodus hinterlegt der Browser Text deckend: bei Zeilenhöhe 1 läge die
              Hinterlegung der Überschrift über den Unterlängen der Kontextzeile */}
          <h1
            id={id}
            className={cn(
              'schild wrap-anywhere hyphens-auto md:text-5xl lg:text-display forced-colors:leading-[1.2]',
              showOnPhone ? 'text-display' : 'sr-only md:not-sr-only',
            )}
          >
            {/* Vorgelesen wird der Titel als Ganzes; die sichtbare Form darf in Teile zerfallen */}
            {heading ? (
              <>
                <span className="sr-only">{title}</span>
                <span aria-hidden="true">{heading}</span>
              </>
            ) : (
              title
            )}
          </h1>
        </div>
        {/* Am Handy links: die Überschrift steht dort im Header, die Randspalte wäre sonst allein rechts */}
        {aside && (
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3 max-md:w-full">{aside}</div>
        )}
      </div>
    </>
  );
}

/**
 * Das heutige Datum ausgeschrieben, z. B. „Dienstag, 13. Oktober“: die Kontextzeile der Tagesseiten.
 * Läuft mit der Uhr der App mit, damit nach Mitternacht nicht das Datum von gestern stehen bleibt.
 */
export function Today() {
  const now = useMinuteClock();
  return <>{dateFormat.format(now)}</>;
}
