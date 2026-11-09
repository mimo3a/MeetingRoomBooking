import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { AXIS_HEIGHT, LINE_HEIGHT, barsHeight } from '@/stats/chartSizes';
import { bookingCountText, countText, hoursText, percentText } from '@/stats/statsFormat';

/*
 * Die Diagramme der Statistik mit Recharts (INT-40). Eigene Datei, die erst nachlädt
 * (`React.lazy` in UtilizationChart.tsx und BookingsChart.tsx): Titel, Auswahl, Kennzahlen und
 * Tabellen stehen schon da, während Recharts (Paket „charts“, vite.config.ts) noch lädt.
 */

/** Der Balken ist 16 px dick (höchstens 24 px), in einer Zeile von 36 px (`chartSizes.ts`). */
const BAR_SIZE = 16;
const TICK_FONT = 13;
/**
 * Breite eines Zeichens bei 13 px, großzügig gerechnet (Ziffern und Großbuchstaben sind breiter als
 * der Schnitt): Ein Name, der mehr Zeichen hat, als in die Achse passen, endet mit „…“. Mit 7 px
 * ragten Raumcodes am Handy links aus dem Bild („/-1.02 Besprech…“).
 */
const CHAR_WIDTH = 8;
/** Abstand zwischen Name und Achse (`dx` des Namens). */
const TICK_GAP = 8;

/**
 * Kontrastmodus (forced-colors): Der Browser färbt SVG nicht um; Raumnamen, Werte, Achsen und die
 * Linie in `ink` stünden im dunklen Systemdesign unlesbar auf schwarzem Grund. `chart-forced-colors`
 * (index.css) setzt sie dort in die Systemfarben (`CanvasText`, Raster `GrayText`).
 */
const FORCED_COLORS = 'chart-forced-colors';

export interface BarDatum {
  id: number;
  name: string;
  value: number;
}

export interface LineDatum {
  start: string;
  tick: string;
  label: string;
  bookings: number;
  bookedHours: number;
  /** Angebrochene letzte Einheit (läuft noch oder endet nach dem Zeitraum): nur zum Teil gezählt. */
  partial: boolean;
}

/**
 * Raumname an der Achse. SVG-Text bricht nicht um: zu lange Namen enden mit „…“ (der ganze Name
 * steht im Titel unter dem Mauszeiger und in der Tabelle), statt am Rand abgeschnitten zu werden.
 */
function RoomTick({
  x,
  y,
  payload,
  maxChars,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: unknown };
  maxChars: number;
}) {
  const name = String(payload?.value ?? '');
  const short = name.length > maxChars ? `${name.slice(0, maxChars - 1).trimEnd()}…` : name;
  return (
    <text
      x={Number(x)}
      y={Number(y)}
      dx={-TICK_GAP}
      dy={4}
      textAnchor="end"
      fill="var(--ink)"
      fontSize={TICK_FONT}
    >
      {short !== name && <title>{name}</title>}
      {short}
    </text>
  );
}

/** Balken „Auslastung pro Raum“: waagrecht, ein Raum je Zeile, Wert am Ende des Balkens. */
export function UtilizationBars({ data }: { data: BarDatum[] }) {
  const wide = useMediaQuery('(min-width: 768px)');
  const labelWidth = wide ? 184 : 128;
  const height = barsHeight(data.length);
  return (
    <BarChart
      layout="vertical"
      data={data}
      responsive
      className={FORCED_COLORS}
      style={{ width: '100%', height }}
      margin={{ top: 0, right: 56, bottom: 0, left: 0 }}
      // Bedienbar ist die Tabelle; das Diagramm ist ein Bild mit Namen (role="img" darum)
      accessibilityLayer={false}
    >
      <CartesianGrid horizontal={false} stroke="var(--line)" />
      <XAxis
        type="number"
        domain={[0, 100]}
        ticks={[0, 25, 50, 75, 100]}
        tickFormatter={(value: number) => `${value} %`}
        tick={{ fill: 'var(--ink-2)', fontSize: 12 }}
        axisLine={false}
        tickLine={false}
        height={AXIS_HEIGHT}
        orientation="top"
      />
      <YAxis
        type="category"
        dataKey="name"
        width={labelWidth}
        interval={0}
        axisLine={{ stroke: 'var(--line-strong)' }}
        tickLine={false}
        tick={(props: object) => (
          <RoomTick {...props} maxChars={Math.floor((labelWidth - TICK_GAP) / CHAR_WIDTH)} />
        )}
      />
      <Bar
        dataKey="value"
        fill="var(--ink-2)"
        barSize={BAR_SIZE}
        // Rund nur am Ende, eckig an der Grundlinie
        radius={[0, 4, 4, 0]}
        isAnimationActive={false}
      >
        <LabelList
          dataKey="value"
          position="right"
          formatter={(value: unknown) => percentText(Number(value))}
          fill="var(--ink)"
          fontSize={TICK_FONT}
        />
      </Bar>
    </BarChart>
  );
}

