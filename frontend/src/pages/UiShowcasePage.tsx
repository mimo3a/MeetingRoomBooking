import { CalendarX2, Clock, Eye, EyeOff, MapPin, Search } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { BrandLine } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { DayTrack, type DayTrackBlock } from '@/components/ui/DayTrack';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Radio } from '@/components/ui/Radio';
import { Sheet } from '@/components/ui/Sheet';
import { SimulationBadge } from '@/components/ui/SimulationBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Surface } from '@/components/ui/Surface';
import { Switch } from '@/components/ui/Switch';
import { TextField } from '@/components/ui/TextField';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { TimelineShowcase } from '@/pages/TimelineShowcase';

const swatches: { name: string; token: string; className: string }[] = [
  { name: 'Grund', token: 'canvas, surface', className: 'border border-line bg-canvas' },
  { name: 'Ruhige Fläche', token: 'surface-2', className: 'bg-surface-2' },
  { name: 'Auswahl', token: 'accent-soft', className: 'bg-accent-soft' },
  { name: 'Haarlinie', token: 'line', className: 'bg-line' },
  { name: 'Rahmen von Bedienelementen', token: 'line-strong', className: 'bg-line-strong' },
  { name: 'Text', token: 'ink', className: 'bg-ink' },
  { name: 'Text, zweite Stufe', token: 'ink-2', className: 'bg-ink-2' },
  { name: 'Text, dritte Stufe', token: 'ink-3', className: 'bg-ink-3' },
  { name: 'MCI-Blau, Handlung', token: 'accent', className: 'bg-accent' },
  { name: 'MCI-Orange, nur Marke', token: 'brand', className: 'bg-brand' },
  { name: 'Frei', token: 'free', className: 'bg-free-solid' },
  { name: 'Reserviert', token: 'reserved-solid, Wort reserved', className: 'hatch' },
  { name: 'Belegt', token: 'occupied', className: 'bg-occupied-solid' },
  { name: 'Vorbei', token: 'past', className: 'bg-past' },
  {
    name: 'Gefahr',
    token: 'danger, danger-soft',
    className: 'border border-danger bg-danger-soft',
  },
];

// Beispieltag wie im Entwurf: es ist 10:42
const NOW = 10 * 60 + 42;
const dayBlocks: DayTrackBlock[] = [
  { from: 480, to: 570, kind: 'past', label: 'Vorbei 08:00 bis 09:30' },
  { from: 600, to: 690, kind: 'occupied', label: 'Belegt 10:00 bis 11:30' },
  { from: 780, to: 840, kind: 'mine', label: 'Meine Buchung 13:00 bis 14:00' },
  { from: 900, to: 1020, kind: 'reserved', label: 'Reserviert 15:00 bis 17:00' },
];
const dayLegend: { label: string; className: string }[] = [
  { label: 'Vorbei', className: 'h-3 w-7 rounded-block bg-past' },
  { label: 'Belegt', className: 'h-3 w-7 rounded-block bg-occupied-solid' },
  { label: 'Meine Buchung', className: 'h-3 w-7 rounded-block bg-accent' },
  { label: 'Reserviert', className: 'hatch h-3 w-7 rounded-block' },
  { label: 'Jetzt', className: 'h-4 w-0.5 bg-accent' },
];

