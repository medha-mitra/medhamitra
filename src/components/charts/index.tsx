/**
 * Lightweight SVG charts on d3-scale / d3-shape (the primitives Recharts wraps).
 * Every chart has a hover tooltip; multi-series charts always show a legend.
 * Categorical colours come from the validated --color-c1..c4 order.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { scaleBand, scaleLinear, scalePoint } from 'd3-scale';
import { area, arc, curveMonotoneX, line, pie } from 'd3-shape';
import { useElementWidth } from '@/hooks';
import { cn } from '@/lib/utils';

export const SERIES_COLORS = ['var(--color-c1)', 'var(--color-c2)', 'var(--color-c3)', 'var(--color-c4)'];

export interface Series { name: string; values: number[]; color?: string }

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / p / 0.5) * 0.5 * p;
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] shadow-lift"
      style={{ left, top: y - 10 }}>
      {children}
    </div>
  );
}

export function Legend({ series, className }: { series: { name: string; color?: string }[]; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-2', className)}>
      {series.map((s, i) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color ?? SERIES_COLORS[i] }} />{s.name}
        </span>
      ))}
    </div>
  );
}

/** Line / area chart with crosshair tooltip. */
export function LineChart({ labels, series, height = 220, format = (v) => String(v), area: filled = false, tickEvery = 1 }: {
  labels: string[]; series: Series[]; height?: number; format?: (v: number) => string; area?: boolean; tickEvery?: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 12, r: 12, b: 26, l: 44 };
  const w = Math.max(0, width - m.l - m.r);
  const h = height - m.t - m.b;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values)));
  const x = useMemo(() => scalePoint<number>().domain(labels.map((_, i) => i)).range([0, w]), [labels, w]);
  const y = useMemo(() => scaleLinear().domain([0, max]).range([h, 0]), [max, h]);
  const ticks = y.ticks(4);

  return (
    <div>
      {series.length > 1 && <Legend series={series} className="mb-3" />}
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} className="overflow-visible" role="img" aria-label={`Line chart of ${series.map((s) => s.name).join(' and ')}`}>
            <g transform={`translate(${m.l},${m.t})`}>
              {ticks.map((t) => (
                <g key={t} transform={`translate(0,${y(t)})`}>
                  <line x2={w} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : '2 4'} />
                  <text x={-10} dy="0.32em" textAnchor="end" className="fill-ink-4 text-[11px] tabular">{format(t)}</text>
                </g>
              ))}
              {labels.map((l, i) => (i % tickEvery === 0 || i === labels.length - 1) && (
                <text key={i} x={x(i)} y={h + 18} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'} className="fill-ink-4 text-[11px]">{l}</text>
              ))}
              {series.map((s, si) => {
                const color = s.color ?? SERIES_COLORS[si];
                const pts = s.values.map((v, i) => [x(i) ?? 0, y(v)] as [number, number]);
                const d = line().curve(curveMonotoneX)(pts) ?? '';
                const a = area().curve(curveMonotoneX).y0(h)(pts) ?? '';
                return (
                  <g key={s.name}>
                    {filled && <path d={a} fill={color} opacity={0.08} />}
                    <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {hover !== null && <circle cx={pts[hover][0]} cy={pts[hover][1]} r={4.5} fill={color} stroke="var(--color-surface)" strokeWidth={2} />}
                  </g>
                );
              })}
              {hover !== null && <line x1={x(hover)} x2={x(hover)} y2={h} stroke="var(--color-ink-4)" strokeDasharray="3 3" />}
              <rect width={w} height={h} fill="transparent"
                onMouseLeave={() => setHover(null)}
                onMouseMove={(e) => {
                  const px = e.clientX - (e.currentTarget.getBoundingClientRect().left);
                  const step = labels.length > 1 ? w / (labels.length - 1) : w;
                  setHover(Math.max(0, Math.min(labels.length - 1, Math.round(px / step))));
                }} />
            </g>
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tooltip x={m.l + (x(hover) ?? 0)} y={m.t + Math.min(...series.map((s) => y(s.values[hover])))} width={width}>
            <p className="mb-0.5 font-medium text-ink">{labels[hover]}</p>
            {series.map((s, i) => (
              <p key={s.name} className="flex items-center gap-1.5 text-ink-2">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: s.color ?? SERIES_COLORS[i] }} />
                {series.length > 1 && <span>{s.name}</span>}<span className="ml-auto pl-2 font-medium tabular text-ink">{format(s.values[hover])}</span>
              </p>
            ))}
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** Vertical bars (single series, or several grouped). */
export function BarChart({ labels, series, height = 220, format = (v) => String(v), tickEvery = 1 }: {
  labels: string[]; series: Series[]; height?: number; format?: (v: number) => string; tickEvery?: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 12, r: 8, b: 26, l: 44 };
  const w = Math.max(0, width - m.l - m.r);
  const h = height - m.t - m.b;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values)));
  const x = scaleBand<number>().domain(labels.map((_, i) => i)).range([0, w]).paddingInner(0.28).paddingOuter(0.1);
  const inner = scaleBand<number>().domain(series.map((_, i) => i)).range([0, x.bandwidth()]).paddingInner(0.12);
  const y = scaleLinear().domain([0, max]).range([h, 0]);
  return (
    <div>
      {series.length > 1 && <Legend series={series} className="mb-3" />}
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`Bar chart of ${series.map((s) => s.name).join(' and ')}`}>
            <g transform={`translate(${m.l},${m.t})`}>
              {y.ticks(4).map((t) => (
                <g key={t} transform={`translate(0,${y(t)})`}>
                  <line x2={w} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : '2 4'} />
                  <text x={-10} dy="0.32em" textAnchor="end" className="fill-ink-4 text-[11px] tabular">{format(t)}</text>
                </g>
              ))}
              {labels.map((l, i) => (
                <g key={i} transform={`translate(${x(i)},0)`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <rect x={-x.step() * 0.14} width={x.step()} height={h} fill={hover === i ? 'var(--color-sunken)' : 'transparent'} opacity={0.7} />
                  {series.map((s, si) => {
                    const bh = h - y(s.values[i]);
                    const bw = inner.bandwidth();
                    const r = Math.min(4, bw / 2, bh);
                    const bx = inner(si) ?? 0;
                    const by = y(s.values[i]);
                    return <path key={si} fill={s.color ?? SERIES_COLORS[si]}
                      d={`M${bx},${by + bh}V${by + r}Q${bx},${by} ${bx + r},${by}H${bx + bw - r}Q${bx + bw},${by} ${bx + bw},${by + r}V${by + bh}Z`} />;
                  })}
                  {(i % tickEvery === 0) && <text x={x.bandwidth() / 2} y={h + 18} textAnchor="middle" className="fill-ink-4 text-[11px]">{l}</text>}
                </g>
              ))}
            </g>
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tooltip x={m.l + (x(hover) ?? 0) + x.bandwidth() / 2} y={m.t + y(Math.max(...series.map((s) => s.values[hover])))} width={width}>
            <p className="mb-0.5 font-medium text-ink">{labels[hover]}</p>
            {series.map((s, i) => (
              <p key={s.name} className="flex items-center gap-1.5 text-ink-2">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: s.color ?? SERIES_COLORS[i] }} />
                {series.length > 1 && <span>{s.name}</span>}<span className="ml-auto pl-2 font-medium tabular text-ink">{format(s.values[hover])}</span>
              </p>
            ))}
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** Ranked horizontal bars — reads well on mobile, labels never collide. */
export function RankBars({ items, format = (v) => String(v), color = 'var(--color-c1)' }: {
  items: { label: string; value: number }[]; format?: (v: number) => string; color?: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.label} className="group" title={`${it.label}: ${format(it.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-ink-2">{it.label}</span>
            <span className="shrink-0 font-medium tabular text-ink">{format(it.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-sunken">
            <div className="h-full rounded-full transition-[width,opacity] duration-500 group-hover:opacity-80" style={{ width: `${(it.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Donut with centre label and legend. */
export function Donut({ data, size = 168, centre, format = (v) => String(v) }: {
  data: { label: string; value: number; color?: string }[]; size?: number; centre?: ReactNode; format?: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((n, d) => n + d.value, 0) || 1;
  const arcs = pie<{ value: number }>().value((d) => d.value).sort(null).padAngle(0.025)(data);
  const r = size / 2;
  const gen = arc<(typeof arcs)[number]>().innerRadius(r * 0.7).outerRadius(r).cornerRadius(3);
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} role="img" aria-label={data.map((d) => `${d.label} ${Math.round((d.value / total) * 100)}%`).join(', ')}>
          <g transform={`translate(${r},${r})`}>
            {arcs.map((a, i) => (
              <path key={i} d={gen(a) ?? ''} fill={data[i].color ?? SERIES_COLORS[i]} opacity={hover === null || hover === i ? 1 : 0.4}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="transition-opacity" />
            ))}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {hover !== null
            ? <><span className="font-display text-xl font-semibold tabular">{Math.round((data[hover].value / total) * 100)}%</span><span className="text-[12px] text-ink-3">{data[hover].label}</span></>
            : centre}
        </div>
      </div>
      <ul className="space-y-2 text-[13px]">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: d.color ?? SERIES_COLORS[i] }} />
            <span className="text-ink-2">{d.label}</span>
            <span className="ml-2 font-medium tabular text-ink">{format(d.value)}</span>
            <span className="text-ink-4 tabular">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Score ring for result headers. */
export function ScoreRing({ value, size = 132, stroke = 10, label, dark = false }: { value: number; size?: number; stroke?: number; label?: ReactNode; dark?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <defs><linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={dark ? '#e3a008' : '#4935e8'} /><stop offset="1" stopColor={dark ? '#e3a008' : '#4935e8'} /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? 'rgb(255 255 255 / 0.12)' : 'var(--color-sunken)'} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ring-grad)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.7,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{label}</div>
    </div>
  );
}
