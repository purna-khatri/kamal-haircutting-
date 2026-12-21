import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LogOut, Printer } from 'lucide-react';
import type {
  Appointment,
  Barber,
  BusinessSettings,
  Language,
  NotificationItem,
  PaymentRecord,
  PublicUser,
  QueueSnapshot,
} from '../../shared/types';
import { apiFetch, setAuthToken } from '../lib/api';
import { TRANSLATIONS, formatNpr } from '../lib/i18n';
import { formatDisplayDate, formatTime12h, getCountdownParts } from '../lib/kathmandu';
import { navigateTo } from '../lib/router';

interface CustomerDashboardProps {
  user: PublicUser;
  barbers: Barber[];
  settings: BusinessSettings;
  lang: Language;
  syncKey: number;
  onUserUpdate: (u: PublicUser | null) => void;
}

type Tab = 'overview' | 'upcoming' | 'history' | 'queue' | 'payments' | 'notifications' | 'reviews' | 'profile';

function MiniCountdown({ date, time }: { date: string; time: string }) {
  const [p, setP] = useState(() => getCountdownParts(date, time));
  useEffect(() => {
    const id = window.setInterval(() => setP(getCountdownParts(date, time)), 1000);
    return () => window.clearInterval(id);
  }, [date, time]);
  if (p.passed) return <span className="text-xs text-[#9E7C44]">Time arrived</span>;
  return (
    <span className="font-mono text-sm font-semibold text-[#C9A96E] tabular-nums">
      {p.days}d : {String(p.hours).padStart(2, '0')}h : {String(p.minutes).padStart(2, '0')}m : {String(p.seconds).padStart(2, '0')}s
    </span>
  );
}

