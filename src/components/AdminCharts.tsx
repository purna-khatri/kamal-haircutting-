import { useEffect, useRef, useState } from 'react';
import {
  Chart,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
  type ChartConfiguration,
} from 'chart.js';
import { formatNpr } from '../lib/i18n';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler
);

export interface TrendDayPoint {
  label: string;
  fullDate: string;
  date: string;
  bookings: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  pending: number;
  revenue: number;
}

export interface RevenueSeriesPoint {
  label: string;
  date: string;
  current: number;
  previous: number;
}

export interface StatusBreakdownItem {
  key: string;
  label: string;
  count: number;
}

export interface PaymentMethodBreakdownItem {
  method: string;
  label: string;
  count: number;
  paidCount: number;
  revenue: number;
}

export interface PopularServiceItem {
  name: string;
  count: number;
  revenue: number;
}

function useCanvasChart<T extends ChartConfiguration['type']>(
  config: ChartConfiguration<T> | null,
  deps: unknown[]
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<T> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !config) {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
      return;
    }
    if (chartRef.current) {
      chartRef.current.destroy();
    }
    chartRef.current = new Chart(canvas, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return canvasRef;
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-[#D9D3C7] text-center px-4">
      <p className="text-xs text-[#625E57]">{message}</p>
    </div>
  );
}

function getThemeColors(isDark: boolean) {
  return {
    text: isDark ? '#F5F2EB' : '#111111',
    muted: isDark ? '#ABA498' : '#625E57',
    grid: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(17,17,17,0.07)',
    gold: '#C9A45C',
    goldDark: '#9E7C44',
    ink: isDark ? '#E5DFD2' : '#111111',
    emerald: '#15803D',
    sky: '#0284C7',
    amber: '#B45309',
    rose: '#B91C1C',
    tooltipBg: isDark ? '#1A1A18' : '#111111',
    tooltipText: '#FAF9F6',
  };
}

