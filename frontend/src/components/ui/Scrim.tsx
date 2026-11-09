import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * Abdunkelung hinter Sheet und Dialog: schiebt den Hintergrund zurück, damit die Aufgabe im
 * Vordergrund steht. Mit `forwardRef`, weil das Portal von Radix seinem Kind eine Ref und Props
 * weiterreicht. `nested`: für ein Sheet über einem anderen (Standort-Dialog über dem
 * Buchungsdialog, INT-29); die Abdunkelung liegt dann auch über dessen Fläche (z 60 statt 40).
 */
export const Scrim = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay> & { nested?: boolean }
>(function Scrim({ nested = false, ...props }, ref) {
  return (
    <DialogPrimitive.Overlay ref={ref} {...props} asChild forceMount>
      <motion.div
        className={cn('fixed inset-0 bg-ink/40 dark:bg-black/60', nested ? 'z-[60]' : 'z-40')}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.16 } }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      />
    </DialogPrimitive.Overlay>
  );
});
