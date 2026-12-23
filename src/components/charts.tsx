import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  type ChartOptions,
  type Plugin,
} from 'chart.js';
import { useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { useApp } from '../lib/app-context';
import type { FlowMonth, SavedPoint } from '../lib/budget';
import { monthName, periodLabel, shortDate } from '../lib/dates';
import { FocusContext } from '../lib/focus';
import { useInk } from '../lib/ink';
import { arrow, formatMoney, percentChange, percentOf } from '../lib/money';
import { TipCard } from './TipCard';

Chart.register(ArcElement, BarElement, CategoryScale, Filler, LinearScale, LineElement, PointElement);
Chart.defaults.font.family = "'Geist Variable', system-ui, sans-serif";
Chart.defaults.font.size = 13;

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const animation = still ? (false as const) : { duration: 600 };
const FONT = "13px 'Geist Variable', system-ui, sans-serif";

type Ink = ReturnType<typeof useInk>;

const axes = (ink: Ink, xLabels?: (i: number) => string | string[]) => ({
  x: {
    grid: { display: false },
    border: { color: ink.grid },
    ticks: { color: ink.text, maxRotation: 0, autoSkipPadding: 12, ...(xLabels ? { callback: (_: unknown, i: number) => xLabels(i) } : {}) },
  },
  y: {
    beginAtZero: true,
    grid: { color: ink.grid },
    border: { display: false },
    ticks: {
      color: ink.text,
      maxTicksLimit: 5,
      callback: (v: string | number) => {
        const n = Number(v);
        const k = Math.abs(n) >= 1000 ? `${+(Math.abs(n) / 1000).toFixed(1)}K` : Math.abs(n);
        return `${n < 0 ? '−' : ''}$${k}`;
      },
    },
  },
});

type Area = { left: number; top: number; width: number; height: number };

/* Draws direct labels on the canvas, and reports where the plot sits so the
   hover layer can line up with it. Both read the latest values through a ref. */
function usePlot(draw: (ctx: CanvasRenderingContext2D, chart: Chart) => void) {
  const [area, setArea] = useState<Area | null>(null);
  const latest = useRef(draw);
  latest.current = draw;
  const plugin = useMemo<Plugin>(
    () => ({
      id: 'labels',
      afterLayout(chart) {
        const { left, top, right, bottom } = chart.chartArea;
        const next = { left, top, width: right - left, height: bottom - top };
        setArea((was) => (was && was.left === next.left && was.top === next.top && was.width === next.width && was.height === next.height ? was : next));
      },
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        latest.current(ctx, chart);
        ctx.restore();
      },
    }),
    [],
  );
  return { area, plugins: [plugin] };
}

/**
 * One layer over a chart that picks the column nearest the pointer. It works by
 * mouse, tap, sliding a finger sideways, and arrow keys, and shows exact numbers.
 */
function Scrub({ area, count, points, label, words, tip, active, onActive }: {
  area: Area | null;
  count: number;
  points?: boolean; // values sit on the edges, as in a line chart
  label: string;
  words: (i: number) => string;
  tip: (i: number) => ReactNode;
  active: number | null;
  onActive: (i: number | null) => void;
}) {
  const { hint } = useContext(FocusContext);
  const layer = useRef<HTMLDivElement>(null);
  if (!area || !count) return null;
  const step = area.width / Math.max(1, points ? count - 1 : count);
  const centre = (i: number) => (points ? i * step : (i + 0.5) * step);
  const show = (i: number) => {
    const box = layer.current!.getBoundingClientRect();
    onActive(i);
    hint(tip(i), new DOMRect(box.left + centre(i) - 1, box.top, 2, box.height));
  };
  const hide = () => {
    onActive(null);
    hint(null);
  };
  const at = (e: { clientX: number }) => {
    const x = e.clientX - layer.current!.getBoundingClientRect().left;
    return Math.max(0, Math.min(count - 1, points ? Math.round(x / step) : Math.floor(x / step)));
  };
  return (
    <div
      ref={layer}
      className="scrub"
      data-link="chart"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={(active ?? count - 1) + 1}
      aria-valuetext={words(active ?? count - 1)}
      style={{ left: area.left, top: area.top, width: area.width, height: area.height }}
      onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons > 0) && at(e) !== active && show(at(e))}
      onPointerDown={(e) => show(at(e))}
      // Again after the last focused item has let go, which clears its own tip.
      onClick={(e) => show(at(e))}
      onPointerCancel={hide}
      onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(active ?? count - 1)}
      onBlur={hide}
      onKeyDown={(e) => {
        const now = active ?? count - 1;
        const to = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: count - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        show(Math.max(0, Math.min(count - 1, to)));
      }}
    >
      {active !== null && <span className={points ? 'at line' : 'at'} style={points ? { left: centre(active) } : { left: active * step, width: step }} />}
    </div>
  );
}

