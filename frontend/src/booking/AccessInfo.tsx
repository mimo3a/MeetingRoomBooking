import { KeyRound, LockKeyhole, LockOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import type { BookingAccess } from '@/api/bookings';
import type { AccessType } from '@/api/rooms';
import { cn } from '@/lib/cn';
import { timeFormat } from '@/lib/time';

/*
 * Zutritt zur eigenen Buchung je Zugangsart (CLAUDE.md, „Zugangsarten pro Raum“): PIN am Türsystem
 * (DIGITAL), Code der Schlüsselbox mit Abholhinweis (KEYBOX), offener Raum (OPEN). Den Code liefert
 * das Backend nur, solange die Buchung aktiv ist (`MyBookingResponse.Access`). Den Tür-PIN bekommt
 * seit INT-35 jede neue Buchung in einem DIGITAL-Raum; fehlt er (Buchung von vorher), sagt die Seite
 * das, statt einen leeren Platz zu zeigen. Bei KEYBOX fehlt er, solange in der Verwaltung kein
 * Boxcode eingetragen ist.
 */

const icons: Record<AccessType, ReactNode> = {
  DIGITAL: <LockKeyhole className="size-4.5" />,
  KEYBOX: <KeyRound className="size-4.5" />,
  OPEN: <LockOpen className="size-4.5" />,
};

/** Wie der Code heißt, je nach Zugangsart. */
const codeLabel: Record<'DIGITAL' | 'KEYBOX', string> = {
  DIGITAL: 'PIN für die Tür',
  KEYBOX: 'Code der Schlüsselbox',
};

/** Kurz für die Zeilen der Liste: was fehlt, wenn es keinen Code gibt. */
const missingShort: Record<'DIGITAL' | 'KEYBOX', string> = {
  DIGITAL: 'Tür mit PIN, noch kein PIN vergeben',
  KEYBOX: 'Schlüsselbox, noch kein Code hinterlegt',
};

/** Ausführlich für die Karte von „Aktuell“. */
const missingLong: Record<'DIGITAL' | 'KEYBOX', { title: string; text: string }> = {
  DIGITAL: {
    title: 'Zutritt per PIN an der Tür.',
    text: 'Für diese Buchung ist noch kein PIN vergeben. Sobald es einen gibt, steht er hier.',
  },
  KEYBOX: {
    title: 'Schlüssel in der Box.',
    text: 'Für die Box ist noch kein Code hinterlegt. Frag bei der Verwaltung nach.',
  },
};

/**
 * Code Ziffer für Ziffer in der Schildstimme, wie auf der Zeichenfläche („4 7 1 1“). Die Abstände
 * kommen aus `gap`, nicht aus Leerzeichen: Kopiert man den Code, kommt er ohne Lücken an.
 */
function Digits({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn('inline-flex flex-wrap gap-x-3 schild', className)}>
      {[...code].map((digit, index) => (
        <span key={index}>{digit}</span>
      ))}
    </span>
  );
}

/** Eine Zeile unter der Buchung in der Liste („Code der Schlüsselbox 4 7 1 1 · Box neben der Tür“). */
export function AccessLine({ access, className }: { access: BookingAccess; className?: string }) {
  const { type, code, keyPickupInfo } = access;
  return (
    <p className={cn('flex items-start gap-2 text-meta text-ink-2', className)}>
      <span className="mt-px shrink-0" aria-hidden="true">
        {icons[type]}
      </span>
      <span className="min-w-0 wrap-anywhere">
        {type === 'OPEN' ? (
          'Raum ist offen'
        ) : code ? (
          <>
            {codeLabel[type]} <span className="tnum font-semibold text-ink">{code}</span>
          </>
        ) : (
          missingShort[type]
        )}
        {type === 'KEYBOX' && keyPickupInfo && (
          <>
            {' · '}
            <bdi>{keyPickupInfo}</bdi>
          </>
        )}
      </span>
    </p>
  );
}

/**
 * Zutritt groß, für die Buchung, die gerade läuft: der Code als Schild mit Beschriftung und Zeit,
 * ab der er gilt, darunter der Abholhinweis; ohne Code ein Satz, warum er fehlt und was zu tun ist.
 */
export function AccessPanel({
  access,
  start,
  className,
}: {
  access: BookingAccess;
  start: Date;
  className?: string;
}) {
  const { type, code, keyPickupInfo } = access;

  if (type !== 'OPEN' && code) {
    return (
      <div className={cn('flex flex-col gap-2', className)}>
        <p className="text-sm text-ink-2">{codeLabel[type]}</p>
        <Digits code={code} className="text-4xl text-ink" />
        {type === 'KEYBOX' && keyPickupInfo && (
          <p className="text-sm text-ink wrap-anywhere">
            <bdi>{keyPickupInfo}</bdi>
          </p>
        )}
        <p className="tnum text-sm text-ink-2">
          {type === 'DIGITAL'
            ? `Gilt ab ${timeFormat.format(start)}, nur für dich.`
            : 'Nur für dich. Leg den Schlüssel am Ende zurück in die Box.'}
        </p>
      </div>
    );
  }

  const text =
    type === 'OPEN'
      ? { title: 'Der Raum ist offen zugänglich.', text: 'Die Tür ist nicht versperrt.' }
      : missingLong[type];
  return (
    // Neben dem Zeichen mindestens 8 em Text; sonst (große Schrift am Handy) steht der Text darunter
    // über die volle Breite, statt dass „zugänglich.“ mitten im Wort umbricht (INT-46)
    <div className={cn('flex flex-wrap items-start gap-2.5', className)}>
      <span className="mt-0.5 shrink-0 text-ink" aria-hidden="true">
        {icons[type]}
      </span>
      <p className="min-w-0 flex-[1_1_8em] text-label text-ink-2 wrap-anywhere">
        <span className="font-semibold text-ink">{text.title}</span> {text.text}
        {type === 'KEYBOX' && keyPickupInfo && (
          <>
            {' '}
            <bdi>{keyPickupInfo}</bdi>
          </>
        )}
      </p>
    </div>
  );
}
