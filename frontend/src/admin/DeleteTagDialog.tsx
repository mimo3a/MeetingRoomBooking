import type { Tag } from '@/api/rooms';
import { deleteImpact, type TagUsage, type UsageStatus } from '@/admin/tags';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Notice } from '@/components/ui/Notice';

/** So viele betroffene Räume stehen namentlich im Dialog, der Rest als Zahl. */
const NAMED_ROOMS = 5;

interface DeleteTagDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Der zuletzt gewählte Tag; bleibt beim Schließen stehen, damit der Dialog nicht leer ausblendet. */
  tag: Tag | null;
  usage: TagUsage;
  usageStatus: UsageStatus;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/**
 * Rückfrage vor dem Löschen. Die Beschreibung sagt, wie viele Räume den Tag verlieren (aus der
 * Admin-Liste der Räume, deaktivierte eingeschlossen); fehlt die Zahl, sagt sie das. Der Fokus
 * landet auf „Behalten“, der harmlosen Aktion, weil sie im Dokument zuerst steht.
 */
export function DeleteTagDialog({
  open,
  onOpenChange,
  tag,
  usage,
  usageStatus,
  pending,
  error,
  onConfirm,
  onCloseAutoFocus,
}: DeleteTagDialogProps) {
  const named = usageStatus === 'success' ? usage.rooms.slice(0, NAMED_ROOMS) : [];
  const more = usage.total - named.length;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={tag ? `Tag „${tag.name}“ löschen?` : 'Tag löschen?'}
      description={deleteImpact(usage, usageStatus)}
      onCloseAutoFocus={onCloseAutoFocus}
      actions={
        <>
          {/* Läuft das Löschen, lässt es sich nicht mehr aufhalten. `wrap` wie alle Aktionen in
              Dialogen: bei großer Schrift Zeilen statt Text über dem Rand (INT-46) */}
          <Button variant="ghost" wrap disabled={pending} onClick={() => onOpenChange(false)}>
            Behalten
          </Button>
          <Button
            variant="danger"
            wrap
            loading={pending}
            loadingLabel="Tag wird gelöscht"
            onClick={onConfirm}
          >
            Löschen
          </Button>
        </>
      }
    >
      {(named.length > 0 || error) && (
        <div className="flex flex-col gap-4">
          {named.length > 0 && (
            <div>
              <ul aria-label="Betroffene Räume" className="border-b border-line">
                {named.map((room) => (
                  <li key={room.id} className="border-t border-line py-2 text-sm text-ink">
                    {room.name}
                    {!room.active && <span className="text-ink-2"> (deaktiviert)</span>}
                  </li>
                ))}
              </ul>
              {more > 0 && (
                <p className="tnum mt-2 text-sm text-ink-2">
                  und {more} {more === 1 ? 'weiterer' : 'weitere'}
                </p>
              )}
            </div>
          )}
          {error && (
            <Notice variant="danger" role="alert">
              {error}
            </Notice>
          )}
        </div>
      )}
    </Dialog>
  );
}
