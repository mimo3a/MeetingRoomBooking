import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { BookingAccess } from '@/api/bookings';
import { splitRoomName } from '@/timeline/labels';

/**
 * Hinweis nach dem Buchen eines Raums mit Türsystem (INT-36), Wortlaut aus der Story: „PIN 4711
 * für Raum 101 an Tür-System übergeben (Simulation)“, mit dem echten PIN und dem Raumcode (ohne
 * Code im Namen der ganze Name).
 */
export function pinHandoverText(pin: string, roomName: string): string {
  const { code } = splitRoomName(roomName);
  return `PIN ${pin} für Raum ${code || roomName.trim()} an Tür-System übergeben (Simulation)`;
}

/**
 * Zeigt nach einer Buchung in einem DIGITAL-Raum einmal den Toast „PIN … an Tür-System übergeben
 * (Simulation)“, sobald der PIN bekannt ist. Den PIN liefert nur `GET /bookings/me` bzw.
 * `GET /bookings/{id}` (`POST /bookings` bewusst nicht, CLAUDE.md); das Backend übergibt ihn nach
 * dem Commit ans Türsystem (`DoorSystemGateway`, in der Simulation sofort). Gibt den Text zurück,
 * damit der Buchungsdialog ihn selbst vorlesen kann: Solange der Dialog offen ist, blendet Radix
 * alles außerhalb für Screenreader aus, also auch die Toasts.
 */
export function usePinHandoverNotice(
  bookingId: number,
  roomName: string,
  access: BookingAccess | null | undefined,
): string {
  const shown = useRef<number | null>(null);
  const pin = access?.type === 'DIGITAL' ? access.code : undefined;
  const text = pin ? pinHandoverText(pin, roomName) : '';

  useEffect(() => {
    if (!text || shown.current === bookingId) return;
    shown.current = bookingId;
    // Gleiche ID, gleicher Toast: auch ein zweites Zeichnen zeigt ihn nur einmal
    toast.info(text, { id: `pin-handover-${bookingId}` });
  }, [bookingId, text]);

  return text;
}