/** Hinweis unter dem Mauszeiger: der Wert groß, die Zeiteinheit darunter (Tabelle hat dasselbe). */
function BucketTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: LineDatum }[];
}) {
  const datum = payload?.[0]?.payload;
  if (!active || !datum) return null;
  return (
    <div className="rounded-control border border-line bg-surface px-3 py-2 shadow-float">
      <p className="font-semibold text-ink tnum">{bookingCountText(datum.bookings)}</p>
      <p className="text-meta text-ink-2 tnum">{datum.label}</p>
      <p className="text-meta text-ink-2 tnum">{hoursText(datum.bookedHours)} gebucht</p>
    </div>
  );
}

/** Hohler Punkt am Ende der gestrichelten Linie: die angebrochene letzte Einheit. */
function PartialDot({
  cx,
  cy,
  index,
  last,
}: {
  cx?: number;
  cy?: number;
  index?: number;
  last: number;
}) {
  if (index !== last || cx === undefined || cy === undefined) return <g />;
  return (
    <circle
      className="stats-partial-dot"
      cx={cx}
      cy={cy}
      r={4}
      fill="var(--surface)"
      stroke="var(--ink)"
      strokeWidth={2}
    />
  );
}

/** Zahl am höchsten Punkt der Reihe (nur dort, nie an jedem Punkt). */
function PeakLabel({
  x,
  y,
  index,
  value,
  peak,
}: {
  x?: number | string;
  y?: number | string;
  index?: number;
  value?: unknown;
  peak: number;
}) {
  if (index !== peak) return null;
  return (
    <text
      x={Number(x)}
      y={Number(y)}
      dy={-12}
      textAnchor="middle"
      fill="var(--ink)"
      fontSize={13}
      fontWeight={600}
    >
      {countText(Number(value))}
    </text>
  );
}

export function BookingsLine({ data }: { data: LineDatum[] }) {
  const last = data.length - 1;
  const partial = data[last]?.partial ?? false;
  // Die angebrochene letzte Einheit hängt gestrichelt mit hohlem Punkt an der Linie und ist nie die
  // Spitze: Sie ist mit den ganzen Einheiten nicht vergleichbar
  const complete = partial ? data.slice(0, last) : data;
  const peak = complete.reduce(
    (best, datum, index) => (datum.bookings > (complete[best]?.bookings ?? -1) ? index : best),
    0,
  );
  const showPeak = (complete[peak]?.bookings ?? 0) > 0;
  const rows = data.map((datum, index) => ({
    ...datum,
    full: partial && index === last ? null : datum.bookings,
    rest: partial && index >= last - 1 ? datum.bookings : null,
  }));
  return (
    <LineChart
      data={rows}
      responsive
      className={FORCED_COLORS}
      style={{ width: '100%', height: LINE_HEIGHT }}
      margin={{ top: 24, right: 16, bottom: 0, left: 0 }}
      accessibilityLayer={false}
    >
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis
        dataKey="tick"
        tick={{ fill: 'var(--ink-2)', fontSize: 12 }}
        tickLine={false}
        axisLine={{ stroke: 'var(--line-strong)' }}
        interval="preserveStartEnd"
        minTickGap={12}
      />
      <YAxis
        allowDecimals={false}
        width={40}
        tick={{ fill: 'var(--ink-2)', fontSize: 12 }}
        tickLine={false}
        axisLine={false}
      />
      <Tooltip
        content={<BucketTooltip />}
        cursor={{ stroke: 'var(--line-strong)', strokeWidth: 1 }}
        isAnimationActive={false}
      />
      <Line
        dataKey="full"
        type="linear"
        stroke="var(--ink)"
        strokeWidth={2}
        dot={{ r: 4, fill: 'var(--ink)', stroke: 'var(--surface)', strokeWidth: 2 }}
        activeDot={{ r: 6, fill: 'var(--ink)', stroke: 'var(--surface)', strokeWidth: 2 }}
        label={showPeak ? (props: object) => <PeakLabel {...props} peak={peak} /> : false}
        isAnimationActive={false}
      />
      {partial && (
        <Line
          dataKey="rest"
          type="linear"
          stroke="var(--ink)"
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={(props: object) => <PartialDot {...props} last={last} />}
          activeDot={{ r: 6, fill: 'var(--ink)', stroke: 'var(--surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      )}
    </LineChart>
  );
}