export function BookingTrendsChart({
  data,
  isDark,
}: {
  data: TrendDayPoint[];
  isDark: boolean;
}) {
  const hasAny = data.some((d) => d.confirmed + d.completed + d.pending + d.cancelled > 0);
  const c = getThemeColors(isDark);

  const canvasRef = useCanvasChart<'bar'>(
    hasAny
      ? {
          type: 'bar',
          data: {
            labels: data.map((d) => d.label),
            datasets: [
              {
                label: 'Confirmed / Active',
                data: data.map((d) => d.confirmed),
                backgroundColor: c.gold,
                borderRadius: 3,
                maxBarThickness: 28,
              },
              {
                label: 'Completed',
                data: data.map((d) => d.completed),
                backgroundColor: c.emerald,
                borderRadius: 3,
                maxBarThickness: 28,
              },
              {
                label: 'Pending',
                data: data.map((d) => d.pending),
                backgroundColor: c.amber,
                borderRadius: 3,
                maxBarThickness: 28,
              },
              {
                label: 'Cancelled',
                data: data.map((d) => d.cancelled),
                backgroundColor: c.rose,
                borderRadius: 3,
                maxBarThickness: 28,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  color: c.muted,
                  boxWidth: 10,
                  boxHeight: 10,
                  usePointStyle: true,
                  font: { size: 11 },
                },
              },
              tooltip: {
                backgroundColor: c.tooltipBg,
                titleColor: c.tooltipText,
                bodyColor: c.tooltipText,
                padding: 10,
                callbacks: {
                  title: (items) => {
                    const idx = items[0]?.dataIndex ?? 0;
                    return data[idx]?.fullDate || items[0]?.label || '';
                  },
                },
              },
            },
            scales: {
              x: {
                stacked: true,
                grid: { display: false },
                ticks: { color: c.muted, font: { size: 11 } },
              },
              y: {
                stacked: true,
                beginAtZero: true,
                ticks: { color: c.muted, stepSize: 1, precision: 0, font: { size: 11 } },
                grid: { color: c.grid },
              },
            },
          },
        }
      : null,
    [data, isDark]
  );

  return (
    <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1A1917]">Booking Trends</h3>
          <p className="text-[11px] text-[#625E57]">
            {data.length > 7 ? `Last ${data.length} days` : 'Last 7 days'} (Asia/Kathmandu) · Breakdown by status
          </p>
        </div>
        <span className="font-mono text-xs text-[#9E7C44] tabular-nums">
          {data.reduce((s, d) => s + d.bookings, 0)} active
        </span>
      </div>
      {!hasAny ? (
        <EmptyChart message="No appointments recorded in this period yet. Real booking trends will appear here automatically." />
      ) : (
        <div className="relative h-60">
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
}

export function RevenueAnalyticsChart({
  series,
  isDark,
}: {
  series: {
    daily: RevenueSeriesPoint[];
    weekly: RevenueSeriesPoint[];
    monthly: RevenueSeriesPoint[];
  };
  isDark: boolean;
}) {
  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const points = series[mode];
  const hasAny = points.some((p) => p.current > 0 || p.previous > 0);
  const currentTotal = points.reduce((s, p) => s + p.current, 0);
  const prevTotal = points.reduce((s, p) => s + p.previous, 0);
  const c = getThemeColors(isDark);

  const canvasRef = useCanvasChart<'bar' | 'line'>(
    hasAny
      ? {
          type: 'bar',
          data: {
            labels: points.map((p) => p.label),
            datasets: [
              {
                type: 'bar',
                label: 'Current Period (NPR)',
                data: points.map((p) => p.current),
                backgroundColor: isDark ? '#C9A45C' : '#9E7C44',
                borderRadius: 4,
                maxBarThickness: 32,
              },
              {
                type: 'line',
                label: 'Previous Period (NPR)',
                data: points.map((p) => p.previous),
                borderColor: c.muted,
                backgroundColor: 'transparent',
                borderDash: [4, 4],
                borderWidth: 2,
                pointRadius: 3,
                tension: 0.25,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  color: c.muted,
                  boxWidth: 10,
                  boxHeight: 10,
                  usePointStyle: true,
                  font: { size: 11 },
                },
              },
              tooltip: {
                backgroundColor: c.tooltipBg,
                titleColor: c.tooltipText,
                bodyColor: c.tooltipText,
                padding: 10,
                callbacks: {
                  label: (ctx) => `${ctx.dataset.label}: ${formatNpr(Number(ctx.parsed.y) || 0)}`,
                },
              },
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { color: c.muted, font: { size: 11 } },
              },
              y: {
                beginAtZero: true,
                ticks: {
                  color: c.muted,
                  font: { size: 11 },
                  callback: (v) => `NPR ${v}`,
                },
                grid: { color: c.grid },
              },
            },
          },
        }
      : null,
    [points, isDark, mode]
  );

  return (
    <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1A1917]">Revenue Analytics</h3>
          <p className="text-[11px] text-[#625E57]">
            Verified paid revenue net of refunds · {formatNpr(currentTotal)}
            {prevTotal > 0 ? ` (prev: ${formatNpr(prevTotal)})` : ''}
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[#D9D3C7] bg-[#EFECE4] p-0.5">
          {(['daily', 'weekly', 'monthly'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                mode === m
                  ? 'bg-[#0E0E0D] text-[#FAF9F6]'
                  : 'text-[#625E57] hover:text-[#1A1917]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      {!hasAny ? (
        <EmptyChart message="No verified paid revenue recorded in this window yet. Pending, failed, cancelled, and refunded payments are excluded." />
      ) : (
        <div className="relative h-60">
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
}

export function StatusDonutChart({
  data,
  isDark,
}: {
  data: StatusBreakdownItem[];
  isDark: boolean;
}) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const c = getThemeColors(isDark);
  const palette: Record<string, string> = {
    pending: '#D97706',
    confirmed: '#C9A45C',
    in_queue: '#0284C7',
    completed: '#15803D',
    cancelled: '#B91C1C',
    no_show: '#71717A',
  };

  const canvasRef = useCanvasChart<'doughnut'>(
    total > 0
      ? {
          type: 'doughnut',
          data: {
            labels: data.map((d) => d.label),
            datasets: [
              {
                data: data.map((d) => d.count),
                backgroundColor: data.map((d) => palette[d.key] || '#9E7C44'),
                borderWidth: 2,
                borderColor: isDark ? '#1A1A18' : '#FFFFFF',
                hoverOffset: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  color: c.muted,
                  boxWidth: 10,
                  boxHeight: 10,
                  usePointStyle: true,
                  font: { size: 11 },
                },
              },
              tooltip: {
                backgroundColor: c.tooltipBg,
                titleColor: c.tooltipText,
                bodyColor: c.tooltipText,
                callbacks: {
                  label: (ctx) => {
                    const val = Number(ctx.parsed) || 0;
                    const pct = total > 0 ? Math.round((val / total) * 100) : 0;
                    return `${ctx.label}: ${val} (${pct}%)`;
                  },
                },
              },
            },
          },
        }
      : null,
    [data, isDark]
  );

  return (
    <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#1A1917]">Appointment Status</h3>
        <p className="text-[11px] text-[#625E57]">Distribution for selected date range</p>
      </div>
      {total === 0 ? (
        <EmptyChart message="No appointments in the selected range." />
      ) : (
        <div className="relative h-56">
          <canvas ref={canvasRef} />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
            <span className="font-mono text-2xl font-semibold text-[#1A1917] tabular-nums">{total}</span>
            <span className="text-[10px] uppercase tracking-wider text-[#625E57]">Total</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function PaymentMethodsChart({
  data,
  isDark,
}: {
  data: PaymentMethodBreakdownItem[];
  isDark: boolean;
}) {
  const hasAny = data.some((d) => d.count > 0 || d.revenue > 0);
  const c = getThemeColors(isDark);

  const canvasRef = useCanvasChart<'bar'>(
    hasAny
      ? {
          type: 'bar',
          data: {
            labels: data.map((d) => d.label),
            datasets: [
              {
                label: 'Verified Net Revenue (NPR)',
                data: data.map((d) => d.revenue),
                backgroundColor: ['#16A34A', '#6D28D9', isDark ? '#C9A45C' : '#9E7C44'],
                borderRadius: 4,
                maxBarThickness: 38,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: c.tooltipBg,
                titleColor: c.tooltipText,
                bodyColor: c.tooltipText,
                callbacks: {
                  afterLabel: (ctx) => {
                    const item = data[ctx.dataIndex];
                    return item ? `${item.paidCount} paid / ${item.count} total record(s)` : '';
                  },
                  label: (ctx) => `Net Revenue: ${formatNpr(Number(ctx.parsed.y) || 0)}`,
                },
              },
            },
            scales: {
              x: { grid: { display: false }, ticks: { color: c.muted, font: { size: 11 } } },
              y: {
                beginAtZero: true,
                grid: { color: c.grid },
                ticks: { color: c.muted, font: { size: 11 }, callback: (v) => `NPR ${v}` },
              },
            },
          },
        }
      : null,
    [data, isDark]
  );

  return (
    <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#1A1917]">Payment Methods</h3>
        <p className="text-[11px] text-[#625E57]">eSewa, Khalti & Cash (net verified NPR)</p>
      </div>
      {!hasAny ? (
        <EmptyChart message="No payment records yet." />
      ) : (
        <>
          <div className="relative h-44">
            <canvas ref={canvasRef} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 pt-3 border-t border-[#E3DED3] text-[11px]">
            {data.map((d) => (
              <div key={d.method} className="text-center">
                <div className="font-medium text-[#1A1917]">{d.label}</div>
                <div className="font-mono text-[#625E57] tabular-nums">{d.paidCount}/{d.count} paid</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function PopularServicesChart({
  data,
  isDark,
}: {
  data: PopularServiceItem[];
  isDark: boolean;
}) {
  const c = getThemeColors(isDark);

  const canvasRef = useCanvasChart<'bar'>(
    data.length > 0
      ? {
          type: 'bar',
          data: {
            labels: data.map((s) => (s.name.length > 20 ? `${s.name.slice(0, 18)}…` : s.name)),
            datasets: [
              {
                label: 'Bookings',
                data: data.map((s) => s.count),
                backgroundColor: isDark ? '#C9A45C' : '#111111',
                borderRadius: 4,
                maxBarThickness: 22,
              },
            ],
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: c.tooltipBg,
                titleColor: c.tooltipText,
                bodyColor: c.tooltipText,
                callbacks: {
                  title: (items) => data[items[0]?.dataIndex ?? 0]?.name || '',
                  label: (ctx) => {
                    const item = data[ctx.dataIndex];
                    return `${item?.count || 0} booking(s) · Paid value: ${formatNpr(item?.revenue || 0)}`;
                  },
                },
              },
            },
            scales: {
              x: {
                beginAtZero: true,
                ticks: { color: c.muted, stepSize: 1, precision: 0, font: { size: 11 } },
                grid: { color: c.grid },
              },
              y: {
                grid: { display: false },
                ticks: { color: c.muted, font: { size: 11 } },
              },
            },
          },
        }
      : null,
    [data, isDark]
  );

  return (
    <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#1A1917]">Popular Services</h3>
        <p className="text-[11px] text-[#625E57]">Most booked non-cancelled services</p>
      </div>
      {data.length === 0 ? (
        <EmptyChart message="No service bookings yet." />
      ) : (
        <div className="relative h-56">
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
}
