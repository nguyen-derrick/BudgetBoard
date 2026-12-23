import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
  type TooltipOptions,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { useApp } from '../lib/app-context';

Chart.register(ArcElement, BarElement, CategoryScale, Filler, LinearScale, LineElement, PointElement, Tooltip);
Chart.defaults.font.family = "'Geist Variable', system-ui, sans-serif";
Chart.defaults.font.size = 13;

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const animation = still ? (false as const) : { duration: 600 };

function useInk() {
  const { dark } = useApp();
  return dark
    ? { text: '#c9c0b3', grid: '#54483b', panel: '#3a3027', tip: '#f0ebe3', tipText: '#2e261e', in: '#7dba5a', out: '#dc9a33', last: '#8d8376' }
    : { text: '#5f584c', grid: '#ece6dd', panel: '#ffffff', tip: '#1f1b16', tipText: '#faf9f7', in: '#4c8c2b', out: '#d98a04', last: '#a79c8c' };
}

type Ink = ReturnType<typeof useInk>;
const tip = (ink: Ink) => ({
  backgroundColor: ink.tip,
  titleColor: ink.tipText,
  bodyColor: ink.tipText,
  padding: 10,
  cornerRadius: 9,
  boxPadding: 5,
  usePointStyle: true,
});
const scales = (ink: Ink) => ({
  x: { grid: { display: false }, border: { color: ink.grid }, ticks: { color: ink.text, maxRotation: 0, autoSkipPadding: 18 } },
  y: {
    grid: { color: ink.grid },
    border: { display: false },
    ticks: {
      color: ink.text,
      maxTicksLimit: 6,
      callback: (v: string | number) => {
        const n = Number(v);
        const k = Math.abs(n) >= 1000 ? `${+(Math.abs(n) / 1000).toFixed(1)}K` : Math.abs(n);
        return `${n < 0 ? '−' : ''}$${k}`;
      },
    },
  },
});

export type Slice = { id: string; name: string; cents: number; colour: string };

export function SpendingDonut({ slices, active, onActive, onPick }: { slices: Slice[]; active: number | null; onActive: (i: number | null) => void; onPick: (i: number) => void }) {
  const ink = useInk();
  return (
    <Doughnut
      aria-hidden="true"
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
        cutout: '70%',
        animation,
        maintainAspectRatio: false,
        onHover: (e, hit) => {
          // On touch, tapping pins instead.
          if ((e.native as PointerEvent | null)?.type === 'mousemove') onActive(hit.length ? hit[0].index : null);
        },
        onClick: (_, hit) => hit.length && onPick(hit[0].index),
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
      }}
    />
  );
}

export type MonthBar = { label: string; inCents: number; outCents: number };

export function MonthBars({ months }: { months: MonthBar[] }) {
  const ink = useInk();
  const { money } = useApp();
  const options: ChartOptions<'bar'> = {
    maintainAspectRatio: false,
    animation,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...(tip(ink) as Partial<TooltipOptions<'bar'>>),
        callbacks: {
          label: (c) => ` ${c.dataset.label}: ${money(Math.round(Number(c.raw) * 100))}`,
          footer: (items) => `Kept: ${money(months[items[0].dataIndex].inCents - months[items[0].dataIndex].outCents)}`,
        },
      },
    },
    scales: scales(ink),
  };
  const bar = { maxBarThickness: 26, borderRadius: 4, categoryPercentage: 0.62, barPercentage: 0.9 };
  return (
    <Bar
      aria-hidden="true"
      options={options}
      data={{
        labels: months.map((m) => m.label),
        datasets: [
          { label: 'Money in', data: months.map((m) => m.inCents / 100), backgroundColor: ink.in, ...bar },
          { label: 'Money out', data: months.map((m) => m.outCents / 100), backgroundColor: ink.out, ...bar },
        ],
      }}
    />
  );
}

export function BalanceLines({ labels, now, last }: { labels: string[]; now: (number | null)[]; last: (number | null)[] }) {
  const ink = useInk();
  const { money } = useApp();
  const point = { pointRadius: 0, pointHoverRadius: 5, pointHoverBorderColor: ink.panel, pointHoverBorderWidth: 2, stepped: 'before' as const };
  return (
    <Line
      aria-hidden="true"
      data={{
        labels,
        datasets: [
          { label: 'This month', data: now.map((v) => v && v / 100), borderColor: ink.in, backgroundColor: `${ink.in}1f`, fill: 'origin', borderWidth: 2.5, ...point },
          { label: 'Last month', data: last.map((v) => v && v / 100), borderColor: ink.last, borderDash: [5, 4], borderWidth: 2, ...point },
        ],
      }}
      options={{
        maintainAspectRatio: false,
        animation,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...(tip(ink) as Partial<TooltipOptions<'line'>>),
            callbacks: { label: (c) => ` ${c.dataset.label}: ${money(Math.round(Number(c.raw) * 100))}` },
          },
        },
        scales: scales(ink),
      }}
    />
  );
}