export type Slice = { id: string; name: string; cents: number; colour: string };

export function SpendingDonut({ slices, active, onActive, onPick }: { slices: Slice[]; active: number | null; onActive: (i: number | null) => void; onPick: (i: number) => void }) {
  const ink = useInk();
  const total = slices.reduce((s, x) => s + x.cents, 0);
  const { plugins } = usePlot((ctx, chart) => {
    ctx.font = `600 ${FONT}`;
    chart.getDatasetMeta(0).data.forEach((el, i) => {
      const { x, y, startAngle, endAngle, outerRadius } = el as unknown as { x: number; y: number; startAngle: number; endAngle: number; outerRadius: number };
      const share = percentOf(slices[i]?.cents ?? 0, total);
      if (share < 5) return;
      const mid = (startAngle + endAngle) / 2;
      ctx.globalAlpha = active === null || active === i ? 1 : 0.4;
      ctx.fillStyle = ink.ink;
      ctx.fillText(`${share}%`, x + Math.cos(mid) * (outerRadius + 16), y + Math.sin(mid) * (outerRadius + 12));
    });
  });
  return (
    <Doughnut
      aria-hidden="true"
      plugins={plugins as Plugin<'doughnut'>[]}
      data={{
        labels: slices.map((s) => s.name),
        datasets: [
          {
            data: slices.map((s) => s.cents / 100),
            backgroundColor: slices.map((s, i) => (active === null || active === i ? s.colour : `${s.colour}55`)),
            borderColor: ink.panel,
            hoverBorderColor: ink.panel,
            borderWidth: 3,
            borderRadius: 5,
          },
        ],
      }}
      options={{
        cutout: '71%',
        animation,
        maintainAspectRatio: false,
        layout: { padding: { left: 30, right: 30, top: 20, bottom: 20 } },
        onHover: (e, hit) => {
          // On touch, tapping pins instead.
          if ((e.native as globalThis.PointerEvent | null)?.type === 'mousemove') onActive(hit.length ? hit[0].index : null);
        },
        onClick: (_, hit) => hit.length && onPick(hit[0].index),
        plugins: { legend: { display: false } },
      }}
    />
  );
}