export function CustomerDashboard({
  user,
  barbers,
  settings,
  lang,
  syncKey,
  onUserUpdate,
}: CustomerDashboardProps) {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<Tab>('overview');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [queue, setQueue] = useState<QueueSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);

  // Profile & password forms
  const [profileName, setProfileName] = useState(user.name);
  const [profilePhone, setProfilePhone] = useState(user.phone);
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');

  // Review form
  const [revBarber, setRevBarber] = useState(barbers[0]?.name || 'Kamal Khatri');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{
        appointments: Appointment[];
        payments: PaymentRecord[];
        notifications: NotificationItem[];
        queue: QueueSnapshot;
      }>('/api/customer/overview');
      setAppointments(res.appointments);
      setPayments(res.payments);
      setNotifications(res.notifications);
      setQueue(res.queue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load account.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, syncKey]);

  const upcoming = appointments.filter((a) => !['completed', 'cancelled', 'no_show'].includes(a.status));
  const history = appointments.filter((a) => ['completed', 'cancelled', 'no_show'].includes(a.status));
  const nextAppt = upcoming[0] || null;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleCancel = async (id: string) => {
    setError('');
    setMessage('');
    try {
      await apiFetch(`/api/appointments/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled from customer dashboard' }),
      });
      setMessage('Appointment cancelled and slot released.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel booking.');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    onUserUpdate(null);
    navigateTo('/');
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiFetch<{ user: PublicUser }>('/api/customer/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      onUserUpdate(res.user);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
      });
      setCurPass('');
      setNewPass('');
      setMessage('Password updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password update failed.');
    }
  };

  const handleReview = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ barberName: revBarber, rating: revRating, comment: revComment }),
      });
      setRevComment('');
      setMessage('Review submitted for admin approval. Thank you!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed.');
    }
  };

  const handleMarkRead = async () => {
    await apiFetch('/api/notifications/read', { method: 'POST', body: JSON.stringify({}) });
    load();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E3DED3]">
        <div>
          <div className="text-xs font-semibold text-[#9E7C44] mb-1">{t.customerDashboard}</div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1A1917]">
            {t.welcomeLabel}, {user.name}
          </h1>
          <div className="text-xs text-[#625E57] mt-1">{user.email}</div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('/book')}
            className="bg-[#0E0E0D] text-[#FAF9F6] px-5 py-2.5 text-xs font-semibold hover:bg-[#9E7C44] transition-colors"
          >
            {t.newBooking}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 border border-[#D9D3C7] px-4 py-2.5 text-xs font-medium text-[#1A1917] hover:border-[#0E0E0D]"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.logout}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E3DED3] py-3 mb-8 overflow-x-auto">
        {([
          ['overview', t.overviewTab],
          ['upcoming', `${t.upcomingTab} (${upcoming.length})`],
          ['history', `${t.historyTab} (${history.length})`],
          ['queue', t.queue],
          ['payments', t.paymentsTab],
          ['notifications', `${t.notificationsTab}${unreadCount ? ` (${unreadCount})` : ''}`],
          ['reviews', t.writeReviewTab],
          ['profile', t.profileTab],
        ] as [Tab, string][]).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === id ? 'bg-[#0E0E0D] text-[#FAF9F6]' : 'text-[#625E57] hover:bg-[#EFECE4] hover:text-[#1A1917]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {message && <div className="mb-6 border border-[#9E7C44] bg-[#EFECE4] px-4 py-3 text-sm text-[#1A1917]">{message}</div>}
      {error && <div className="mb-6 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      {loading ? (
        <div className="py-16 text-center text-sm text-[#625E57]">Loading your account...</div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-b border-[#E3DED3] pb-8">
                <div>
                  <div className="text-xs text-[#625E57]">{t.upcomingAppointments}</div>
                  <div className="font-mono text-3xl font-semibold text-[#1A1917] tabular-nums mt-1">{upcoming.length}</div>
                </div>
                <div>
                  <div className="text-xs text-[#625E57]">{t.completedVisits}</div>
                  <div className="font-mono text-3xl font-semibold text-[#1A1917] tabular-nums mt-1">
                    {appointments.filter((a) => a.status === 'completed').length}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#625E57]">{t.totalPaid}</div>
                  <div className="font-mono text-3xl font-semibold text-[#1A1917] tabular-nums mt-1">
                    {formatNpr(payments.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountNpr, 0))}
                  </div>
                </div>
              </div>

              {nextAppt ? (
                <div className="bg-[#0E0E0D] text-[#FAF9F6] p-8 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#C9A96E]">{t.nextAppointment} · {nextAppt.reference}</div>
                    <div className="font-display text-3xl font-semibold">{nextAppt.hairstyleName}</div>
                    <div className="text-sm text-[#C9C3B8]">
                      {formatDisplayDate(nextAppt.date)} at {formatTime12h(nextAppt.startTime)} · {nextAppt.barberName} · Queue #{nextAppt.queueNumber}
                    </div>
                    <div className="pt-2">
                      <MiniCountdown date={nextAppt.date} time={nextAppt.startTime} />
                    </div>
                  </div>
                  <a
                    href={settings.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-[#C9A96E] text-[#C9A96E] px-5 py-2.5 text-xs font-semibold hover:bg-[#C9A96E] hover:text-[#0E0E0D] self-start md:self-center whitespace-nowrap"
                  >
                    {t.directions}
                  </a>
                </div>
              ) : (
                <div className="border border-[#E3DED3] p-10 text-center rounded-xl">
                  <div className="font-display text-3xl text-[#1A1917]">{t.noUpcoming}</div>
                  <p className="mt-2 text-sm text-[#625E57]">{t.noUpcomingDesc}</p>
                  <button
                    type="button"
                    onClick={() => navigateTo('/book')}
                    className="mt-5 bg-[#0E0E0D] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:bg-[#9E7C44]"
                  >
                    {t.bookAppointment}
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'upcoming' && (
            <div className="divide-y divide-[#E3DED3] border-t border-b border-[#E3DED3]">
              {upcoming.length === 0 ? (
                <div className="py-10 text-sm text-[#625E57]">No upcoming bookings yet.</div>
              ) : (
                upcoming.map((a) => (
                  <div key={a.id} className="py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-[#9E7C44]">
                        {a.reference} · Queue #{a.queueNumber} · {t.statusLabels[a.status] || a.status}
                      </div>
                      <div className="font-display text-2xl font-semibold text-[#1A1917]">{a.hairstyleName}</div>
                      <div className="text-sm text-[#625E57]">
                        {a.services.map((s) => s.name).join(', ')} · {a.barberName}
                      </div>
                      <div className="text-xs font-mono text-[#625E57] tabular-nums">
                        {formatDisplayDate(a.date)} · {formatTime12h(a.startTime)} – {formatTime12h(a.endTime)} · {formatNpr(a.totalPriceNpr)} ({a.paymentStatus})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancel(a.id)}
                      className="border border-red-300 text-red-700 px-4 py-2 text-xs font-semibold hover:bg-red-50 self-start md:self-center"
                    >
                      {t.cancelBooking}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="overflow-x-auto border-t border-[#E3DED3]">
              {history.length === 0 ? (
                <div className="py-10 text-sm text-[#625E57]">No past bookings recorded yet.</div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E3DED3] text-xs text-[#625E57]">
                    <tr>
                      <th className="py-3 pr-4">Reference</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Hairstyle</th>
                      <th className="py-3 px-4">Barber</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 pl-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3DED3]">
                    {history.map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 pr-4 font-mono text-xs">{a.reference}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">{a.date}</td>
                        <td className="py-3 px-4">{a.hairstyleName}</td>
                        <td className="py-3 px-4 text-[#625E57]">{a.barberName}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatNpr(a.totalPriceNpr)}</td>
                        <td className="py-3 pl-4 text-right text-xs font-medium">{t.statusLabels[a.status] || a.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'queue' && queue && (
            <div className="space-y-6">
              <div className="bg-[#EFECE4] p-6 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#9E7C44]">{t.nowServing}</div>
                  <div className="font-mono text-3xl font-semibold text-[#1A1917] tabular-nums">
                    {queue.current ? `#${queue.current.queueNumber} — ${queue.current.customerName}` : t.chairAvailable}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('/queue')}
                  className="bg-[#0E0E0D] text-[#FAF9F6] px-5 py-2.5 text-xs font-semibold"
                >
                  {t.openFullQueue}
                </button>
              </div>
              <div className="text-sm text-[#625E57]">
                {t.waitingRightNow}: <span className="font-semibold text-[#1A1917] tabular-nums">{queue.waiting.length}</span>
              </div>
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              {receipt && (
                <div className="border border-[#0E0E0D] bg-white p-8 max-w-lg space-y-4 rounded-xl">
                  <div className="flex items-center justify-between border-b border-[#E3DED3] pb-4">
                    <div>
                      <div className="font-display text-2xl font-semibold">{settings.businessName}</div>
                      <div className="text-xs text-[#625E57]">{settings.location}</div>
                    </div>
                    <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-1.5 border border-[#D9D3C7] px-3 py-1.5 text-xs">
                      <Printer className="h-3.5 w-3.5" />
                      {t.printBtn}
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span>Receipt / Ref</span><span className="font-mono">{receipt.appointmentReference}</span></div>
                    <div className="flex justify-between"><span>Transaction ID</span><span className="font-mono">{receipt.transactionRef}</span></div>
                    <div className="flex justify-between"><span>Method</span><span className="uppercase">{receipt.method}</span></div>
                    <div className="flex justify-between"><span>Status</span><span>{t.statusLabels[receipt.status] || receipt.status}</span></div>
                    <div className="flex justify-between font-semibold text-sm pt-2 border-t border-[#E3DED3]">
                      <span>Amount</span><span className="font-mono tabular-nums">{formatNpr(receipt.amountNpr)}</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => setReceipt(null)} className="no-print text-xs text-[#625E57] underline">{t.closeReceipt}</button>
                </div>
              )}

              <div className="overflow-x-auto border-t border-[#E3DED3]">
                {payments.length === 0 ? (
                  <div className="py-10 text-sm text-[#625E57]">{t.noPayments}</div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E3DED3] text-xs text-[#625E57]">
                      <tr>
                        <th className="py-3 pr-4">Booking Ref</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 pl-4 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3DED3]">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 font-mono text-xs">{p.appointmentReference}</td>
                          <td className="py-3 px-4 uppercase text-xs">{p.method}</td>
                          <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatNpr(p.amountNpr)}</td>
                          <td className="py-3 px-4 text-xs">{t.statusLabels[p.status] || p.status}</td>
                          <td className="py-3 pl-4 text-right">
                            <button type="button" onClick={() => setReceipt(p)} className="text-xs font-semibold text-[#9E7C44] hover:underline">
                              {t.viewReceipt}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-4">
              {unreadCount > 0 && (
                <button type="button" onClick={handleMarkRead} className="text-xs font-semibold text-[#9E7C44] hover:underline">
                  {t.markAllRead}
                </button>
              )}
              <div className="divide-y divide-[#E3DED3] border-t border-b border-[#E3DED3]">
                {notifications.length === 0 ? (
                  <div className="py-8 text-sm text-[#625E57]">{t.noNotifications}</div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className={`py-4 ${n.read ? 'opacity-70' : ''}`}>
                      <div className="font-medium text-sm text-[#1A1917]">{n.title}</div>
                      <div className="text-xs text-[#625E57] mt-0.5">{n.message}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <form onSubmit={handleReview} className="max-w-lg space-y-4">
              <h2 className="font-display text-3xl font-semibold text-[#1A1917]">{t.shareExperience}</h2>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t.barbersLabel}</label>
                <select value={revBarber} onChange={(e) => setRevBarber(e.target.value)} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm">
                  {barbers.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">Rating</label>
                <select value={revRating} onChange={(e) => setRevRating(Number(e.target.value))} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm">
                  {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Stars</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{t.customerReviews}</label>
                <textarea required rows={4} value={revComment} onChange={(e) => setRevComment(e.target.value)} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm" />
              </div>
              <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:bg-[#9E7C44]">
                {t.submitReview}
              </button>
            </form>
          )}

          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">{t.profileDetails}</h2>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t.fullName}</label>
                  <input value={profileName} onChange={(e) => setProfileName(e.target.value)} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t.phoneNumber}</label>
                  <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm" />
                </div>
                <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-2.5 text-xs font-semibold">{t.saveProfile}</button>
              </form>

              <form onSubmit={handlePasswordChange} className="space-y-4">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">{t.changePassword}</h2>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t.currentPassword}</label>
                  <input type="password" required value={curPass} onChange={(e) => setCurPass(e.target.value)} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{t.newPassword}</label>
                  <input type="password" required minLength={8} value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm" />
                </div>
                <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-2.5 text-xs font-semibold">{t.updatePassword}</button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
