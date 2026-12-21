import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Image as ImageIcon,
  ListOrdered,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Tag,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { Appointment, AppointmentStatus, QueueSnapshot } from '../../shared/types';
import { formatNpr } from '../lib/i18n';
import { formatTime12h } from '../lib/kathmandu';
import {
  BookingTrendsChart,
  PaymentMethodsChart,
  PopularServicesChart,
  RevenueAnalyticsChart,
  StatusDonutChart,
  type PaymentMethodBreakdownItem,
  type PopularServiceItem,
  type RevenueSeriesPoint,
  type StatusBreakdownItem,
  type TrendDayPoint,
} from './AdminCharts';

export type AdminSection =
  | 'overview'
  | 'appointments'
  | 'calendar'
  | 'queue'
  | 'customers'
  | 'barbers'
  | 'services'
  | 'hairstyles'
  | 'offers'
  | 'hours'
  | 'payments'
  | 'reviews'
  | 'gallery'
  | 'messages'
  | 'settings'
  | 'audit'
  | 'security';

export interface DataAuditIssue {
  id: string;
  severity: 'warning' | 'info';
  title: string;
  detail: string;
  reference: string;
}

export interface AdminOverviewPayload {
  range: '7d' | '30d' | 'month' | 'all';
  kathmanduDate: string;
  kathmanduTime: string;
  stats: {
    todayRevenue: number;
    prevTodayRevenue: number;
    monthlyRevenue: number;
    prevMonthlyRevenue: number;
    grossPaidRevenue: number;
    paidNetRevenue: number;
    totalRefunded: number;
    unpaidAmountNpr: number;
    totalBookings: number;
    rangeBookings: number;
    prevRangeBookings: number;
    todayAppointments: number;
    todayQueueCount: number;
    pendingAppointments: number;
    confirmedAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    totalCustomers: number;
    totalBarbers: number;
    totalBarbersAll: number;
    paidPayments: number;
    unpaidPayments: number;
    failedPayments: number;
    refundedPayments: number;
    duplicatePaidCount: number;
  };
  dataAudit: DataAuditIssue[];
  charts: {
    trendDays: TrendDayPoint[];
    revenueSeries: {
      daily: RevenueSeriesPoint[];
      weekly: RevenueSeriesPoint[];
      monthly: RevenueSeriesPoint[];
    };
    statusBreakdown: StatusBreakdownItem[];
    paymentMethodBreakdown: PaymentMethodBreakdownItem[];
    popularHairstyles: { name: string; count: number }[];
    popularServices: PopularServiceItem[];
    barberPerformance: { name: string; count: number; revenue: number }[];
  };
  todaySchedule: Appointment[];
  appointments: Appointment[];
  queue: QueueSnapshot;
}

interface AdminOverviewViewProps {
  data: AdminOverviewPayload;
  isDark: boolean;
  onNavigate: (section: AdminSection, opts?: { statusFilter?: string }) => void;
  onUpdateApptStatus: (id: string, status: AppointmentStatus) => Promise<void>;
}

const ALL_STATUSES: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'arrived',
  'waiting',
  'called',
  'in_service',
  'completed',
  'cancelled',
  'no_show',
];