/** One bar per month: all the income, split into bills, everyday spending and what was saved. */
export function FlowBars({ months }: { months: FlowMonth[] }) {
  const ink = useInk();
  const { state, money } = useApp();
  const [active, setActive] = useState<number | null>(null);
  const whole = (c: number) => formatMoney(c, state.settings.currency, false);
  const faded = (colour: string) => months.map((m) => (m.current ? `${colour}66` : colour));

  const { area, plugins } = usePlot((ctx, chart) => {
    const top = chart.scales.y;
    const tight = chart.chartArea.width / months.length < 54;
    const say = (text: string, x: number, y: number) => {
      // A thin edge keeps gridlines from running through the words.
      ctx.strokeStyle = ink.panel;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    };
    months.forEach((m, i) => {
      const x = chart.scales.x.getPixelForValue(i);
      const y = top.getPixelForValue(Math.max(m.incomeCents, m.billsCents + m.everydayCents) / 100);
      if (m.current) {
        ctx.font = `600 ${FONT}`;
        ctx.fillStyle = ink.text;
        say('So Far', x, y - 11);
        return;
      }
      ctx.font = `700 ${FONT}`;
      ctx.fillStyle = m.savedCents < 0 ? ink.bad : ink.savedText;
      say(tight && Math.abs(m.savedCents) >= 100000 ? `${m.savedCents < 0 ? '−' : ''}$${(Math.abs(m.savedCents) / 100000).toFixed(1)}K` : whole(m.savedCents), x, y - 27);
      ctx.font = `500 ${FONT}`;
      ctx.fillStyle = ink.text;
      if (m.incomeCents) say(`${m.rate}%`, x, y - 11);
    });
  });

  const tip = (i: number) => {
    const m = months[i];
    const share = (c: number) => (m.incomeCents ? `${money(c)}, ${percentOf(c, m.incomeCents)}%` : money(c));
    const was = months[i - 1];
    const change = was && !m.current && was.savedCents > 0 ? percentChange(m.savedCents, was.savedCents) : undefined;
    return (
      <TipCard
        title={`${m.current ? 'So far, ' : ''}${periodLabel(m.period)}`}
        rows={[
          ['Income', money(m.incomeCents)],
          ['Bills', share(m.billsCents), ink.bills],
          ['Everyday', share(m.everydayCents), ink.everyday],
          [m.current ? 'Left so far' : m.savedCents < 0 ? 'Short' : 'Saved', share(m.savedCents), ink.saved],
          change !== undefined && [`Against ${monthName(was.period)}`, arrow(change)],
        ]}
      />
    );
  };
  const words = (i: number) => {
    const m = months[i];
    return `${monthName(m.period)}${m.current ? ' so far' : ''}: income ${money(m.incomeCents)}, bills ${money(m.billsCents)}, everyday ${money(m.everydayCents)}, ${m.current ? 'left' : 'saved'} ${money(m.savedCents)}`;
  };
  const bar = { maxBarThickness: 54, categoryPercentage: 0.86, barPercentage: 0.82, borderColor: ink.panel, borderWidth: 1.5, borderSkipped: false as const, borderRadius: 7 };
  const options: ChartOptions<'bar'> = {
    maintainAspectRatio: false,
    animation,
    events: [],
    layout: { padding: { top: 38 } },
    plugins: { legend: { display: false } },
    scales: {
      x: { ...axes(ink).x, stacked: true },
      y: { ...axes(ink).y, stacked: true },
    },
  };
  return (
    <>
      <Bar
        aria-hidden="true"
        plugins={plugins as Plugin<'bar'>[]}
        options={options}
        data={{
          labels: months.map((m) => monthName(m.period)),
          datasets: [
            { label: 'Bills', data: months.map((m) => m.billsCents / 100), backgroundColor: faded(ink.bills), ...bar },
            { label: 'Everyday', data: months.map((m) => m.everydayCents / 100), backgroundColor: faded(ink.everyday), ...bar },
            { label: 'Saved', data: months.map((m) => Math.max(0, m.savedCents) / 100), backgroundColor: faded(ink.saved), ...bar },
          ],
        }}
      />
      <Scrub area={area} count={months.length} label="Cash flow by month" words={words} tip={tip} active={active} onActive={setActive} />
    </>
  );
}

/** Total saved, month by month, with this month's plan as a dashed step at the end. */
export function SavedLine({ points }: { points: SavedPoint[] }) {
  const ink = useInk();
  const { state, money } = useApp();
  const [active, setActive] = useState<number | null>(null);
  const whole = (c: number) => formatMoney(c, state.settings.currency, false);
  const end = points.reduce((last, p, i) => (p.planned ? last : i), 0);

  const { area, plugins } = usePlot((ctx, chart) => {
    const label = (i: number, align: CanvasTextAlign, dx: number) => {
      const el = chart.getDatasetMeta(0).data[i];
      if (!el) return;
      ctx.font = `700 ${FONT}`;
      ctx.textAlign = align;
      ctx.fillStyle = i === end ? ink.savedText : ink.ink;
      ctx.fillText(whole(points[i].cents), el.x + dx, el.y - 17);
    };
    label(0, 'left', -4);
    label(end, end === points.length - 1 ? 'right' : 'center', end === points.length - 1 ? 4 : -14);
  });
  const tip = (i: number) => {
    const p = points[i];
    const grown = percentChange(p.cents, points[0].cents);
    return (
      <TipCard
        title={shortDate(p.date)}
        rows={[
          [p.planned ? 'On track for' : 'Total saved', money(p.cents)],
          i > 0 && [p.planned ? 'Planned this month' : 'Added', `▲ ${money(p.addedCents)}`.replace(/▲ −/, '▼ ')],
          i > 0 && grown !== null && ['Since the start', arrow(grown)],
        ]}
      />
    );
  };
  return (
    <>
      <Line
        aria-hidden="true"
        plugins={plugins as Plugin<'line'>[]}
        data={{
          labels: points.map((p) => shortDate(p.date)),
          datasets: [
            {
              data: points.map((p) => p.cents / 100),
              borderColor: ink.saved,
              backgroundColor: `${ink.saved}2b`,
              fill: 'origin',
              borderWidth: 3,
              tension: 0.25,
              pointRadius: points.map((_, i) => (i === active ? 6 : i === 0 || i === end ? 5 : 3)),
              pointBackgroundColor: points.map((p) => (p.planned ? ink.panel : ink.saved)),
              pointBorderColor: points.map((p) => (p.planned ? ink.saved : ink.panel)),
              pointBorderWidth: 2,
              segment: {
                borderDash: (s) => (points[s.p1DataIndex]?.planned ? [5, 5] : undefined),
                backgroundColor: (s) => (points[s.p1DataIndex]?.planned ? `${ink.saved}12` : undefined),
              },
              clip: false,
            },
          ],
        }}
        options={{ maintainAspectRatio: false, animation, events: [], layout: { padding: { top: 28, right: 12 } }, plugins: { legend: { display: false } }, scales: axes(ink) }}
      />
      <Scrub
        area={area}
        points
        count={points.length}
        label="Total saved over time"
        words={(i) => `${shortDate(points[i].date)}: ${points[i].planned ? 'on track for' : 'total saved'} ${money(points[i].cents)}${i ? `, ${money(points[i].addedCents)} added` : ''}`}
        tip={tip}
        active={active}
        onActive={setActive}
      />
    </>
  );
}