const buildings = ['Alle', 'MCI I', 'MCI II', 'MCI III', 'MCI IV'];
// 120 Minuten passen im Beispiel nicht mehr vor die nächste Buchung
const durations = [
  { minutes: 30, fits: true },
  { minutes: 60, fits: true },
  { minutes: 90, fits: true },
  { minutes: 120, fits: false },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="space-y-4" aria-labelledby={id}>
      <h2 id={id} className="schild border-b border-ink pb-2 text-[1.5rem]">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Eine Zeile der Schriftmuster: links, was es ist, rechts das Muster. */
function TypeRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3.5 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-6">
      <p className="shrink-0 text-meta text-ink-2 sm:w-44">{label}</p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Schaufenster aller Basiskomponenten und Zustände. Nur im Entwicklungsbuild unter /ui erreichbar. */
export default function UiShowcasePage() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [building, setBuilding] = useState('Alle');
  const [duration, setDuration] = useState(60);
  const [ventilation, setVentilation] = useState(true);

  function simulateLoading() {
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      toast.success('Buchung bestätigt', { description: 'I-0.12, heute 14:00 bis 15:00' });
    }, 1400);
  }

  return (
    <>
      <BrandLine />
      {/* Steht außerhalb des Layouts und bringt deshalb Seitenrand und Fokusziel selbst mit. */}
      <main
        id="main"
        tabIndex={-1}
        className="page-frame space-y-12 pt-7 pb-16 outline-none lg:pt-10"
      >
        <header>
          <p className="text-label text-ink-2">Nur im Entwicklungsbuild</p>
          <h1 className="schild mt-1.5 text-4xl md:text-5xl lg:text-display">UI-Grundlage</h1>
          <p className="mt-4 max-w-prose text-ink-2">
            Farben, Schrift, Status und Bedienelemente mit ihren Zuständen. Hell ist der Standard;
            die dunkle Palette gilt nur mit <code>data-theme=&quot;dark&quot;</code> am
            html-Element.
          </p>
        </header>

        <Section title="Farben">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
            {swatches.map(({ name, token, className }) => (
              <li key={name} className="flex min-w-0 flex-col gap-1.5">
                <div className={`h-16 rounded-control ${className}`} />
                <p className="text-sm font-semibold text-ink">{name}</p>
                <p className="text-meta wrap-break-word text-ink-2">{token}</p>
              </li>
            ))}
          </ul>
          <p className="max-w-prose text-meta text-ink-2">
            Orange ist nur die Linie ganz oben und der dritte Balken der Marke. Kräftig sind sonst
            allein die drei Statusfarben.
          </p>
        </Section>

        <Section title="Schrift: Noto Sans in zwei Stimmen">
          <div>
            <TypeRow label="Schild groß (56 px am Desktop)">
              <p className="schild text-4xl md:text-display">10:42 Räume I-0.12</p>
            </TypeRow>
            <TypeRow label="Schild, 28 px">
              <p className="schild text-2xl">13:00 bis 14:00</p>
            </TypeRow>
            <TypeRow label="Schild, 22 px">
              <p className="schild text-xl">MCI I · 13:00 bis 14:00</p>
            </TypeRow>
            <TypeRow label="Lesen, 16 px">
              <p className="max-w-prose text-base">
                Finde einen freien Raum, buche ihn und checke vor Ort ein. Ziffern in Uhrzeiten
                stehen tabellarisch:<span className="tnum"> 09:00, 11:11, 18:40</span>.
              </p>
            </TypeRow>
            <TypeRow label="Beschriftung, 15 px, halbfett">
              <p className="text-label font-semibold">Meine Buchungen</p>
            </TypeRow>
            <TypeRow label="Feldbeschriftung, 14 px">
              <p className="text-sm font-medium">Gehzeit in Minuten</p>
            </TypeRow>
            <TypeRow label="Angaben, 13 px">
              <p className="text-meta text-ink-2">6 Plätze · Bildschirm · 2 Min Gehzeit</p>
            </TypeRow>
          </div>
        </Section>

        <Section title="Status und Tagesplan">
          {/* Die drei Zustände, wie sie in einer Raumzeile stehen: Zeichen, Wort, Zeit */}
          <div className="flex flex-wrap gap-x-12 gap-y-4">
            <StatusBadge status="FREE" detail="bis 11:00" />
            <StatusBadge status="RESERVED" detail="Check-in bis 10:45" />
            <StatusBadge status="OCCUPIED" detail="bis 11:30" />
          </div>
          <div className="flex flex-wrap items-center gap-x-12 gap-y-4">
            <StatusBadge status="FREE" />
            <StatusBadge status="RESERVED" />
            <StatusBadge status="OCCUPIED" />
            <StatusBadge status="FREE" size="sm" detail="bis 11:00" />
            <StatusBadge status="OCCUPIED" size="sm" />
          </div>
          <div className="flex flex-wrap items-center gap-x-12 gap-y-4">
            <StatusBadge status="FREE" size="lg" detail="bis 11:00" />
            <StatusBadge status="RESERVED" size="lg" detail="Check-in bis 10:45" />
            <StatusBadge status="OCCUPIED" size="lg" detail="bis 11:30" />
          </div>

          <div className="space-y-1.5 pt-4">
            <div className="tnum flex justify-between text-xs text-ink-2" aria-hidden="true">
              {['07', '10', '13', '16', '19', '22'].map((hour) => (
                <span key={hour}>{hour}</span>
              ))}
            </div>
            {/* Die Jetzt-Linie steht hier 8 px über, wie auf der Grundlagen-Zeichenfläche */}
            <DayTrack blocks={dayBlocks} now={NOW} className="[--now-overshoot:0.5rem]" />
            <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-meta text-ink-2">
              {dayLegend.map(({ label, className }) => (
                <li key={label} className="flex items-center gap-2">
                  <span aria-hidden="true" className={className} />
                  {label}
                </li>
              ))}
            </ul>
          </div>
          <div className="max-w-sm space-y-1.5 pt-2">
            <p className="text-meta text-ink-2">Am Handy 24 px hoch</p>
            <DayTrack blocks={dayBlocks} now={NOW} size="sm" />
          </div>
        </Section>

        <Section title="Zeitplan">
          <TimelineShowcase />
        </Section>

        <Section title="Schaltflächen">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Raum buchen</Button>
            <Button variant="secondary">Ansehen</Button>
            <Button variant="ghost">Abbrechen</Button>
            <Button variant="danger">Stornieren</Button>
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
          {/* Ladezustand: die Variante bleibt erkennbar, die Beschriftung weicht dem Spinner */}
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

          <div className="space-y-3 pt-4">
            <p className="text-meta text-ink-2">
              Umschalter: gewählt ist dunkel gefüllt, der Zustand steht als aria-pressed am Element.
            </p>
            <div role="group" aria-label="Gebäude" className="flex flex-wrap gap-2 md:gap-1.5">
              {buildings.map((name) => (
                <ToggleButton
                  key={name}
                  pressed={building === name}
                  onClick={() => setBuilding(name)}
                >
                  {name}
                </ToggleButton>
              ))}
            </div>
            <div role="group" aria-label="Dauer" className="flex max-w-sm gap-2 md:gap-1.5">
              {durations.map(({ minutes, fits }) => (
                <ToggleButton
                  key={minutes}
                  pressed={duration === minutes}
                  aria-disabled={!fits || undefined}
                  onClick={() => fits && setDuration(minutes)}
                  compact
                  className="flex-1"
                >
                  {minutes} Min
                </ToggleButton>
              ))}
            </div>
            <p className="text-meta text-ink-2">
              120 Minuten gehen im Beispiel nicht: durchgestrichen, aber erreichbar und vorlesbar.
            </p>
          </div>

          <div className="space-y-3 pt-4">
            <p className="text-meta text-ink-2">
              Schalter für einen Zustand, der sofort gilt (Lüftung im Gerätepanel):
              role=&quot;switch&quot; mit aria-checked, Wort und Lage des Schiebers sagen dasselbe.
              Daneben gesperrt.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="flex items-center gap-3">
                <span id="ui-switch-label" className="font-medium text-ink">
                  Lüftung
                </span>
                <Switch
                  aria-labelledby="ui-switch-label"
                  checked={ventilation}
                  onCheckedChange={setVentilation}
                />
              </span>
              <span className="flex items-center gap-3">
                <span id="ui-switch-locked" className="font-medium text-ink">
                  Gesperrt
                </span>
                <Switch
                  aria-labelledby="ui-switch-locked"
                  checked={false}
                  disabled
                  onCheckedChange={() => {}}
                />
              </span>
            </div>
          </div>
        </Section>

        <Section title="Eingabefelder">
          <div className="grid max-w-3xl gap-x-6 gap-y-5 md:grid-cols-2">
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
                    <EyeOff className="size-5 text-ink-2" aria-hidden />
                  ) : (
                    <Eye className="size-5 text-ink-2" aria-hidden />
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
            <TextField
              label="Gehzeit in Minuten"
              optional
              type="number"
              inputMode="numeric"
              defaultValue={2}
              hint="ab Haupteingang"
            />
            <TextField
              label="PIN für die Tür"
              defaultValue="4711"
              readOnly
              hint="Nur lesbar: du kannst den PIN markieren und kopieren."
            />
            <TextField
              label="Raum"
              defaultValue="I-0.12 Besprechung"
              disabled
              hint="Deaktiviert: der Raum steht für diese Buchung fest."
            />
          </div>
          {/* Eine Wahl mit Folge (Standort-Dialog, INT-29) und das Schild „Simulation“ */}
          <fieldset className="mt-6 flex max-w-3xl flex-col">
            <legend className="mb-1 flex flex-wrap items-center gap-3 text-lg font-semibold text-ink">
              Wo bist du gerade? <SimulationBadge />
            </legend>
            <Radio
              name="ui-standort"
              value="none"
              defaultChecked
              label="Nicht im MCI-Netz"
              hint="Buchungen frühestens 60 Minuten im Voraus."
            />
            <Radio
              name="ui-standort"
              value="1"
              label="Im MCI-Netz von MCI I"
              hint="Gehzeit als Vorlauf für Räume in MCI I, sonst 60 Minuten."
            />
          </fieldset>
        </Section>

        <Section title="Hinweise">
          <div className="grid max-w-3xl gap-3">
            <Notice>
              Checke innerhalb von 5 Minuten nach Beginn ein, sonst wird der Raum frei.
            </Notice>
            <Notice icon={<Clock className="size-4.5" />}>
              Deine Sitzung ist abgelaufen. Melde dich erneut an.
            </Notice>
            <Notice icon={<MapPin className="size-4.5" />}>
              Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf: frei bis 11:00.
            </Notice>
            <Notice variant="danger">
              Die Buchung hat gerade nicht geklappt. Versuche es gleich noch einmal.
            </Notice>
          </div>
        </Section>

        <Section title="Flächen">
          <div className="grid gap-4 sm:grid-cols-2">
            <Surface padding="lg">
              <p className="font-semibold text-ink">Umrandete Fläche</p>
              <p className="mt-1 text-sm text-ink-2">
                Weiß mit Haarlinie, für das eine Objekt, um das es auf dem Bildschirm geht. Listen
                sind Zeilen, keine Karten.
              </p>
            </Surface>
            <Surface variant="inset" padding="lg">
              <p className="font-semibold text-ink">Ruhige Fläche</p>
              <p className="mt-1 text-sm text-ink-2">
                Gruppiert Text und Hinweise. Felder und umrandete Schaltflächen stehen auf Weiß.
              </p>
            </Surface>
          </div>
          {/* Zeilen mit Haarlinien: so sieht eine Liste aus */}
          <ul className="border-b border-line">
            {[
              {
                code: 'I-0.12',
                name: 'Besprechung',
                meta: '6 Plätze · Bildschirm · 2 Min Gehzeit',
              },
              { code: 'I-0.15', name: 'Projektraum', meta: '10 Plätze · Display · 2 Min Gehzeit' },
            ].map(({ code, name, meta }) => (
              <li key={code} className="border-t border-line py-3">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="schild text-[1.25rem]">{code}</span>
                  <span className="font-medium">{name}</span>
                </p>
                <p className="text-meta text-ink-2">{meta}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Laden und Leere">
          <div className="space-y-3 py-2" aria-hidden="true">
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <EmptyState
            icon={<CalendarX2 className="size-6" aria-hidden />}
            title="Noch keine Buchungen"
            description="Such dir einen freien Raum aus, die Buchung erscheint dann hier."
            action={<Button variant="secondary">Räume ansehen</Button>}
          />
        </Section>

        <Section title="Sheet, Dialog und Toast">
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
            title="I-0.12 buchen"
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
            description="I-0.12, heute 14:00 bis 15:00. Das lässt sich nicht rückgängig machen."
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
    </>
  );
}
