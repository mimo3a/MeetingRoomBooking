import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { useRef, type ReactNode } from 'react';
import { Scrim } from '@/components/ui/Scrim';
import { useFocusReturn } from '@/components/ui/useFocusReturn';
import { useRevealFocus } from '@/components/ui/useRevealFocus';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/lib/useMediaQuery';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /**
   * Kurze Erläuterung unter dem Titel. Ohne sie hat das Sheet keine Beschreibung: Den Titel als
   * versteckte Beschreibung zu wiederholen, ließ Screenreader ihn zweimal sagen (Bug INT-73).
   */
  description?: string;
  /**
   * Kleines Schild neben dem Titel (etwa `SimulationBadge`); gehört nicht zum Namen des Sheets, den
   * Zusammenhang sagt die Beschreibung.
   */
  badge?: ReactNode;
  /**
   * Liegt über einem anderen offenen Sheet (Standort-Dialog über dem Buchungsdialog, INT-29): eine
   * Ebene höher, damit die Abdunkelung das untere mit abdeckt und klar ist, welches gilt.
   */
  nested?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /**
   * Eigenes Fokusziel nach dem Schließen (Radix `onCloseAutoFocus`): der Handler ruft
   * `event.preventDefault()` und fokussiert selbst. Ohne Handler, oder wenn er nichts verhindert,
   * geht der Fokus an das Element zurück, das ihn beim Öffnen hatte.
   */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Sheet: am Handy von unten, am Desktop mittig. Öffnet und schließt auf demselben Weg
 * (räumliche Konsistenz). Am Handy lässt es sich am Griff nach unten ziehen; ein kurzer Wisch
 * reicht, weil die Geschwindigkeit zählt, nicht nur die Strecke. Oben federt es weich (Rubber-Band).
 * Bei reduzierter Bewegung blendet es nur ein und aus.
 *
 * Kopf und Fußzeile stehen fest, nur der Inhalt dazwischen scrollt. Bei sehr wenig Höhe (`low:`,
 * höchstens 30 rem, etwa 400 % Zoom in einem 1280 × 1024 px großen Fenster) scrollt das ganze
 * Sheet: Sonst brauchten Kopf und Fußzeile allein mehr als die Höhe, für den Inhalt blieben 16 px,
 * und die Schaltflächen lagen unter dem Rand des Bildschirms (WCAG 1.4.10).
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  badge,
  nested = false,
  children,
  footer,
  className,
  onCloseAutoFocus,
}: SheetProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const reduceMotion = useReducedMotion() ?? false;
  const dragControls = useDragControls();
  // Radix gibt den Fokus beim Schließen nur an einen `Dialog.Trigger` zurück. Sheets öffnen über
  // `open`, ohne Trigger; der Fokus fiele sonst auf die Seite und die Tastatur stünde ganz oben.
  const returnFocus = useRef<HTMLElement | null>(null);
  // Am Ende des Hinausgleitens, oder sofort, wenn währenddessen Tab gedrückt wird (Bug INT-75)
  const { contentRef, onCloseAutoFocus: returnFocusOnClose } = useFocusReturn(open, (event) => {
    const target = returnFocus.current;
    returnFocus.current = null;
    // Ein eigenes Ziel der aufrufenden Stelle (z. B. die bearbeitete Zeile) geht vor
    onCloseAutoFocus?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (target?.isConnected) target.focus();
  });
  // Fokus beim Umlauf der Fokusfalle ins Bild holen, auch wenn das ganze Sheet scrollt (WCAG 2.4.11)
  useRevealFocus(open, contentRef);

  const hidden = reduceMotion
    ? { opacity: 0 }
    : isDesktop
      ? { opacity: 0, scale: 0.96, y: 8 }
      : { opacity: 1, y: '100%' };
  const shown = { opacity: 1, scale: 1, y: 0 };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <Scrim nested={nested} />
            <div
              className={cn(
                'pointer-events-none fixed inset-0 flex items-end justify-center md:items-center md:p-6',
                nested ? 'z-[70]' : 'z-50',
              )}
            >
              <DialogPrimitive.Content
                ref={contentRef}
                asChild
                forceMount
                // Ohne Beschreibung kein `aria-describedby` (so will es Radix, sonst warnt es)
                {...(description ? {} : { 'aria-describedby': undefined })}
                onOpenAutoFocus={() => {
                  const active = document.activeElement;
                  returnFocus.current = active instanceof HTMLElement ? active : null;
                }}
                onCloseAutoFocus={returnFocusOnClose}
              >
                <motion.div
                  className={cn(
                    'pointer-events-auto flex max-h-[min(90dvh,48rem)] w-full flex-col bg-surface text-ink shadow-float outline-none',
                    'low:overflow-y-auto low:overscroll-contain',
                    // Im Kontrastmodus (forced-colors) fällt der Schatten weg und die Fläche hat die
                    // Farbe der Seite: ohne Rahmen war das Sheet nicht von ihr zu trennen (Bug INT-71)
                    'forced-colors:border',
                    'rounded-t-sheet pb-[var(--safe-bottom)] md:max-w-md md:rounded-sheet md:pb-0',
                    // Bezug für die Schwelle des Titels im Kopf (bei großer Schrift am Handy)
                    '@container/sheet',
                    className,
                  )}
                  initial={hidden}
                  animate={shown}
                  exit={{ ...hidden, transition: { type: 'spring', duration: 0.28, bounce: 0 } }}
                  transition={{ type: 'spring', duration: 0.42, bounce: 0 }}
                  drag={isDesktop || reduceMotion ? false : 'y'}
                  dragListener={false}
                  dragControls={dragControls}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0.04, bottom: 0.9 }}
                  onDragEnd={(_event, info) => {
                    if (info.offset.y > 96 || info.velocity.y > 450) onOpenChange(false);
                  }}
                >
                  {!isDesktop && (
                    <div
                      className="flex shrink-0 cursor-grab touch-none justify-center pt-2.5 pb-1 active:cursor-grabbing"
                      onPointerDown={(event) => dragControls.start(event)}
                      aria-hidden="true"
                    >
                      <span className="h-1 w-10 rounded-block bg-line-strong" />
                    </div>
                  )}
                  {/* Kopf und Fußzeile bewusst als `div`: `header` und `footer` wären in einem Dialog
                      die Landmarken „banner“ und „contentinfo“ der Seite (Nacharbeit zu Bug INT-62).
                      Seitenränder höchstens 6,25 % der Fensterbreite (bei 320 px 20 px): Bei großer
                      Schrift am Handy wüchsen sie sonst mit (200 %: 40 px) und nähmen dem Inhalt
                      den Platz, Wörter brachen mitten im Wort um. Ist das Sheet schmaler als 13 rem
                      (bei 320 px ab rund 155 % Schrift), steht der Titel in eigener Zeile unter
                      „Schließen“ wie der Seitentitel im Header, sonst brach „Konto bearbeiten“ im Wort */}
                  <div className="flex shrink-0 items-start justify-between gap-[min(1rem,5vw)] px-[min(1.25rem,6.25vw)] pt-3 pb-2 md:pt-5 @max-[13rem]/sheet:flex-wrap">
                    {/* Die Beschreibung trägt oft einen Namen (Raum, Gebäude): lange brechen um */}
                    <div className="min-w-0 wrap-anywhere hyphens-auto @max-[13rem]/sheet:order-last @max-[13rem]/sheet:basis-full">
                      {badge ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <DialogPrimitive.Title className="schild text-2xl text-ink">
                            {title}
                          </DialogPrimitive.Title>
                          {badge}
                        </div>
                      ) : (
                        <DialogPrimitive.Title className="schild text-2xl text-ink">
                          {title}
                        </DialogPrimitive.Title>
                      )}
                      {description && (
                        <DialogPrimitive.Description className="mt-1 text-sm text-ink-2">
                          {description}
                        </DialogPrimitive.Description>
                      )}
                    </div>
                    <DialogPrimitive.Close
                      className="pressable hit-44 -mt-1 -mr-2 grid size-10 shrink-0 @max-[13rem]/sheet:ml-auto place-items-center rounded-control text-ink-2 hover:bg-surface-2 hover:text-ink active:bg-surface-2 active:text-ink"
                      aria-label="Schließen"
                    >
                      <X className="size-5" aria-hidden />
                    </DialogPrimitive.Close>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[min(1.25rem,6.25vw)] py-2 low:flex-none low:overflow-visible">
                    {children}
                  </div>
                  {footer && (
                    <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line px-[min(1.25rem,6.25vw)] py-4 sm:flex-row sm:justify-end">
                      {footer}
                    </div>
                  )}
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
