import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion } from 'motion/react';

/** Abdunkelung hinter Sheet und Dialog: schiebt den Hintergrund zurück, damit die Aufgabe im Vordergrund steht. */
export function Scrim() {
  return (
    <DialogPrimitive.Overlay asChild forceMount>
      <motion.div
        className="fixed inset-0 z-40 bg-ink/40 dark:bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.16 } }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      />
    </DialogPrimitive.Overlay>
  );
}
