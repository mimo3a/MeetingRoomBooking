import { CalendarX2, Eye, EyeOff, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge, type RoomStatus } from '@/components/ui/StatusBadge';
import { Surface } from '@/components/ui/Surface';
import { TextField } from '@/components/ui/TextField';

const swatches: { token: string; className: string; text: string }[] = [
  { token: 'canvas', className: 'bg-canvas border border-line', text: 'text-ink' },
  { token: 'surface', className: 'bg-surface border border-line', text: 'text-ink' },
  { token: 'surface-2', className: 'bg-surface-2', text: 'text-ink-3' },
  { token: 'accent', className: 'bg-accent', text: 'text-on-accent' },
  { token: 'accent-soft', className: 'bg-accent-soft', text: 'text-accent' },
  { token: 'free-soft', className: 'bg-free-soft', text: 'text-free' },
  { token: 'reserved-soft', className: 'bg-reserved-soft', text: 'text-reserved' },
  { token: 'occupied-soft', className: 'bg-occupied-soft', text: 'text-occupied' },
  { token: 'danger-soft', className: 'bg-danger-soft', text: 'text-danger' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4" aria-labelledby={`sec-${title}`}>
      <h2 id={`sec-${title}`} className="text-xl font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Schaufenster aller Basiskomponenten und Zustände. Nur im Entwicklungsbuild unter /ui erreichbar. */
export default function UiShowcasePage() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function simulateLoading() {
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      toast.success('Buchung bestätigt', { description: 'Raum 101, heute 14:00 bis 15:00' });
    }, 1400);
  }

  return (
    // Steht außerhalb des Layouts und bringt deshalb Seitenrand und Fokusziel selbst mit.
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-6xl space-y-12 px-4 py-6 outline-none"
    >
      <header>
        <p className="text-sm font-medium text-ink-3">Nur im Entwicklungsbuild</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">UI-Grundlage</h1>
        <p className="mt-2 max-w-prose text-ink-2">
          Alle Basiskomponenten mit ihren Zuständen. Hell und dunkel folgen der Systemeinstellung.
        </p>
      </header>

      <Section title="Farben">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {swatches.map(({ token, className, text }) => (
            <li key={token} className={`flex h-20 items-end rounded-card p-2.5 ${className}`}>
              <span className={`text-xs font-medium ${text}`}>{token}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typografie">
        <div className="space-y-3">
          <p className="text-display font-semibold text-ink">14:35</p>
          <p className="text-3xl font-semibold text-ink">Raum 3.07 ist frei bis 16:00</p>
          <p className="text-2xl font-semibold text-ink">Meine Buchungen</p>
          <p className="text-xl font-semibold text-ink">Heute, Mittwoch 8. Oktober</p>
          <p className="max-w-prose text-base text-ink">
            Fließtext mit 16 px und 1,5-facher Zeilenhöhe. Ziffern in Uhrzeiten stehen tabellarisch:
            <span className="tnum"> 09:00, 11:11, 18:40</span>.
          </p>
          <p className="text-sm text-ink-2">Sekundärtext in Tinte 2, für Hinweise und Metadaten.</p>
          <p className="text-xs text-ink-3">
            Kleinster Text in Tinte 3, Kontrast weiterhin über 4,5:1.
          </p>
        </div>
      </Section>

      <Section title="Schaltflächen">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Jetzt buchen</Button>
          <Button variant="secondary">Stornieren</Button>
          <Button variant="ghost">Abbrechen</Button>
          <Button variant="danger">Buchung löschen</Button>
          <Button disabled>Nicht verfügbar</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" leadingIcon={<Search className="size-4" aria-hidden />}>
            Suchen
          </Button>
          <Button size="md">Mittel</Button>
          <Button size="lg">Einchecken</Button>
          <Button loading={loading} loadingLabel="Wird gebucht" onClick={simulateLoading}>
            Buchen und Toast zeigen
          </Button>
        </div>
        {/* Ladezustand: die Variante bleibt erkennbar, nur die Beschriftung wird blass */}
        <div className="flex flex-wrap items-center gap-3">
          <Button loading loadingLabel="Wird gebucht">
            Buchen
          </Button>
          <Button variant="secondary" loading loadingLabel="Wird gespeichert">
            Speichern
          </Button>
          <Button variant="danger" loading loadingLabel="Wird storniert">
            Stornieren
          </Button>
        </div>
      </Section>

      <Section title="Eingabefelder">
        <div className="grid max-w-md gap-5">
          <TextField
            label="E-Mail"
            type="email"
            autoComplete="email"
            placeholder="vorname.nachname@mci.edu"
          />
          <TextField
            label="Passwort"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            hint="Mindestens 8 Zeichen"
            trailing={
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </Button>
            }
          />
          <TextField
            label="Teilnehmende"
            type="number"
            inputMode="numeric"
            defaultValue={14}
            error="Der Raum hat nur 12 Plätze."
          />
          <TextField label="Anlass" optional placeholder="Teambesprechung" />
          <TextField
            label="Buchungscode"
            defaultValue="MRB-4821"
            readOnly
            hint="Nur lesbar: du kannst den Code markieren und kopieren."
          />
          <TextField
            label="Raum"
            defaultValue="Raum 3.07"
            disabled
            hint="Deaktiviert: der Raum steht für diese Buchung fest."
          />
        </div>
      </Section>

      <Section title="Raumstatus">
        <div className="flex flex-wrap items-center gap-3">
          {(['FREE', 'RESERVED', 'OCCUPIED'] as RoomStatus[]).map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
          <StatusBadge status="FREE" size="sm" />
          <StatusBadge status="OCCUPIED" size="lg" />
        </div>
      </Section>

      <Section title="Flächen">
        <div className="grid gap-4 sm:grid-cols-2">
          <Surface>
            <p className="font-semibold text-ink">Karte</p>
            <p className="mt-1 text-sm text-ink-2">
              Eigenständige Fläche mit Rand, für Dinge, die man anfassen kann.
            </p>
          </Surface>
          <Surface variant="inset">
            <p className="font-semibold text-ink">Vertieft</p>
            <p className="mt-1 text-sm text-ink-2">
              Gruppiert Inhalte, ohne eine eigene Karte zu sein.
            </p>
          </Surface>
        </div>
      </Section>

      <Section title="Laden und Leere">
        <Surface className="space-y-3">
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </Surface>
        <Surface>
          <EmptyState
            icon={<CalendarX2 className="size-6" aria-hidden />}
            title="Noch keine Buchungen"
            description="Such dir einen freien Raum aus, die Buchung erscheint dann hier."
            action={<Button variant="secondary">Räume ansehen</Button>}
          />
        </Surface>
      </Section>

      <Section title="Sheet und Dialog">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Sheet öffnen
          </Button>
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Dialog öffnen
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              toast('Erinnerung', { description: 'Deine Buchung beginnt in 5 Minuten.' })
            }
          >
            Toast
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              toast.error('Buchung nicht möglich', {
                description: 'Der Raum ist um 14:00 schon belegt.',
              })
            }
          >
            Fehler-Toast
          </Button>
        </div>
        <Sheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title="Raum 3.07 buchen"
          description="Heute, 14:00 bis 15:00"
          footer={
            <>
              <Button variant="ghost" onClick={() => setSheetOpen(false)}>
                Abbrechen
              </Button>
              <Button onClick={() => setSheetOpen(false)}>Buchen</Button>
            </>
          }
        >
          <div className="space-y-4 py-2">
            <TextField label="Titel" optional placeholder="Teambesprechung" />
            <p className="text-sm text-ink-2">
              Am Handy kannst du das Sheet am Griff nach unten ziehen. Ein kurzer Wisch reicht.
            </p>
          </div>
        </Sheet>
        <Dialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title="Buchung stornieren?"
          description="Raum 3.07, heute 14:00 bis 15:00. Das lässt sich nicht rückgängig machen."
          actions={
            <>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Behalten
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setDialogOpen(false);
                  toast('Buchung storniert');
                }}
              >
                Stornieren
              </Button>
            </>
          }
        />
      </Section>
    </main>
  );
}