function formatDelta(current: number, previous: number): string | null {
  if (!previous || previous <= 0) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs prev`;
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
    case 'paid':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'confirmed':
    case 'in_service':
    case 'called':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'arrived':
    case 'waiting':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'cancelled':
    case 'failed':
    case 'refunded':
    case 'no_show':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-[#EFECE4] text-[#625E57] border-[#D9D3C7]';
  }
}

export function AdminOverviewView({
  data,
  isDark,
  onNavigate,
  onUpdateApptStatus,
}: AdminOverviewViewProps) {
  const [recentSearch, setRecentSearch] = useState('');
  const [recentStatus, setRecentStatus] = useState('all');
  const [recentPage, setRecentPage] = useState(1);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const pageSize = 8;

  const { stats, dataAudit, charts, todaySchedule, queue } = data;

  const cards = [
    {
      label: "Today's Revenue",
      value: formatNpr(stats.todayRevenue),
      sub: formatDelta(stats.todayRevenue, stats.prevTodayRevenue) || 'Net verified today (NPT)',
      icon: Banknote,
      accent: 'text-emerald-700',
      iconBg: 'bg-emerald-50 border-emerald-200',
      target: 'payments' as AdminSection,
    },
    {
      label: 'Monthly Revenue',
      value: formatNpr(stats.monthlyRevenue),
      sub:
        formatDelta(stats.monthlyRevenue, stats.prevMonthlyRevenue) ||
        (stats.totalRefunded > 0 ? `Refunded: ${formatNpr(stats.totalRefunded)}` : 'Current month net paid'),
      icon: TrendingUp,
      accent: 'text-[#9E7C44]',
      iconBg: 'bg-amber-50 border-amber-200',
      target: 'payments' as AdminSection,
    },
    {
      label: "Today's Appointments",
      value: stats.todayAppointments,
      sub: `${stats.todayQueueCount} active in queue`,
      icon: CalendarClock,
      accent: 'text-sky-700',
      iconBg: 'bg-sky-50 border-sky-200',
      target: 'calendar' as AdminSection,
    },
    {
      label: 'Total Bookings',
      value: stats.totalBookings,
      sub:
        data.range !== 'all'
          ? formatDelta(stats.rangeBookings, stats.prevRangeBookings) || `${stats.rangeBookings} in selected range`
          : 'All-time records',
      icon: Calendar,
      accent: 'text-[#1A1917]',
      iconBg: 'bg-[#EFECE4] border-[#D9D3C7]',
      target: 'appointments' as AdminSection,
    },
    {
      label: 'Pending Bookings',
      value: stats.pendingAppointments,
      sub: 'Awaiting confirmation',
      icon: Clock,
      accent: 'text-amber-700',
      iconBg: 'bg-amber-50 border-amber-200',
      target: 'appointments' as AdminSection,
      statusFilter: 'pending',
    },
    {
      label: 'Confirmed Bookings',
      value: stats.confirmedAppointments,
      sub: 'Ready for visit',
      icon: CalendarCheck,
      accent: 'text-sky-700',
      iconBg: 'bg-sky-50 border-sky-200',
      target: 'appointments' as AdminSection,
      statusFilter: 'confirmed',
    },
    {
      label: 'Completed Bookings',
      value: stats.completedAppointments,
      sub: 'Finished services',
      icon: CheckCircle2,
      accent: 'text-emerald-700',
      iconBg: 'bg-emerald-50 border-emerald-200',
      target: 'appointments' as AdminSection,
      statusFilter: 'completed',
    },
    {
      label: 'Cancelled Bookings',
      value: stats.cancelledAppointments,
      sub: 'Excluded from revenue',
      icon: CalendarX,
      accent: 'text-red-700',
      iconBg: 'bg-red-50 border-red-200',
      target: 'appointments' as AdminSection,
      statusFilter: 'cancelled',
    },
    {
      label: 'Total Customers',
      value: stats.totalCustomers,
      sub: 'Registered accounts',
      icon: Users,
      accent: 'text-[#1A1917]',
      iconBg: 'bg-[#EFECE4] border-[#D9D3C7]',
      target: 'customers' as AdminSection,
    },
    {
      label: 'Active Barbers',
      value: stats.totalBarbers,
      sub: `${stats.totalBarbersAll} total profile(s)`,
      icon: Scissors,
      accent: 'text-[#9E7C44]',
      iconBg: 'bg-amber-50 border-amber-200',
      target: 'barbers' as AdminSection,
    },
    {
      label: 'Paid Payments',
      value: stats.paidPayments,
      sub: `Net: ${formatNpr(stats.paidNetRevenue)}`,
      icon: CreditCard,
      accent: 'text-emerald-700',
      iconBg: 'bg-emerald-50 border-emerald-200',
      target: 'payments' as AdminSection,
    },
    {
      label: 'Unpaid / Pending',
      value: stats.unpaidPayments,
      sub: `${formatNpr(stats.unpaidAmountNpr)} open (active)`,
      icon: Wallet,
      accent: 'text-amber-700',
      iconBg: 'bg-amber-50 border-amber-200',
      target: 'payments' as AdminSection,
    },
  ];

  const filteredRecent = useMemo(() => {
    const q = recentSearch.trim().toLowerCase();
    return data.appointments.filter((a) => {
      if (recentStatus !== 'all' && a.status !== recentStatus) return false;
      if (!q) return true;
      const serviceText = a.services.map((s) => s.name).join(' ');
      return `${a.reference} ${a.customerName} ${a.barberName} ${a.hairstyleName} ${serviceText}`
        .toLowerCase()
        .includes(q);
    });
  }, [data.appointments, recentSearch, recentStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredRecent.length / pageSize));
  const safePage = Math.min(recentPage, totalPages);
  const pageRows = filteredRecent.slice((safePage - 1) * pageSize, safePage * pageSize);

  const quickActions: { label: string; icon: typeof Plus; section: AdminSection }[] = [
    { label: 'Add Appointment', icon: Plus, section: 'appointments' },
    { label: 'Manage Queue', icon: ListOrdered, section: 'queue' },
    { label: 'Customers', icon: UserPlus, section: 'customers' },
    { label: 'Add Barber', icon: Scissors, section: 'barbers' },
    { label: 'Add Service', icon: Sparkles, section: 'services' },
    { label: 'View Payments', icon: CreditCard, section: 'payments' },
    { label: 'Manage Gallery', icon: ImageIcon, section: 'gallery' },
    { label: 'Manage Offers', icon: Tag, section: 'offers' },
  ];

  return (
    <div className="space-y-6">
      {/* Transparent Payment & Data Reconciliation Alert */}
      {dataAudit.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Payment & Revenue Reconciliation Notes ({dataAudit.length})</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-semibold text-amber-900 underline underline-offset-2"
            >
              Review in Payments →
            </button>
          </div>
          <ul className="space-y-1 text-xs text-amber-800">
            {dataAudit.slice(0, 3).map((issue) => (
              <li key={issue.id}>
                <span className="font-semibold">{issue.title}:</span> {issue.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 12 Clickable Statistics Cards */}
      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target, card.statusFilter ? { statusFilter: card.statusFilter } : undefined)}
              className="group rounded-xl border border-[#E3DED3] bg-white p-4 sm:p-5 text-left shadow-xs hover:border-[#9E7C44] transition-all flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#625E57] truncate">{card.label}</div>
                <div className="font-mono text-xl sm:text-2xl font-semibold text-[#1A1917] tabular-nums mt-1">
                  {card.value}
                </div>
                <div className="text-[11px] text-[#625E57] mt-1 truncate">{card.sub}</div>
              </div>
              <div
                className={`h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center ${card.iconBg} ${card.accent}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="rounded-xl border border-[#E3DED3] bg-white p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#625E57]">Quick Actions</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                onClick={() => onNavigate(qa.section)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-[#E3DED3] bg-[#FAF9F6] px-2 py-3 text-[11px] font-medium text-[#1A1917] hover:border-[#9E7C44] hover:text-[#9E7C44] transition-colors text-center"
              >
                <Icon className="h-4 w-4 text-[#9E7C44]" />
                <span className="leading-tight">{qa.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Charts: Booking Trends + Revenue Analytics */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <BookingTrendsChart data={charts.trendDays} isDark={isDark} />
        <RevenueAnalyticsChart series={charts.revenueSeries} isDark={isDark} />
      </div>

      {/* Secondary Charts: Appointment Status + Payment Methods + Popular Services */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        <StatusDonutChart data={charts.statusBreakdown} isDark={isDark} />
        <PaymentMethodsChart data={charts.paymentMethodBreakdown} isDark={isDark} />
        <PopularServicesChart data={charts.popularServices} isDark={isDark} />
      </div>

      {/* Today's Schedule + Live Queue Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Today's Schedule (2 cols) */}
        <div className="xl:col-span-2 rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E3DED3]">
            <div>
              <h3 className="text-sm font-semibold text-[#1A1917]">Today’s Schedule</h3>
              <p className="text-[11px] text-[#625E57]">
                {data.kathmanduDate} (Asia/Kathmandu) · {todaySchedule.length} appointment(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#9E7C44] hover:underline"
            >
              Full Schedule <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {todaySchedule.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#625E57]">
              No appointments scheduled for today ({data.kathmanduDate}).
            </div>
          ) : (
            <div className="divide-y divide-[#E3DED3]">
              {todaySchedule.map((a) => (
                <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono font-semibold text-[#9E7C44] tabular-nums whitespace-nowrap">
                      {formatTime12h(a.startTime)}
                    </span>
                    <div className="min-w-0">
                      <div className="font-medium text-[#1A1917] truncate">{a.customerName}</div>
                      <div className="text-[11px] text-[#625E57] truncate">
                        {a.services.map((s) => s.name).join(', ') || a.hairstyleName} · {a.barberName}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${statusBadgeClass(a.paymentStatus)}`}>
                      {a.paymentStatus}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${statusBadgeClass(a.status)}`}>
                      {a.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Queue Overview */}
        <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E3DED3]">
            <div>
              <h3 className="text-sm font-semibold text-[#1A1917]">Live Queue Overview</h3>
              <p className="text-[11px] text-[#625E57]">Auto-synced via server events</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('queue')}
              className="text-xs font-medium text-[#9E7C44] hover:underline"
            >
              Manage →
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-[#E3DED3] bg-[#FAF9F6] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#625E57]">Currently Serving</div>
              {queue.current ? (
                <div className="mt-1">
                  <div className="font-semibold text-[#1A1917] text-sm">
                    #{queue.current.queueNumber} — {queue.current.customerName}
                  </div>
                  <div className="text-[11px] text-[#625E57]">
                    {queue.current.barberName} · {queue.current.status.replace('_', ' ')}
                  </div>
                </div>
              ) : (
                <div className="mt-1 text-[#625E57]">Chair is currently free.</div>
              )}
            </div>

            <div className="rounded-lg border border-[#E3DED3] bg-[#FAF9F6] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#625E57]">Next Customer</div>
              {queue.next ? (
                <div className="mt-1">
                  <div className="font-semibold text-[#1A1917]">
                    #{queue.next.queueNumber} — {queue.next.customerName}
                  </div>
                  <div className="text-[11px] text-[#625E57]">
                    {queue.next.barberName} · Est. wait {queue.next.estimatedWaitMinutes} min
                  </div>
                </div>
              ) : (
                <div className="mt-1 text-[#625E57]">No one waiting next.</div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-lg border border-[#E3DED3] p-2.5 text-center">
                <div className="font-mono text-lg font-semibold text-[#1A1917] tabular-nums">
                  {queue.waiting.length}
                </div>
                <div className="text-[10px] text-[#625E57]">Waiting</div>
              </div>
              <div className="rounded-lg border border-[#E3DED3] p-2.5 text-center">
                <div className="font-mono text-lg font-semibold text-[#9E7C44] tabular-nums">
                  {queue.allToday.length}
                </div>
                <div className="text-[10px] text-[#625E57]">Today’s Total</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Appointments Table */}
      <div className="rounded-xl border border-[#E3DED3] bg-white shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E3DED3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1A1917]">Recent Appointments</h3>
            <p className="text-[11px] text-[#625E57]">
              Showing {filteredRecent.length} matching booking(s)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="h-3.5 w-3.5 text-[#625E57] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={recentSearch}
                onChange={(e) => {
                  setRecentSearch(e.target.value);
                  setRecentPage(1);
                }}
                placeholder="Search ref, customer, barber..."
                className="w-full sm:w-56 rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] pl-8 pr-3 py-1.5 text-xs focus:border-[#9E7C44] focus:outline-none"
              />
            </div>
            <select
              value={recentStatus}
              onChange={(e) => {
                setRecentStatus(e.target.value);
                setRecentPage(1);
              }}
              className="rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] px-2.5 py-1.5 text-xs focus:border-[#9E7C44] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="border-b border-[#E3DED3] bg-[#EFECE4] text-[#625E57]">
              <tr>
                <th className="py-3 px-3">Booking Ref</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Service</th>
                <th className="py-3 px-3">Barber</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Time</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-3">Payment</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DED3]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-xs text-[#625E57]">
                    No appointments match your current filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="py-3 px-3 font-mono whitespace-nowrap">
                      {a.reference}
                      {a.queueNumber ? <div className="text-[10px] text-[#9E7C44]">Q#{a.queueNumber}</div> : null}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1A1917]">{a.customerName}</td>
                    <td className="py-3 px-3 max-w-[160px] truncate text-[#625E57]">
                      {a.services.map((s) => s.name).join(', ') || a.hairstyleName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{a.barberName}</td>
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">{a.date}</td>
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">{formatTime12h(a.startTime)}</td>
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">{formatNpr(a.totalPriceNpr)}</td>
                    <td className="py-3 px-3">
                      <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${statusBadgeClass(a.paymentStatus)}`}>
                        {a.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={a.status}
                        aria-label={`Update status for ${a.reference}`}
                        onChange={(e) => onUpdateApptStatus(a.id, e.target.value as AppointmentStatus)}
                        className="rounded-md border border-[#D9D3C7] bg-white px-2 py-1 text-[11px] capitalize"
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedAppt(a)}
                        className="inline-flex items-center gap-1 border border-[#D9D3C7] px-2.5 py-1 text-[11px] font-medium text-[#1A1917] hover:border-[#9E7C44]"
                      >
                        <Eye className="h-3 w-3" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E3DED3] flex items-center justify-between text-xs text-[#625E57]">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setRecentPage((p) => Math.max(1, p - 1))}
                className="border border-[#D9D3C7] px-3 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setRecentPage((p) => Math.min(totalPages, p + 1))}
                className="border border-[#D9D3C7] px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Barber Performance & Popular Hairstyles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-[#1A1917] mb-3">Barber Performance</h3>
          <div className="divide-y divide-[#E3DED3]">
            {charts.barberPerformance.map((b) => (
              <div key={b.name} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[#1A1917]">{b.name}</span>
                <span className="font-mono text-[#625E57] tabular-nums">
                  {b.count} cut(s) · <span className="text-[#9E7C44] font-semibold">{formatNpr(b.revenue)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E3DED3] bg-white p-5 sm:p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-[#1A1917] mb-3">Popular Hairstyles</h3>
          {charts.popularHairstyles.length === 0 ? (
            <p className="text-xs text-[#625E57]">Bookings will populate popular hairstyles automatically.</p>
          ) : (
            <div className="divide-y divide-[#E3DED3]">
              {charts.popularHairstyles.map((h) => (
                <div key={h.name} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1A1917]">{h.name}</span>
                  <span className="font-mono text-[#9E7C44] tabular-nums">{h.count} booking(s)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Appointment Details Modal */}
      {selectedAppt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedAppt(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#E3DED3] bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E3DED3] pb-3">
              <div>
                <div className="font-mono text-xs text-[#9E7C44]">{selectedAppt.reference}</div>
                <h3 className="font-display text-2xl font-semibold text-[#1A1917]">
                  {selectedAppt.customerName}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedAppt(null)}
                className="p-1 text-[#625E57] hover:text-[#1A1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#625E57]">Date & Time</div>
                <div className="font-mono text-[#1A1917] mt-0.5">
                  {selectedAppt.date} · {formatTime12h(selectedAppt.startTime)}
                </div>
              </div>
              <div>
                <div className="text-[#625E57]">Barber</div>
                <div className="font-medium text-[#1A1917] mt-0.5">{selectedAppt.barberName}</div>
              </div>
              <div>
                <div className="text-[#625E57]">Phone / Email</div>
                <div className="text-[#1A1917] mt-0.5 break-all">
                  {selectedAppt.customerPhone || '—'}
                  {selectedAppt.customerEmail ? ` · ${selectedAppt.customerEmail}` : ''}
                </div>
              </div>
              <div>
                <div className="text-[#625E57]">Total Amount</div>
                <div className="font-mono font-semibold text-[#9E7C44] mt-0.5">
                  {formatNpr(selectedAppt.totalPriceNpr)} ({selectedAppt.paymentMethod.toUpperCase()})
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-[#625E57]">Services & Style</div>
                <div className="text-[#1A1917] mt-0.5">
                  {selectedAppt.services.map((s) => `${s.name} (${formatNpr(s.priceNpr)})`).join(', ') || selectedAppt.hairstyleName}
                </div>
              </div>
              {selectedAppt.specialInstructions && (
                <div className="col-span-2">
                  <div className="text-[#625E57]">Notes</div>
                  <div className="text-[#1A1917] mt-0.5">{selectedAppt.specialInstructions}</div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#E3DED3]">
              <span className={`px-2.5 py-1 rounded-md border text-[11px] font-medium capitalize ${statusBadgeClass(selectedAppt.status)}`}>
                Status: {selectedAppt.status.replace('_', ' ')}
              </span>
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                className="bg-[#0E0E0D] text-[#FAF9F6] px-4 py-2 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