/** Everyday spending added up through the month, against the month before. */
export function PaceLines({ days, now, last }: { days: string[]; now: number[]; last: (number | null)[] }) {
  const ink = useInk();
  const { state, money } = useApp();
  const [active, setActive] = useState<number | null>(null);
  const whole = (c: number) => formatMoney(c, state.settings.currency, false);
  const lastEnd = last.reduce<number>((n, v, i) => (v === null ? n : i), 0);
  const point = { pointRadius: 0, tension: 0.2, clip: false as const };

  const { area, plugins } = usePlot((ctx, chart) => {
    const end = (set: number, i: number, text: string, colour: string, align: CanvasTextAlign, dy: number) => {
      const el = chart.getDatasetMeta(set).data[i];
      if (!el) return;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(el.x, el.y, 5, 0, 7);
      ctx.fill();
      ctx.font = `700 ${FONT}`;
      ctx.textAlign = align;
      ctx.fillText(text, el.x + (align === 'right' ? 4 : -4), el.y + dy);
    };
    end(1, lastEnd, `Last Month ${whole(last[lastEnd] ?? 0)}`, ink.text, 'right', -17);
    // Set to the right of the line's end, where nothing is drawn yet, unless the month is nearly over.
    const room = chart.chartArea.right - (chart.getDatasetMeta(0).data[now.length - 1]?.x ?? 0);
    end(0, now.length - 1, `So Far ${whole(now[now.length - 1])}`, ink.savedText, room > 78 ? 'left' : 'right', 24);
    if (active !== null)
      [0, 1].forEach((set) => {
        const el = chart.getDatasetMeta(set).data[active];
        if (!el || (set ? last : now)[active] == null) return;
        ctx.fillStyle = set ? ink.last : ink.saved;
        ctx.beginPath();
        ctx.arc(el.x, el.y, 5, 0, 7);
        ctx.fill();
      });
  });
  const gap = (i: number) => (now[i] !== undefined && last[i] !== null ? now[i] - last[i]! : null);
  return (
    <>
      <Line
        aria-hidden="true"
        plugins={plugins as Plugin<'line'>[]}
        data={{
          labels: days,
          datasets: [
            { data: days.map((_, i) => (now[i] === undefined ? null : now[i] / 100)), borderColor: ink.saved, backgroundColor: `${ink.saved}22`, fill: 'origin', borderWidth: 3, ...point },
            { data: last.map((v) => v && v / 100), borderColor: ink.last, borderDash: [5, 4], borderWidth: 2, ...point },
          ],
        }}
        options={{ maintainAspectRatio: false, animation, events: [], layout: { padding: { top: 26, right: 8 } }, plugins: { legend: { display: false } }, scales: axes(ink, (i) => days[i]) }}
      />
      <Scrub
        area={area}
        points
        count={days.length}
        label="Everyday spending by day"
        words={(i) => `By ${days[i]}: ${now[i] === undefined ? '' : `${money(now[i])} this month, `}${last[i] === null ? '' : `${money(last[i]!)} last month`}`}
        tip={(i) => (
          <TipCard
            title={`By ${days[i]}`}
            rows={[
              now[i] !== undefined && ['This month', money(now[i]), ink.saved],
              last[i] !== null && ['Last month', money(last[i]!), ink.last],
              gap(i) !== null && gap(i) !== 0 && [gap(i)! < 0 ? 'Less' : 'More', `${gap(i)! < 0 ? '▼' : '▲'} ${money(Math.abs(gap(i)!))}`],
            ]}
          />
        )}
        active={active}
        onActive={setActive}
      />
    </>
  );
}
