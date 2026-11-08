import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { Scrim } from '@/components/ui/Scrim';
import { useFocusReturn } from '@/components/ui/useFocusReturn';
import { useRevealFocus } from '@/components/ui/useRevealFocus';
import { cn } from '@/lib/cn';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Aktionen; die bestätigende Aktion steht rechts bzw. am Handy oben. */
  actions: ReactNode;
  className?: string;
  /**
   * Fokus nach dem Schließen (Radix `onCloseAutoFocus`). Der Dialog wird ohne Radix-Auslöser
   * geöffnet; ohne diesen Handler landet der Fokus danach auf `body`. Der Handler ruft
   * `event.preventDefault()` und fokussiert selbst.
   */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Dialog für kurze Entscheidungen (Stornieren? Auschecken?). Immer mittig, skaliert von 0,96 auf 1
 * statt aus dem Nichts zu erscheinen; Dialoge haben keinen Auslöser als Ursprung, darum bleibt
 * der Transformationsursprung in der Mitte. Nur für Entscheidungen einsetzen, die wirklich
 * nicht rückgängig zu machen sind, sonst stumpft die Abfrage ab.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  actions,
  className,
  onCloseAutoFocus,
}: DialogProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const hidden = reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 };
  // Am Ende des Ausblendens, oder sofort, wenn währenddessen Tab gedrückt wird (Bug INT-75)
  const { contentRef, onCloseAutoFocus: returnFocusOnClose } = useFocusReturn(open, (event) =>
    onCloseAutoFocus?.(event),
  );
  // Fokus beim Umlauf der Fokusfalle ins Bild holen, wenn der Dialog in sich scrollt (WCAG 2.4.11)
  useRevealFocus(open, contentRef);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <Scrim />
            {/* Ränder höchstens 5 bzw. 6,25 % der Fensterbreite: Bei großer Schrift am Handy
                wüchsen sie sonst mit (200 %: 32 und 40 px) und ließen dem Text bei 320 px 176 px */}
            <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-[min(1rem,5vw)]">
              <DialogPrimitive.Content
                ref={contentRef}
                asChild
                forceMount
                onCloseAutoFocus={returnFocusOnClose}
                // Ohne Beschreibung kein `aria-describedby`; den Titel als versteckte Beschreibung
                // zu wiederholen, ließ Screenreader ihn zweimal sagen (Bug INT-73)
                {...(description ? {} : { 'aria-describedby': undefined })}
              >
                <motion.div
                  role="alertdialog"
                  className={cn(
                    // Höher als der Bildschirm (Zoom, Querformat): der Dialog scrollt in sich.
                    // Lange Namen ohne Leerzeichen („Stockwerk „…“ löschen?“) brechen um, statt
                    // seitlich abgeschnitten zu werden (`wrap-anywhere` erbt jeder Text darin).
                    // Wörter trennt der Browser vorher, wo er Deutsch kann (`hyphens-auto`, lang de).
                    'pointer-events-auto max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-sheet bg-surface p-[min(1.25rem,6.25vw)] text-ink shadow-float outline-none wrap-anywhere hyphens-auto',
                    // Bezug für die Größe des Titels (bei großer Schrift am Handy)
                    '@container/dialog',
                    // Im Kontrastmodus ohne Schatten: der Rahmen trennt den Dialog vom Sheet oder
                    // der Seite darunter (Bug INT-71)
                    'forced-colors:border',
                    className,
                  )}
                  initial={hidden}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ ...hidden, transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] } }}
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                >
                  {/* Ist der Dialog schmaler als 10 rem (bei 320 px ab rund 156 % Schrift, bei 375 px
                      ab 182 %), steht der Titel eine Stufe kleiner: „deaktivieren?“ brauchte bei 200 %
                      in `text-xl` 290 px, Platz war 248 px. Das längste feste Wort der Titel braucht
                      in `text-xl` 9,06 rem (`text-lg` 7,41 rem); mit 9 rem als Schwelle brach es knapp
                      darüber („deaktivieren|?“ bei 200 % und 372 bis 373 px) */}
                  <DialogPrimitive.Title className="text-xl font-semibold @max-[10rem]/dialog:text-lg">
                    {title}
                  </DialogPrimitive.Title>
                  {description && (
                    <DialogPrimitive.Description className="mt-1.5 text-ink-2">
                      {description}
                    </DialogPrimitive.Description>
                  )}
                  {children && <div className="mt-4">{children}</div>}
                  {/* Beschriftungen mit `wrap` brechen zwischen den Wörtern um, nicht irgendwo */}
                  <div className="mt-6 flex flex-col-reverse gap-2 wrap-normal sm:flex-row sm:justify-end">
                    {actions}
                  </div>
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
