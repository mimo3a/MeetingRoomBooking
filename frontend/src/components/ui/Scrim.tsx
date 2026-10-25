import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';

/**
 * Abdunkelung hinter Sheet und Dialog: schiebt den Hintergrund zurück, damit die Aufgabe im
 * Vordergrund steht. Mit `forwardRef`, weil das Portal von Radix seinem Kind eine Ref und Props
 * weiterreicht.
 */
export const Scrim = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(function Scrim(props, ref) {
  return (
    <DialogPrimitive.Overlay ref={ref} {...props} asChild forceMount>
      <motion.div
        className="fixed inset-0 z-40 bg-ink/40 dark:bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.16 } }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      />
    </DialogPrimitive.Overlay>
  );
});
