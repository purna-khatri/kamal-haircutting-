import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  ListOrdered,
  LoaderCircle,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  Appointment,
  AppointmentStatus,
  AuditLog,
  Barber,
  BlockedSlot,
  BusinessDayHours,
  BusinessSettings,
  ContactMessage,
  GalleryItem,
  Hairstyle,
  Holiday,
  IntegrationStatus,
  NotificationItem,
  OfferItem,
  PaymentRecord,
  PublicUser,
  QueueSnapshot,
  ReviewItem,
  ServiceItem,
} from '../../shared/types';
import { SafeImage } from '../components/SafeImage';
import {
  AdminOverviewView,
  type AdminOverviewPayload,
  type AdminSection,
} from '../components/AdminOverviewView';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import { formatNpr } from '../lib/i18n';
import { formatTime12h } from '../lib/kathmandu';
import { navigateTo } from '../lib/router';

interface AdminOverview extends AdminOverviewPayload {
  payments: PaymentRecord[];
  customers: PublicUser[];
  barbers: Barber[];
  services: ServiceItem[];
  hairstyles: Hairstyle[];
  gallery: GalleryItem[];
  offers: OfferItem[];
  businessHours: BusinessDayHours[];
  holidays: Holiday[];
  blockedSlots: BlockedSlot[];
  reviews: ReviewItem[];
  contactMessages: ContactMessage[];
  notifications: NotificationItem[];
  settings: BusinessSettings;
  auditLogs: AuditLog[];
  integrations: IntegrationStatus;
}

type Section = AdminSection;

interface AdminDashboardProps {
  user: PublicUser;
  syncKey: number;
  onUserUpdate: (u: PublicUser | null) => void;
  onCatalogRefresh: () => void;
}

const ALL_STATUSES: AppointmentStatus[] = [
  'pending', 'confirmed', 'arrived', 'waiting', 'called', 'in_service', 'completed', 'cancelled', 'no_show',
];

const EMPTY_BARBER_FORM = {
  name: '',
  title: 'Barber',
  titleNe: 'नाई',
  experienceYears: 3,
  skills: 'Classic Cut, Fade',
  bio: '',
  bioNe: '',
  photoDataUrl: '',
  photoName: '',
  showPhoto: true,
};

function getNepalClockString(): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kathmandu',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toLocaleString();
  }
}

export function AdminDashboard({
  user,
  syncKey,
  onUserUpdate,
  onCatalogRefresh,
}: AdminDashboardProps) {
  const [section, setSection] = useState<Section>(user.mustChangePassword ? 'security' : 'overview');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState<string>('all');
  const [range, setRange] = useState<'7d' | '30d' | 'month' | 'all'>('7d');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [nepalClock, setNepalClock] = useState(() => getNepalClockString());
  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('kamal-admin-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const inFlightRef = useRef(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNepalClock(getNepalClockString()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-admin-theme', adminTheme);
    try {
      window.localStorage.setItem('kamal-admin-theme', adminTheme);
    } catch {
      // ignore storage errors
    }
  }, [adminTheme]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Editable settings state
  const [settingsDraft, setSettingsDraft] = useState<BusinessSettings | null>(null);
  const [hoursDraft, setHoursDraft] = useState<BusinessDayHours[]>([]);

  // Quick Add forms
  const [newService, setNewService] = useState({
    name: '',
    nameNe: '',
    category: 'Haircut',
    priceNpr: 300,
    durationMinutes: 30,
    description: '',
    imageDataUrl: '',
    imageName: '',
  });
  const [uploadingServiceId, setUploadingServiceId] = useState<string | null>(null);
  const [addingService, setAddingService] = useState(false);
  const [newStyle, setNewStyle] = useState({ name: '', category: 'Modern', estimatedMinutes: 35, startingPriceNpr: 350, description: '' });
  const [newBarber, setNewBarber] = useState(EMPTY_BARBER_FORM);
  const [barberFormOpen, setBarberFormOpen] = useState(false);
  const [editingBarberId, setEditingBarberId] = useState<string | null>(null);
  const [savingBarber, setSavingBarber] = useState(false);
  const [uploadingBarberId, setUploadingBarberId] = useState<string | null>(null);
  const [newOffer, setNewOffer] = useState({ code: '', title: '', discountType: 'percent' as 'percent' | 'fixed', discountValue: 10, minOrderNpr: 300, validUntil: '2027-12-31' });
  const [newHoliday, setNewHoliday] = useState({ date: '', reason: '' });
  const [newBlock, setNewBlock] = useState({ date: '', startTime: '14:00', endTime: '15:00', barberId: 'all', reason: 'Maintenance' });
  const [newGallery, setNewGallery] = useState({ title: '', category: 'Shop', image: '/src/assets/images/hero_barbershop_1797772371169.jpg' });
  const [newReview, setNewReview] = useState({
    customerName: '',
    barberName: '',
    rating: 5,
    comment: '',
    approved: true,
    imageDataUrl: '',
    imageName: '',
  });
  const [addingReview, setAddingReview] = useState(false);
  const [uploadingReviewId, setUploadingReviewId] = useState<string | null>(null);
  const [newQueueClient, setNewQueueClient] = useState({
    customerName: '',
    customerPhone: '',
    barberId: 'any',
    serviceId: '',
    hairstyleId: '',
    status: 'waiting' as AppointmentStatus,
    notes: '',
  });
  const [addingQueueClient, setAddingQueueClient] = useState(false);

  // Password change
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const load = useCallback(
    async (opts?: { manual?: boolean; targetRange?: '7d' | '30d' | 'month' | 'all' }) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (opts?.manual) setRefreshing(true);
      const effectiveRange = opts?.targetRange || range;
      try {
        const res = await apiFetch<AdminOverview>(`/api/admin/overview?range=${effectiveRange}`);
        setData(res);
        setSettingsDraft((prev) => prev || res.settings);
        setHoursDraft((prev) => (prev.length > 0 ? prev : res.businessHours));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load admin dashboard.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        inFlightRef.current = false;
      }
    },
    [range]
  );

  useEffect(() => {
    load();
  }, [load, syncKey]);

  const markAllNotificationsRead = async () => {
    try {
      await apiFetch('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ scope: 'admin' }),
      });
      load();
    } catch {
      // keep silent
    }
  };

  const flash = (msg: string) => {
    setError('');
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3500);
  };

  const openAddBarber = () => {
    setEditingBarberId(null);
    setNewBarber(EMPTY_BARBER_FORM);
    setBarberFormOpen(true);
    setError('');
  };

  const openEditBarber = (b: Barber) => {
    setEditingBarberId(b.id);
    setNewBarber({
      name: b.name,
      title: b.title,
      titleNe: b.titleNe || 'नाई',
      experienceYears: b.experienceYears,
      skills: b.skills.join(', '),
      bio: b.bio || '',
      bioNe: b.bioNe || '',
      photoDataUrl: '',
      photoName: '',
      showPhoto: b.showPhoto !== false,
    });
    setBarberFormOpen(true);
    setError('');
  };

  const readBarberPhoto = (file: File, onRead: (dataUrl: string) => void, resetInput: () => void) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, or WEBP barber photos are allowed.');
      resetInput();
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Barber photo must be smaller than 3 MB.');
      resetInput();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setError('');
        onRead(reader.result);
      }
    };
    reader.readAsDataURL(file);
    resetInput();
  };

  const saveBarber = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBarber(true);
    setError('');
    try {
      const payload = {
        name: newBarber.name,
        title: newBarber.title,
        titleNe: newBarber.titleNe,
        experienceYears: Number(newBarber.experienceYears),
        skills: newBarber.skills,
        bio: newBarber.bio,
        bioNe: newBarber.bioNe,
        showPhoto: newBarber.showPhoto,
        ...(newBarber.photoDataUrl ? { photoDataUrl: newBarber.photoDataUrl } : {}),
      };
      if (editingBarberId) {
        await apiFetch(`/api/admin/barbers/${editingBarberId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        flash('Barber updated.');
      } else {
        await apiFetch('/api/admin/barbers', { method: 'POST', body: JSON.stringify(payload) });
        flash('Barber added.');
      }
      setNewBarber(EMPTY_BARBER_FORM);
      setEditingBarberId(null);
      setBarberFormOpen(false);
      onCatalogRefresh();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save barber.');
    } finally {
      setSavingBarber(false);
    }
  };

  const patchBarber = async (b: Barber, patch: Partial<Barber>) => {
    try {
      await apiFetch(`/api/admin/barbers/${b.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      onCatalogRefresh();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update barber.');
    }
  };

  const deleteBarber = async (b: Barber) => {
    if (!window.confirm(`Remove ${b.name} from the barber team?`)) return;
    try {
      await apiFetch(`/api/admin/barbers/${b.id}`, { method: 'DELETE' });
      flash(`${b.name} removed.`);
      onCatalogRefresh();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete barber.');
    }
  };

  const uploadBarberPhoto = (b: Barber, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readBarberPhoto(
      file,
      async (dataUrl) => {
        setUploadingBarberId(b.id);
        try {
          await apiFetch(`/api/admin/barbers/${b.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ photoDataUrl: dataUrl }),
          });
          flash(`Photo updated for ${b.name}.`);
          onCatalogRefresh();
          load();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not upload photo.');
        } finally {
          setUploadingBarberId(null);
        }
      },
      () => { e.target.value = ''; }
    );
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    onUserUpdate(null);
    navigateTo('/');
  };

  const updateApptStatus = async (id: string, status: AppointmentStatus) => {
    try {
      await apiFetch(`/api/admin/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      flash(`Appointment marked ${status.replace('_', ' ')}.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const updatePaymentStatus = async (apptId: string, status: 'paid' | 'unpaid' | 'refunded') => {
    try {
      await apiFetch(`/api/admin/appointments/${apptId}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      flash(`Payment updated to ${status}.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment update failed.');
    }
  };

  const navGroups: { title: string; items: { id: Section; label: string; icon: typeof LayoutDashboard }[] }[] = [
    {
      title: 'Overview',
      items: [{ id: 'overview', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'Bookings',
      items: [
        { id: 'appointments', label: 'Appointments', icon: Calendar },
        { id: 'calendar', label: 'Schedule View', icon: Clock },
        { id: 'queue', label: 'Live Queue', icon: ListOrdered },
      ],
    },
    {
      title: 'People',
      items: [
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'barbers', label: 'Barbers', icon: Scissors },
      ],
    },
    {
      title: 'Services',
      items: [
        { id: 'services', label: 'Services', icon: Sparkles },
        { id: 'hairstyles', label: 'Hairstyles', icon: ImageIcon },
        { id: 'offers', label: 'Offers & Coupons', icon: Tag },
      ],
    },
    {
      title: 'Business',
      items: [
        { id: 'payments', label: 'Payments', icon: CreditCard },
        { id: 'reviews', label: 'Reviews', icon: Star },
        { id: 'gallery', label: 'Gallery', icon: ImageIcon },
        { id: 'messages', label: 'Messages', icon: MessageSquare },
      ],
    },
    {
      title: 'Configuration',
      items: [
        { id: 'hours', label: 'Hours & Holidays', icon: Clock },
        { id: 'settings', label: 'Settings & CMS', icon: Settings },
        { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
        { id: 'security', label: 'Password', icon: ShieldCheck },
      ],
    },
  ];
  const navItems = navGroups.flatMap((g) => g.items);
  const unreadNotifs = data ? data.notifications.filter((n) => !n.read).length : 0;
  const unreadMsgs = data ? data.contactMessages.filter((m) => !m.read).length : 0;

  const handleNavigateSection = (target: Section, opts?: { statusFilter?: string }) => {
    setSection(target);
    if (target === 'appointments') {
      setApptStatusFilter(opts?.statusFilter || 'all');
    }
    setMobileMenuOpen(false);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settingsDraft) });
    flash('Business settings saved.');
    onCatalogRefresh();
    load();
  };

  const handleSaveHours = async () => {
    await apiFetch('/api/admin/hours', { method: 'PUT', body: JSON.stringify({ businessHours: hoursDraft }) });
    flash('Opening hours updated.');
    onCatalogRefresh();
    load();
  };

  const handleDownloadBackup = async () => {
    const token = getAuthToken();
    const res = await fetch('/api/admin/backup', {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kamal-hair-cutting-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isDark = adminTheme === 'dark';

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full bg-[#0E0E0D] text-[#FAF9F6]">
      <div className={`border-b border-[#24221F] flex items-center justify-between gap-2 ${sidebarCollapsed && !isMobileDrawer ? 'p-3 justify-center' : 'px-4 py-4'}`}>
        {(!sidebarCollapsed || isMobileDrawer) && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full overflow-hidden bg-[#0E0E0D] ring-1 ring-[#C9A45C] shrink-0 flex items-center justify-center">
              <img
                src="/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png"
                alt="Kamal Hair Cutting"
                className="h-full w-full object-cover scale-[1.12]"
              />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg font-bold tracking-wide text-[#FAF9F6] leading-none truncate">
                Kamal Admin
              </div>
              <div className="text-[10px] tracking-[0.18em] text-[#C9A45C] uppercase mt-0.5 truncate">
                Management
              </div>
            </div>
          </div>
        )}
        {isMobileDrawer ? (
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 text-[#C9C3B8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="p-1.5 text-[#C9C3B8] hover:text-[#C9A45C] transition-colors"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            {(!sidebarCollapsed || isMobileDrawer) && (
              <div className="px-2.5 pb-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#7D766B]">
                {group.title}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const badge =
                item.id === 'messages' && unreadMsgs > 0
                  ? unreadMsgs
                  : item.id === 'appointments' && data && data.stats.pendingAppointments > 0
                  ? data.stats.pendingAppointments
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={sidebarCollapsed && !isMobileDrawer ? item.label : undefined}
                  onClick={() => handleNavigateSection(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors ${
                    sidebarCollapsed && !isMobileDrawer ? 'justify-center' : 'justify-between'
                  } ${
                    active
                      ? 'bg-[#C9A45C] text-[#0B0B0B] font-semibold'
                      : 'text-[#C9C3B8] hover:bg-[#1C1B18] hover:text-[#FAF9F6]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!sidebarCollapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
                  </span>
                  {(!sidebarCollapsed || isMobileDrawer) && badge > 0 && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                        active ? 'bg-[#0B0B0B]/15 text-[#0B0B0B]' : 'bg-[#C9A45C]/20 text-[#C9A45C]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#24221F] space-y-2">
        {(!sidebarCollapsed || isMobileDrawer) && (
          <div className="px-2 py-1.5 rounded-lg bg-[#161512] border border-[#24221F]">
            <div className="text-xs font-medium text-[#FAF9F6] truncate">{user.name || 'Admin'}</div>
            <div className="text-[10px] text-[#C9A45C] truncate">{user.email}</div>
          </div>
        )}
        <button
          type="button"
          title="Export Backup"
          onClick={handleDownloadBackup}
          className="w-full inline-flex items-center justify-center gap-2 border border-[#34312C] py-2 text-[11px] text-[#C9C3B8] hover:text-[#FAF9F6] hover:border-[#C9A45C]"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          {(!sidebarCollapsed || isMobileDrawer) && <span>Export Backup</span>}
        </button>
        <button
          type="button"
          title="Sign Out"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 py-1.5 text-[11px] text-[#C9A45C] hover:underline"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {(!sidebarCollapsed || isMobileDrawer) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-theme min-h-screen flex bg-[#FAF9F6]">
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-[#24221F] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[70px]' : 'w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Enhanced Top Dashboard Header */}
        <header className="sticky top-0 z-30 border-b border-[#E3DED3] bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 border border-[#D9D3C7] text-[#1A1917] hover:border-[#9E7C44]"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="text-[11px] text-[#625E57] flex items-center gap-1.5 truncate">
                  <span>Kamal Hair Cutting</span>
                  <span>/</span>
                  <span className="text-[#9E7C44] font-medium">
                    {navGroups.find((g) => g.items.some((i) => i.id === section))?.title || 'Admin'}
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1917] leading-tight truncate">
                  {navItems.find((n) => n.id === section)?.label}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-[#E3DED3] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-mono text-[#625E57] tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#9E7C44]" />
                <span>{nepalClock} NPT</span>
              </div>

              {section === 'overview' && (
                <select
                  aria-label="Date range filter"
                  value={range}
                  onChange={(e) => {
                    const next = e.target.value as '7d' | '30d' | 'month' | 'all';
                    setRange(next);
                    load({ targetRange: next });
                  }}
                  className="rounded-lg border border-[#D9D3C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="month">This Month</option>
                  <option value="all">All Time</option>
                </select>
              )}

              <button
                type="button"
                title="Refresh Dashboard"
                onClick={() => load({ manual: true })}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 border border-[#D9D3C7] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1917] hover:border-[#9E7C44] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                title={isDark ? 'Switch to Admin Light Mode' : 'Switch to Admin Dark Mode'}
                aria-label="Toggle admin theme"
                onClick={() => setAdminTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="inline-flex h-8 w-8 items-center justify-center border border-[#D9D3C7] bg-white text-[#1A1917] hover:border-[#9E7C44]"
              >
                {isDark ? <Sun className="h-3.5 w-3.5 text-[#C9A45C]" /> : <Moon className="h-3.5 w-3.5" />}
              </button>

              {/* Notification Bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  className="relative inline-flex h-8 w-8 items-center justify-center border border-[#D9D3C7] bg-white text-[#1A1917] hover:border-[#9E7C44]"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {unreadNotifs > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C1C] px-1 text-[9px] font-bold text-white tabular-nums">
                      {unreadNotifs > 9 ? '9+' : unreadNotifs}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-[#E3DED3] bg-white shadow-xl z-40 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-[#E3DED3]">
                      <span className="text-xs font-semibold text-[#1A1917]">
                        Notifications ({unreadNotifs} unread)
                      </span>
                      {unreadNotifs > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-medium text-[#9E7C44] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#E3DED3]">
                      {!data || data.notifications.length === 0 ? (
                        <div className="p-4 text-xs text-[#625E57] text-center">No notifications yet.</div>
                      ) : (
                        data.notifications.slice(0, 12).map((n) => (
                          <div
                            key={n.id}
                            className={`px-4 py-3 text-xs ${n.read ? '' : 'bg-[#EFECE4]/60'}`}
                          >
                            <div className="font-medium text-[#1A1917]">{n.title}</div>
                            <div className="text-[11px] text-[#625E57] mt-0.5">{n.message}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Admin Profile Dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#D9D3C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1A1917] hover:border-[#9E7C44]"
                >
                  <span className="hidden md:inline max-w-[110px] truncate">{user.name || 'Admin'}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#625E57]" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[#E3DED3] bg-white shadow-xl z-40 py-1 text-xs">
                    <div className="px-3 py-2 border-b border-[#E3DED3]">
                      <div className="font-medium text-[#1A1917] truncate">{user.name || 'Admin'}</div>
                      <div className="text-[10px] text-[#625E57] truncate">{user.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('security');
                        setProfileOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-[#1A1917] hover:bg-[#EFECE4]"
                    >
                      Change Password
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('audit');
                        setProfileOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-[#1A1917] hover:bg-[#EFECE4]"
                    >
                      Audit Logs
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-left px-3 py-2 text-red-700 hover:bg-red-50 border-t border-[#E3DED3]"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigateTo('/')}
                className="inline-flex items-center gap-1.5 bg-[#0E0E0D] text-[#FAF9F6] px-3 py-1.5 text-xs font-semibold hover:bg-[#9E7C44] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">View Site</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-5">
        {user.mustChangePassword && (
          <div className="rounded-lg border border-[#9E7C44] bg-[#EFECE4] px-4 py-3 text-sm text-[#1A1917]">
            For security, please update your initial password immediately under the Password tab.
          </div>
        )}
        {feedback && <div className="rounded-lg border border-[#9E7C44] bg-[#EFECE4] px-4 py-3 text-sm text-[#1A1917]">{feedback}</div>}
        {error && <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

        {loading || !data ? (
          <div className="py-16 text-sm text-[#625E57]">Loading shop data...</div>
        ) : (
          <>
            {section === 'overview' && (
              <AdminOverviewView
                data={data}
                isDark={isDark}
                onNavigate={handleNavigateSection}
                onUpdateApptStatus={updateApptStatus}
              />
            )}

            {section === 'appointments' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by ref, client name, barber..."
                    className="w-full sm:w-80 rounded-lg border border-[#D9D3C7] bg-white px-3.5 py-2 text-sm"
                  />
                  <select
                    value={apptStatusFilter}
                    onChange={(e) => setApptStatusFilter(e.target.value)}
                    className="rounded-lg border border-[#D9D3C7] bg-white px-3 py-2 text-sm capitalize"
                  >
                    <option value="all">All Statuses</option>
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div className="overflow-x-auto rounded-xl border border-[#E3DED3] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E3DED3] bg-[#EFECE4] text-[#625E57]">
                      <tr>
                        <th className="py-3 px-3">Ref / Q#</th>
                        <th className="py-3 px-3">Client</th>
                        <th className="py-3 px-3">Barber / Style</th>
                        <th className="py-3 px-3">Date & Time</th>
                        <th className="py-3 px-3">Amount</th>
                        <th className="py-3 px-3">Payment</th>
                        <th className="py-3 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3DED3]">
                      {data.appointments
                        .filter((a) => {
                          if (apptStatusFilter !== 'all' && a.status !== apptStatusFilter) return false;
                          return (
                            !search ||
                            `${a.reference} ${a.customerName} ${a.barberName} ${a.hairstyleName}`.toLowerCase().includes(search.toLowerCase())
                          );
                        })
                        .map((a) => (
                          <tr key={a.id} className="hover:bg-[#FAF9F6]">
                            <td className="py-3 px-3 font-mono whitespace-nowrap">
                              {a.reference}
                              <div className="text-[11px] text-[#9E7C44]">Q#{a.queueNumber}</div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-medium text-[#1A1917]">{a.customerName}</div>
                              <div className="text-[11px] text-[#625E57]">{a.customerPhone || a.customerEmail}</div>
                            </td>
                            <td className="py-3 px-3">
                              <div>{a.barberName}</div>
                              <div className="text-[11px] text-[#625E57]">{a.hairstyleName}</div>
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                              {a.date}
                              <div className="text-[11px] text-[#625E57]">{formatTime12h(a.startTime)}</div>
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums">{formatNpr(a.totalPriceNpr)}</td>
                            <td className="py-3 px-3">
                              <select
                                value={a.paymentStatus}
                                onChange={(e) => updatePaymentStatus(a.id, e.target.value as 'paid' | 'unpaid' | 'refunded')}
                                className="border border-[#D9D3C7] bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="unpaid">Unpaid</option>
                                <option value="paid">Paid</option>
                                <option value="refunded">Refunded</option>
                              </select>
                            </td>
                            <td className="py-3 px-3">
                              <select
                                value={a.status}
                                onChange={(e) => updateApptStatus(a.id, e.target.value as AppointmentStatus)}
                                className="border border-[#D9D3C7] bg-white px-2 py-1 text-[11px]"
                              >
                                {ALL_STATUSES.map((s) => (
                                  <option key={s} value={s}>{s.replace('_', ' ')}</option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {section === 'calendar' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.appointments.length === 0 ? (
                  <div className="text-sm text-[#625E57]">No scheduled appointments yet.</div>
                ) : (
                  data.appointments.map((a) => (
                    <div key={a.id} className="border border-[#E3DED3] bg-white p-4 space-y-1.5">
                      <div className="font-mono text-xs text-[#9E7C44] tabular-nums">
                        {a.date} · {formatTime12h(a.startTime)} – {formatTime12h(a.endTime)}
                      </div>
                      <div className="font-medium text-sm text-[#1A1917]">{a.customerName}</div>
                      <div className="text-xs text-[#625E57]">{a.hairstyleName} · {a.barberName}</div>
                      <div className="text-xs text-[#625E57] uppercase">{a.status.replace('_', ' ')}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            {section === 'queue' && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newQueueClient.customerName.trim()) {
                      setError('Please enter the client name.');
                      return;
                    }
                    setAddingQueueClient(true);
                    setError('');
                    try {
                      const res = await apiFetch<{ appointment: Appointment; queue: QueueSnapshot }>('/api/admin/queue', {
                        method: 'POST',
                        body: JSON.stringify({
                          customerName: newQueueClient.customerName.trim(),
                          customerPhone: newQueueClient.customerPhone.trim(),
                          barberId: newQueueClient.barberId,
                          serviceId: newQueueClient.serviceId,
                          hairstyleId: newQueueClient.hairstyleId || null,
                          status: newQueueClient.status,
                          notes: newQueueClient.notes.trim(),
                        }),
                      });
                      setNewQueueClient({
                        customerName: '',
                        customerPhone: '',
                        barberId: 'any',
                        serviceId: '',
                        hairstyleId: '',
                        status: 'waiting',
                        notes: '',
                      });
                      flash(`Added ${res.appointment.customerName} to Live Queue as #${res.appointment.queueNumber}.`);
                      onCatalogRefresh();
                      load();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Could not add client to queue.');
                    } finally {
                      setAddingQueueClient(false);
                    }
                  }}
                  className="border border-[#E3DED3] bg-white p-6 space-y-4"
                >
                  <div className="text-xs font-semibold text-[#625E57]">Add Client to Live Queue</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <input
                      required
                      placeholder="Client Name *"
                      value={newQueueClient.customerName}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, customerName: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                    <input
                      placeholder="Phone Number (optional)"
                      value={newQueueClient.customerPhone}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, customerPhone: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#9E7C44] focus:outline-none"
                    />
                    <select
                      value={newQueueClient.barberId}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, barberId: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm bg-white focus:border-[#9E7C44] focus:outline-none"
                    >
                      <option value="any">Any Active Barber</option>
                      {data.barbers.filter((b) => b.active).map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                    <select
                      value={newQueueClient.serviceId}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, serviceId: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm bg-white focus:border-[#9E7C44] focus:outline-none"
                    >
                      <option value="">Default Service ({data.services.find((s) => s.active)?.name || 'Haircut'})</option>
                      {data.services.filter((s) => s.active).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {formatNpr(s.priceNpr)} ({s.durationMinutes} min)
                        </option>
                      ))}
                    </select>
                    <select
                      value={newQueueClient.hairstyleId}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, hairstyleId: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm bg-white focus:border-[#9E7C44] focus:outline-none"
                    >
                      <option value="">Hairstyle (optional)</option>
                      {data.hairstyles.filter((h) => h.active).map((h) => (
                        <option key={h.id} value={h.id}>{h.name}</option>
                      ))}
                    </select>
                    <select
                      value={newQueueClient.status}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, status: e.target.value as AppointmentStatus })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm bg-white focus:border-[#9E7C44] focus:outline-none"
                    >
                      <option value="waiting">Status: Waiting</option>
                      <option value="arrived">Status: Arrived</option>
                      <option value="called">Status: Called</option>
                      <option value="in_service">Status: In Service</option>
                    </select>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                    <input
                      placeholder="Short notes (optional)"
                      value={newQueueClient.notes}
                      onChange={(e) => setNewQueueClient({ ...newQueueClient, notes: e.target.value })}
                      className="flex-1 border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={addingQueueClient}
                      className="bg-[#0E0E0D] text-[#FAF9F6] px-5 py-2.5 text-xs font-semibold hover:bg-[#9E7C44] transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      {addingQueueClient ? 'Adding…' : 'Add to Live Queue'}
                    </button>
                  </div>
                </form>

                <div className="text-sm text-[#625E57]">
                  Advance client status below to update the public Live Queue board in real time.
                </div>
                <div className="divide-y divide-[#E3DED3] border border-[#E3DED3] bg-white">
                  {data.queue.allToday.length === 0 ? (
                    <div className="p-6 text-sm text-[#625E57]">No clients in today’s queue.</div>
                  ) : (
                    data.queue.allToday.map((entry) => (
                      <div key={entry.appointmentId} className="p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="font-mono text-sm font-semibold text-[#1A1917] tabular-nums">
                            #{entry.queueNumber} — {entry.customerName}
                          </div>
                          <div className="text-xs text-[#625E57]">
                            {entry.barberName} · {entry.hairstyleName} · {formatTime12h(entry.appointmentTime)}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(['arrived', 'waiting', 'called', 'in_service', 'completed', 'no_show'] as AppointmentStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateApptStatus(entry.appointmentId, st)}
                              className={`px-3 py-1.5 text-[11px] font-medium border ${
                                entry.status === st
                                  ? 'bg-[#0E0E0D] text-[#FAF9F6] border-[#0E0E0D]'
                                  : 'border-[#D9D3C7] text-[#1A1917] hover:border-[#9E7C44]'
                              }`}
                            >
                              {st.replace('_', ' ')}
                            </button>
                          ))}
                          <button
                            type="button"
                            title="Remove from queue"
                            onClick={() => updateApptStatus(entry.appointmentId, 'cancelled')}
                            className="p-1.5 text-[#625E57] hover:text-red-700 border border-[#D9D3C7] hover:border-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {section === 'customers' && (
              <div className="overflow-x-auto border border-[#E3DED3] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E3DED3] bg-[#EFECE4] text-xs text-[#625E57]">
                    <tr>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Auth</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3DED3]">
                    {data.customers.length === 0 ? (
                      <tr><td colSpan={4} className="p-6 text-xs text-[#625E57]">No registered customers yet.</td></tr>
                    ) : (
                      data.customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-medium">{c.name}</td>
                          <td className="py-3 px-4 text-[#625E57]">{c.email}</td>
                          <td className="py-3 px-4 font-mono text-xs">{c.phone || '—'}</td>
                          <td className="py-3 px-4 text-xs uppercase">{c.provider || 'local'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {section === 'barbers' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-[#1A1917]">Barber Team</h2>
                    <p className="mt-1 text-xs text-[#625E57]">
                      Manage profiles, uploaded photos, availability, and website visibility.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (barberFormOpen) {
                        setBarberFormOpen(false);
                        setEditingBarberId(null);
                        setNewBarber(EMPTY_BARBER_FORM);
                      } else {
                        openAddBarber();
                      }
                    }}
                    className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0E0E0D] px-4 py-2.5 text-xs font-semibold text-[#FAF9F6] transition-colors hover:bg-[#9E7C44] sm:self-auto"
                  >
                    {barberFormOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    {barberFormOpen ? 'Close Form' : 'Add Barber'}
                  </button>
                </div>

                {barberFormOpen && (
                  <form
                    onSubmit={saveBarber}
                    className="rounded-2xl border border-[#E3DED3] bg-white p-6 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-[#EFECE4] pb-4">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9E7C44]">
                          {editingBarberId ? 'Edit Barber' : 'New Barber'}
                        </div>
                        <h3 className="mt-1 font-display text-2xl font-semibold text-[#1A1917]">
                          {editingBarberId ? 'Update team profile' : 'Add a team member'}
                        </h3>
                      </div>
                      {editingBarberId && (
                        <span className="rounded-md bg-[#F5F1E8] px-2 py-1 font-mono text-[10px] text-[#625E57]">
                          {editingBarberId}
                        </span>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Full Name</span>
                        <input
                          required
                          placeholder="e.g. Kamal Khatri"
                          value={newBarber.name}
                          onChange={(e) => setNewBarber({ ...newBarber, name: e.target.value })}
                          className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Title</span>
                        <input
                          placeholder="Master Barber"
                          value={newBarber.title}
                          onChange={(e) => setNewBarber({ ...newBarber, title: e.target.value })}
                          className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Title (Nepali)</span>
                        <input
                          placeholder="मुख्य नाई"
                          value={newBarber.titleNe}
                          onChange={(e) => setNewBarber({ ...newBarber, titleNe: e.target.value })}
                          className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Experience (years)</span>
                        <input
                          type="number"
                          min={0}
                          value={newBarber.experienceYears}
                          onChange={(e) => setNewBarber({ ...newBarber, experienceYears: Number(e.target.value) })}
                          className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm font-mono tabular-nums text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Skills (comma-separated)</span>
                        <input
                          placeholder="Skin Fade, Beard Sculpting, Pompadour"
                          value={newBarber.skills}
                          onChange={(e) => setNewBarber({ ...newBarber, skills: e.target.value })}
                          className="w-full rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Bio</span>
                        <textarea
                          rows={2}
                          value={newBarber.bio}
                          onChange={(e) => setNewBarber({ ...newBarber, bio: e.target.value })}
                          className="w-full resize-none rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-medium text-[#625E57]">Bio (Nepali)</span>
                        <textarea
                          rows={2}
                          value={newBarber.bioNe}
                          onChange={(e) => setNewBarber({ ...newBarber, bioNe: e.target.value })}
                          className="w-full resize-none rounded-lg border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm text-[#1A1917] focus:border-[#9E7C44] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#B5AE9E] bg-[#FAF9F6] p-3">
                      {newBarber.photoDataUrl ? (
                        <img
                          src={newBarber.photoDataUrl}
                          alt="Barber preview"
                          className="h-14 w-14 shrink-0 rounded-lg border border-[#D9D3C7] object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#EFECE4] text-[#9E7C44]">
                          <Upload className="h-5 w-5" />
                        </div>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#D9D3C7] bg-white px-3 py-2 text-[11px] font-semibold text-[#1A1917] transition-colors hover:border-[#9E7C44]">
                        <Upload className="h-3.5 w-3.5 text-[#9E7C44]" />
                        <span className="max-w-[220px] truncate">{newBarber.photoName || 'Upload Barber Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e: ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            readBarberPhoto(
                              file,
                              (dataUrl) => setNewBarber((prev) => ({ ...prev, photoDataUrl: dataUrl, photoName: file.name })),
                              () => { e.target.value = ''; }
                            );
                          }}
                        />
                      </label>
                      {newBarber.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setNewBarber((prev) => ({ ...prev, photoDataUrl: '', photoName: '' }))}
                          className="text-[10px] font-semibold text-red-600 hover:underline"
                        >
                          Remove selected photo
                        </button>
                      )}
                      <span className="hidden text-[10px] text-[#625E57] sm:inline">JPEG, PNG or WEBP · Max 3 MB</span>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] pt-5">
                      <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-[#625E57]">
                        <input
                          type="checkbox"
                          checked={newBarber.showPhoto}
                          onChange={(e) => setNewBarber({ ...newBarber, showPhoto: e.target.checked })}
                          className="h-4 w-4 accent-[#9E7C44]"
                        />
                        Show uploaded photo on website
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBarberFormOpen(false);
                            setEditingBarberId(null);
                            setNewBarber(EMPTY_BARBER_FORM);
                          }}
                          className="rounded-lg border border-[#D9D3C7] bg-white px-4 py-2.5 text-xs font-semibold text-[#1A1917] hover:border-[#9E7C44]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingBarber}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold text-[#0E0E0D] transition-colors hover:bg-[#DFBD78] disabled:opacity-60"
                        >
                          {savingBarber && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                          {savingBarber ? 'Saving...' : editingBarberId ? 'Save Changes' : 'Add Barber'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {data.barbers.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-[#D9D3C7] bg-white p-10 text-center text-xs text-[#625E57] md:col-span-2 xl:col-span-3">
                      No barbers yet. Use “Add Barber” to create the first team profile.
                    </div>
                  )}
                  {data.barbers.map((b) => {
                    const photoVisible = b.showPhoto !== false;
                    return (
                      <article
                        key={b.id}
                        className="group overflow-hidden rounded-2xl border border-[#E3DED3] bg-white transition-all hover:border-[#C9A45C] hover:shadow-sm"
                      >
                        <div className="flex gap-4 p-4">
                          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E3DED3] bg-[#EFECE4]">
                            {photoVisible ? (
                              <SafeImage src={b.photo} alt={b.name} className="h-full w-full object-cover object-top" />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center text-[#625E57]">
                                <Scissors className="h-5 w-5 text-[#9E7C44]" strokeWidth={1.5} />
                                <span className="mt-1 text-[9px] font-semibold">Hidden</span>
                              </div>
                            )}
                            <label
                              className="absolute inset-0 flex cursor-pointer items-center justify-center bg-[#0E0E0D]/0 text-transparent transition-opacity group-hover:bg-[#0E0E0D]/55 group-hover:text-white"
                              title="Change photo"
                            >
                              <Upload className="h-5 w-5" />
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => uploadBarberPhoto(b, e)}
                              />
                            </label>
                            {uploadingBarberId === b.id && (
                              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                                <LoaderCircle className="h-4 w-4 animate-spin text-[#9E7C44]" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="truncate font-display text-xl font-semibold text-[#1A1917]">{b.name}</h3>
                                <p className="truncate text-[11px] text-[#9E7C44]">{b.title}</p>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold ${
                                  b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-[#EFECE4] text-[#625E57]'
                                }`}
                              >
                                {b.active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[#625E57]">
                              <span>{b.experienceYears} yrs</span>
                              <span className="h-1 w-1 rounded-full bg-[#D9D3C7]" />
                              <span>{b.availableNow ? 'Available now' : 'Off duty'}</span>
                              {!photoVisible && (
                                <>
                                  <span className="h-1 w-1 rounded-full bg-[#D9D3C7]" />
                                  <span>Photo hidden</span>
                                </>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1">
                              {b.skills.slice(0, 3).map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded border border-[#E3DED3] bg-[#FAF9F6] px-1.5 py-0.5 text-[9px] text-[#625E57]"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 border-t border-[#E3DED3] bg-[#FAF9F6] px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openEditBarber(b)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9D3C7] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#1A1917] transition-colors hover:border-[#9E7C44]"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => patchBarber(b, { active: !b.active })}
                            className="rounded-lg border border-[#D9D3C7] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#1A1917] transition-colors hover:border-[#9E7C44]"
                          >
                            {b.active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => patchBarber(b, { availableNow: !b.availableNow })}
                            className="rounded-lg border border-[#D9D3C7] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#1A1917] transition-colors hover:border-[#9E7C44]"
                          >
                            {b.availableNow ? 'Mark Off Duty' : 'Mark Available'}
                          </button>
                          <button
                            type="button"
                            onClick={() => patchBarber(b, { showPhoto: !photoVisible })}
                            className="rounded-lg border border-[#D9D3C7] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#1A1917] transition-colors hover:border-[#9E7C44]"
                          >
                            {photoVisible ? 'Hide Photo' : 'Show Photo'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBarber(b)}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-red-600 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {section === 'services' && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError('');
                    setAddingService(true);
                    try {
                      await apiFetch('/api/admin/services', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: newService.name,
                          nameNe: newService.nameNe,
                          category: newService.category,
                          priceNpr: newService.priceNpr,
                          durationMinutes: newService.durationMinutes,
                          description: newService.description,
                          imageDataUrl: newService.imageDataUrl || undefined,
                        }),
                      });
                      setNewService({
                        name: '',
                        nameNe: '',
                        category: 'Haircut',
                        priceNpr: 300,
                        durationMinutes: 30,
                        description: '',
                        imageDataUrl: '',
                        imageName: '',
                      });
                      flash('Service added.');
                      onCatalogRefresh();
                      load();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Could not add service.');
                    } finally {
                      setAddingService(false);
                    }
                  }}
                  className="border border-[#E3DED3] bg-white p-6 space-y-4"
                >
                  <div className="text-xs font-semibold text-[#625E57]">Add New Service & Photo</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      required
                      placeholder="Service Name"
                      value={newService.name}
                      onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                    <input
                      placeholder="Category (e.g. Haircut, Fade)"
                      value={newService.category}
                      onChange={(e) => setNewService({ ...newService, category: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Price NPR"
                      value={newService.priceNpr}
                      onChange={(e) => setNewService({ ...newService, priceNpr: Number(e.target.value) })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#9E7C44] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={10}
                      max={240}
                      placeholder="Minutes"
                      value={newService.durationMinutes}
                      onChange={(e) => setNewService({ ...newService, durationMinutes: Number(e.target.value) })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#9E7C44] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      placeholder="Nepali Name (optional)"
                      value={newService.nameNe}
                      onChange={(e) => setNewService({ ...newService, nameNe: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                    <input
                      placeholder="Short description (optional)"
                      value={newService.description}
                      onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#EFECE4]">
                    <div className="flex items-center gap-3 min-w-0">
                      {newService.imageDataUrl && (
                        <div className="relative h-14 w-20 shrink-0 overflow-hidden bg-[#EFECE4] border border-[#D9D3C7]">
                          <img
                            src={newService.imageDataUrl}
                            alt="Service preview"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Remove selected photo"
                            onClick={() => setNewService({ ...newService, imageDataUrl: '', imageName: '' })}
                            className="absolute top-0.5 right-0.5 bg-[#0E0E0D]/80 text-[#FAF9F6] p-0.5 hover:bg-red-700"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <label className="inline-flex items-center gap-2 border border-dashed border-[#B5AE9E] bg-[#FAF9F6] px-4 py-2.5 text-xs text-[#1A1917] cursor-pointer hover:border-[#9E7C44] whitespace-nowrap">
                        <Upload className="h-3.5 w-3.5 text-[#9E7C44] shrink-0" />
                        <span className="truncate max-w-[200px]">
                          {newService.imageName || 'Upload Service Photo (JPEG/PNG/WEBP)'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e: ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                              setError('Only JPEG, PNG, or WEBP service photos are allowed.');
                              e.target.value = '';
                              return;
                            }
                            if (file.size > 3 * 1024 * 1024) {
                              setError('Service photo must be smaller than 3 MB.');
                              e.target.value = '';
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setError('');
                                setNewService((prev) => ({
                                  ...prev,
                                  imageDataUrl: reader.result as string,
                                  imageName: file.name,
                                }));
                              }
                            };
                            reader.readAsDataURL(file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <span className="hidden md:inline text-[11px] text-[#625E57]">Max 3 MB</span>
                    </div>
                    <button
                      type="submit"
                      disabled={addingService}
                      className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-2.5 text-xs font-semibold hover:bg-[#9E7C44] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {addingService ? 'Saving...' : 'Add Service'}
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-[#E3DED3] border border-[#E3DED3] bg-white">
                  {data.services.map((s) => (
                    <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="h-14 w-20 shrink-0 overflow-hidden bg-[#EFECE4] border border-[#E3DED3]">
                          <SafeImage
                            src={s.image}
                            alt={s.name}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-[#1A1917] truncate">{s.name}</div>
                          <div className="text-xs text-[#625E57] tabular-nums">
                            {s.category} · {s.durationMinutes} min · {formatNpr(s.priceNpr)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <label
                          className={`inline-flex items-center gap-1.5 border border-[#D9D3C7] px-3 py-1.5 text-xs text-[#1A1917] hover:border-[#9E7C44] cursor-pointer whitespace-nowrap ${
                            uploadingServiceId === s.id ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          <Upload className="h-3 w-3 text-[#9E7C44]" />
                          <span>{uploadingServiceId === s.id ? 'Uploading...' : 'Change Photo'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                                setError('Only JPEG, PNG, or WEBP photos are allowed.');
                                return;
                              }
                              if (file.size > 3 * 1024 * 1024) {
                                setError('Service photo must be smaller than 3 MB.');
                                return;
                              }
                              setError('');
                              setUploadingServiceId(s.id);
                              const reader = new FileReader();
                              reader.onload = async () => {
                                try {
                                  if (typeof reader.result === 'string') {
                                    await apiFetch(`/api/admin/services/${s.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ imageDataUrl: reader.result }),
                                    });
                                    flash(`Updated photo for ${s.name}.`);
                                    onCatalogRefresh();
                                    load();
                                  }
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Photo upload failed.');
                                } finally {
                                  setUploadingServiceId(null);
                                }
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/services/${s.id}`, { method: 'PATCH', body: JSON.stringify({ active: !s.active }) });
                            onCatalogRefresh();
                            load();
                          }}
                          className="border border-[#D9D3C7] px-3 py-1.5 text-xs"
                        >
                          {s.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${s.name}`}
                          onClick={async () => {
                            await apiFetch(`/api/admin/services/${s.id}`, { method: 'DELETE' });
                            onCatalogRefresh();
                            load();
                          }}
                          className="text-red-700 p-1.5"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'hairstyles' && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch('/api/admin/hairstyles', { method: 'POST', body: JSON.stringify(newStyle) });
                    setNewStyle({ name: '', category: 'Modern', estimatedMinutes: 35, startingPriceNpr: 350, description: '' });
                    flash('Hairstyle added.');
                    onCatalogRefresh();
                    load();
                  }}
                  className="border border-[#E3DED3] bg-white p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
                >
                  <input required placeholder="Style Name" value={newStyle.name} onChange={(e) => setNewStyle({ ...newStyle, name: e.target.value })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <input placeholder="Category" value={newStyle.category} onChange={(e) => setNewStyle({ ...newStyle, category: e.target.value })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <input type="number" placeholder="NPR" value={newStyle.startingPriceNpr} onChange={(e) => setNewStyle({ ...newStyle, startingPriceNpr: Number(e.target.value) })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <input type="number" placeholder="Minutes" value={newStyle.estimatedMinutes} onChange={(e) => setNewStyle({ ...newStyle, estimatedMinutes: Number(e.target.value) })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-4 py-2 text-xs font-semibold">Add Style</button>
                </form>
                <div className="divide-y divide-[#E3DED3] border border-[#E3DED3] bg-white">
                  {data.hairstyles.map((h) => (
                    <div key={h.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-medium text-sm">{h.name}</div>
                        <div className="text-xs text-[#625E57] tabular-nums">{h.category} · {h.estimatedMinutes} min · From {formatNpr(h.startingPriceNpr)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/hairstyles/${h.id}`, { method: 'DELETE' });
                          onCatalogRefresh();
                          load();
                        }}
                        className="text-red-700 p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'offers' && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch('/api/admin/offers', { method: 'POST', body: JSON.stringify(newOffer) });
                    setNewOffer({ code: '', title: '', discountType: 'percent', discountValue: 10, minOrderNpr: 300, validUntil: '2027-12-31' });
                    flash('Offer created.');
                    onCatalogRefresh();
                    load();
                  }}
                  className="border border-[#E3DED3] bg-white p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
                >
                  <input required placeholder="CODE" value={newOffer.code} onChange={(e) => setNewOffer({ ...newOffer, code: e.target.value.toUpperCase() })} className="border border-[#D9D3C7] px-3 py-2 text-sm font-mono" />
                  <input required placeholder="Title" value={newOffer.title} onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <select value={newOffer.discountType} onChange={(e) => setNewOffer({ ...newOffer, discountType: e.target.value as 'percent' | 'fixed' })} className="border border-[#D9D3C7] px-3 py-2 text-sm">
                    <option value="percent">% Off</option>
                    <option value="fixed">NPR Off</option>
                  </select>
                  <input type="number" placeholder="Value" value={newOffer.discountValue} onChange={(e) => setNewOffer({ ...newOffer, discountValue: Number(e.target.value) })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-4 py-2 text-xs font-semibold">Create Coupon</button>
                </form>
                <div className="divide-y divide-[#E3DED3] border border-[#E3DED3] bg-white">
                  {data.offers.map((o) => (
                    <div key={o.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-mono text-sm font-semibold">{o.code} — {o.title}</div>
                        <div className="text-xs text-[#625E57]">
                          {o.discountType === 'percent' ? `${o.discountValue}%` : `NPR ${o.discountValue}`} off · Used {o.usedCount}/{o.maxUses}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/offers/${o.id}`, { method: 'DELETE' });
                          onCatalogRefresh();
                          load();
                        }}
                        className="text-red-700 p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'hours' && (
              <div className="space-y-8">
                <div className="border border-[#E3DED3] bg-white p-6 space-y-3">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="font-display text-2xl font-semibold">Weekly Business Hours</h2>
                    <button type="button" onClick={handleSaveHours} className="bg-[#0E0E0D] text-[#FAF9F6] px-4 py-2 text-xs font-semibold">Save Hours</button>
                  </div>
                  {hoursDraft.map((d, idx) => (
                    <div key={d.dayOfWeek} className="flex flex-wrap items-center gap-3 py-2 border-b border-[#E3DED3] last:border-b-0 text-sm">
                      <span className="w-28 font-medium">{d.dayName}</span>
                      <label className="inline-flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={d.isOpen}
                          onChange={(e) => {
                            const copy = [...hoursDraft];
                            copy[idx] = { ...d, isOpen: e.target.checked };
                            setHoursDraft(copy);
                          }}
                        />
                        Open
                      </label>
                      <input
                        type="time"
                        value={d.openTime}
                        onChange={(e) => {
                          const copy = [...hoursDraft];
                          copy[idx] = { ...d, openTime: e.target.value };
                          setHoursDraft(copy);
                        }}
                        className="border border-[#D9D3C7] px-2 py-1 text-xs font-mono"
                      />
                      <span>to</span>
                      <input
                        type="time"
                        value={d.closeTime}
                        onChange={(e) => {
                          const copy = [...hoursDraft];
                          copy[idx] = { ...d, closeTime: e.target.value };
                          setHoursDraft(copy);
                        }}
                        className="border border-[#D9D3C7] px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="border border-[#E3DED3] bg-white p-6 space-y-4">
                    <h2 className="font-display text-2xl font-semibold">Holidays</h2>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await apiFetch('/api/admin/holidays', { method: 'POST', body: JSON.stringify(newHoliday) });
                        setNewHoliday({ date: '', reason: '' });
                        flash('Holiday added.');
                        load();
                      }}
                      className="flex gap-2"
                    >
                      <input type="date" required value={newHoliday.date} onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })} className="border border-[#D9D3C7] px-2 py-1.5 text-xs" />
                      <input required placeholder="Reason" value={newHoliday.reason} onChange={(e) => setNewHoliday({ ...newHoliday, reason: e.target.value })} className="flex-1 border border-[#D9D3C7] px-2 py-1.5 text-xs" />
                      <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-3 py-1.5 text-xs">Add</button>
                    </form>
                    <ul className="divide-y divide-[#E3DED3] text-xs">
                      {data.holidays.map((h) => (
                        <li key={h.id} className="py-2 flex justify-between items-center">
                          <span className="font-mono">{h.date} — {h.reason}</span>
                          <button type="button" onClick={async () => { await apiFetch(`/api/admin/holidays/${h.id}`, { method: 'DELETE' }); load(); }} className="text-red-700">Remove</button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border border-[#E3DED3] bg-white p-6 space-y-4">
                    <h2 className="font-display text-2xl font-semibold">Blocked Slots</h2>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await apiFetch('/api/admin/blocked-slots', { method: 'POST', body: JSON.stringify(newBlock) });
                        flash('Slot blocked.');
                        load();
                      }}
                      className="grid grid-cols-2 gap-2"
                    >
                      <input type="date" required value={newBlock.date} onChange={(e) => setNewBlock({ ...newBlock, date: e.target.value })} className="border border-[#D9D3C7] px-2 py-1.5 text-xs" />
                      <input required placeholder="Reason" value={newBlock.reason} onChange={(e) => setNewBlock({ ...newBlock, reason: e.target.value })} className="border border-[#D9D3C7] px-2 py-1.5 text-xs" />
                      <input type="time" value={newBlock.startTime} onChange={(e) => setNewBlock({ ...newBlock, startTime: e.target.value })} className="border border-[#D9D3C7] px-2 py-1.5 text-xs" />
                      <input type="time" value={newBlock.endTime} onChange={(e) => setNewBlock({ ...newBlock, endTime: e.target.value })} className="border border-[#D9D3C7] px-2 py-1.5 text-xs" />
                      <button type="submit" className="col-span-2 bg-[#0E0E0D] text-[#FAF9F6] py-2 text-xs font-semibold">Block Time Range</button>
                    </form>
                    <ul className="divide-y divide-[#E3DED3] text-xs">
                      {data.blockedSlots.map((b) => (
                        <li key={b.id} className="py-2 flex justify-between items-center">
                          <span className="font-mono">{b.date} {b.startTime}–{b.endTime} ({b.reason})</span>
                          <button type="button" onClick={async () => { await apiFetch(`/api/admin/blocked-slots/${b.id}`, { method: 'DELETE' }); load(); }} className="text-red-700">Remove</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {section === 'payments' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#E3DED3] bg-white p-4">
                    <div className="text-[11px] text-[#625E57]">Gross Paid</div>
                    <div className="font-mono text-lg font-semibold text-[#1A1917] tabular-nums mt-0.5">
                      {formatNpr(data.stats.grossPaidRevenue)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E3DED3] bg-white p-4">
                    <div className="text-[11px] text-[#625E57]">Total Refunded</div>
                    <div className="font-mono text-lg font-semibold text-red-700 tabular-nums mt-0.5">
                      {formatNpr(data.stats.totalRefunded)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E3DED3] bg-white p-4">
                    <div className="text-[11px] text-[#625E57]">Net Verified Revenue</div>
                    <div className="font-mono text-lg font-semibold text-emerald-700 tabular-nums mt-0.5">
                      {formatNpr(data.stats.paidNetRevenue)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E3DED3] bg-white p-4">
                    <div className="text-[11px] text-[#625E57]">Open Unpaid / Pending</div>
                    <div className="font-mono text-lg font-semibold text-amber-700 tabular-nums mt-0.5">
                      {formatNpr(data.stats.unpaidAmountNpr)}
                    </div>
                  </div>
                </div>

                {data.dataAudit.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
                    <div className="font-semibold">Reconciliation Audit ({data.dataAudit.length})</div>
                    {data.dataAudit.map((issue) => (
                      <div key={issue.id}>
                        <span className="font-medium">{issue.reference}:</span> {issue.detail}
                      </div>
                    ))}
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-[#E3DED3] bg-white">
                  <table className="w-full text-left text-xs min-w-[720px]">
                    <thead className="border-b border-[#E3DED3] bg-[#EFECE4] text-[#625E57]">
                      <tr>
                        <th className="py-3 px-3">Booking Ref</th>
                        <th className="py-3 px-3">Customer</th>
                        <th className="py-3 px-3">Method</th>
                        <th className="py-3 px-3">Amount</th>
                        <th className="py-3 px-3">Refunded</th>
                        <th className="py-3 px-3">Net</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3DED3]">
                      {data.payments.length === 0 ? (
                        <tr><td colSpan={8} className="p-6 text-[#625E57]">No payments recorded yet.</td></tr>
                      ) : (
                        data.payments.map((p) => {
                          const net = p.status === 'paid' ? Math.max(0, p.amountNpr - (p.refundAmountNpr || 0)) : 0;
                          const hasStaleRefund = p.status === 'paid' && (p.refundAmountNpr || 0) > 0;
                          return (
                            <tr key={p.id} className="hover:bg-[#FAF9F6]">
                              <td className="py-3 px-3 font-mono">{p.appointmentReference}</td>
                              <td className="py-3 px-3">{p.customerName}</td>
                              <td className="py-3 px-3 uppercase">{p.method}</td>
                              <td className="py-3 px-3 font-mono tabular-nums">{formatNpr(p.amountNpr)}</td>
                              <td className="py-3 px-3 font-mono tabular-nums text-red-700">
                                {p.refundAmountNpr ? formatNpr(p.refundAmountNpr) : '—'}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                                {p.status === 'paid' ? formatNpr(net) : '—'}
                              </td>
                              <td className="py-3 px-3 capitalize">{p.status}</td>
                              <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                                {(p.status !== 'paid' || hasStaleRefund) && (
                                  <button
                                    type="button"
                                    onClick={() => updatePaymentStatus(p.appointmentId, 'paid')}
                                    className="text-emerald-700 font-semibold hover:underline"
                                  >
                                    {hasStaleRefund ? 'Clear Refund & Mark Paid' : 'Mark Paid'}
                                  </button>
                                )}
                                {p.status === 'paid' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await apiFetch('/api/admin/refunds', { method: 'POST', body: JSON.stringify({ paymentId: p.id, amountNpr: p.amountNpr, reason: 'Admin refund' }) });
                                      flash('Refund recorded.');
                                      load();
                                    }}
                                    className="text-red-700 font-semibold hover:underline"
                                  >
                                    Refund
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {section === 'reviews' && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError('');
                    setAddingReview(true);
                    try {
                      await apiFetch('/api/admin/reviews', {
                        method: 'POST',
                        body: JSON.stringify({
                          customerName: newReview.customerName,
                          barberName: newReview.barberName || data.barbers[0]?.name || 'Kamal Khatri',
                          rating: newReview.rating,
                          comment: newReview.comment,
                          approved: newReview.approved,
                          isTestimonial: newReview.approved,
                          imageDataUrl: newReview.imageDataUrl || undefined,
                        }),
                      });
                      setNewReview({
                        customerName: '',
                        barberName: data.barbers[0]?.name || '',
                        rating: 5,
                        comment: '',
                        approved: true,
                        imageDataUrl: '',
                        imageName: '',
                      });
                      flash(
                        newReview.approved
                          ? 'Review added and published on the website.'
                          : 'Review saved as hidden.'
                      );
                      onCatalogRefresh();
                      load();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Could not add review.');
                    } finally {
                      setAddingReview(false);
                    }
                  }}
                  className="border border-[#E3DED3] bg-white p-6 space-y-4"
                >
                  <div className="text-xs font-semibold text-[#625E57]">Add Customer Review & Photo</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      required
                      placeholder="Customer Name"
                      value={newReview.customerName}
                      onChange={(e) => setNewReview({ ...newReview, customerName: e.target.value })}
                      className="border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                    <select
                      value={newReview.barberName || data.barbers[0]?.name || ''}
                      onChange={(e) => setNewReview({ ...newReview, barberName: e.target.value })}
                      className="border border-[#D9D3C7] bg-white px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    >
                      {data.barbers.map((b) => (
                        <option key={b.id} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                    <select
                      value={newReview.rating}
                      onChange={(e) => setNewReview({ ...newReview, rating: Number(e.target.value) })}
                      className="border border-[#D9D3C7] bg-white px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    >
                      {[5, 4, 3, 2, 1].map((num) => (
                        <option key={num} value={num}>{num} Stars</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    required
                    rows={3}
                    placeholder="Write the customer review comment..."
                    value={newReview.comment}
                    onChange={(e) => setNewReview({ ...newReview, comment: e.target.value })}
                    className="w-full border border-[#D9D3C7] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#EFECE4]">
                    <div className="flex flex-wrap items-center gap-4 min-w-0">
                      <div className="flex items-center gap-3">
                        {newReview.imageDataUrl && (
                          <div className="relative h-14 w-16 shrink-0 overflow-hidden bg-[#EFECE4] border border-[#D9D3C7]">
                            <img
                              src={newReview.imageDataUrl}
                              alt="Review preview"
                              className="h-full w-full object-cover object-top"
                            />
                            <button
                              type="button"
                              aria-label="Remove selected review photo"
                              onClick={() => setNewReview({ ...newReview, imageDataUrl: '', imageName: '' })}
                              className="absolute top-0.5 right-0.5 bg-[#0E0E0D]/80 text-[#FAF9F6] p-0.5 hover:bg-red-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        <label className="inline-flex items-center gap-2 border border-dashed border-[#B5AE9E] bg-[#FAF9F6] px-4 py-2.5 text-xs text-[#1A1917] cursor-pointer hover:border-[#9E7C44] whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5 text-[#9E7C44] shrink-0" />
                          <span className="truncate max-w-[190px]">
                            {newReview.imageName || 'Upload Customer Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                                setError('Only JPEG, PNG, or WEBP photos are allowed.');
                                return;
                              }
                              if (file.size > 3 * 1024 * 1024) {
                                setError('Review photo must be smaller than 3 MB.');
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = () => {
                                if (typeof reader.result === 'string') {
                                  setError('');
                                  setNewReview((prev) => ({
                                    ...prev,
                                    imageDataUrl: reader.result as string,
                                    imageName: file.name,
                                  }));
                                }
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-[#1A1917] cursor-pointer whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={newReview.approved}
                          onChange={(e) => setNewReview({ ...newReview, approved: e.target.checked })}
                        />
                        Publish immediately on website
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={addingReview}
                      className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-2.5 text-xs font-semibold hover:bg-[#9E7C44] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {addingReview ? 'Saving...' : 'Add Review'}
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-[#E3DED3] border border-[#E3DED3] bg-white">
                  {data.reviews.length === 0 ? (
                    <div className="p-6 text-sm text-[#625E57]">No reviews yet. Add your first review above.</div>
                  ) : (
                    data.reviews.map((r) => (
                      <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          <div className="h-14 w-16 shrink-0 overflow-hidden bg-[#EFECE4] border border-[#E3DED3] flex items-center justify-center">
                            {r.photo ? (
                              <SafeImage
                                src={r.photo}
                                alt={r.customerName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <span className="font-display text-xl font-semibold text-[#9E7C44]">
                                {r.customerName.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-sm text-[#1A1917]">
                              {r.customerName} · {r.rating}★ · {r.barberName}
                              <span className="ml-2 text-xs font-normal text-[#9E7C44]">
                                {r.approved ? 'Live on website' : 'Hidden'}
                              </span>
                            </div>
                            <div className="text-xs text-[#625E57] mt-1">{r.comment}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <label
                            className={`inline-flex items-center gap-1.5 border border-[#D9D3C7] px-3 py-1.5 text-xs text-[#1A1917] hover:border-[#9E7C44] cursor-pointer whitespace-nowrap ${
                              uploadingReviewId === r.id ? 'opacity-60 pointer-events-none' : ''
                            }`}
                          >
                            <Upload className="h-3 w-3 text-[#9E7C44]" />
                            <span>
                              {uploadingReviewId === r.id ? 'Uploading...' : r.photo ? 'Change Photo' : 'Add Photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                                  setError('Only JPEG, PNG, or WEBP photos are allowed.');
                                  return;
                                }
                                if (file.size > 3 * 1024 * 1024) {
                                  setError('Review photo must be smaller than 3 MB.');
                                  return;
                                }
                                setError('');
                                setUploadingReviewId(r.id);
                                const reader = new FileReader();
                                reader.onload = async () => {
                                  try {
                                    if (typeof reader.result === 'string') {
                                      await apiFetch(`/api/admin/reviews/${r.id}`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({ imageDataUrl: reader.result }),
                                      });
                                      flash(`Updated photo for ${r.customerName}'s review.`);
                                      onCatalogRefresh();
                                      load();
                                    }
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : 'Photo upload failed.');
                                  } finally {
                                    setUploadingReviewId(null);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/reviews/${r.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ approved: !r.approved, isTestimonial: !r.approved }),
                              });
                              onCatalogRefresh();
                              load();
                            }}
                            className="inline-flex items-center gap-1 border border-[#D9D3C7] px-3 py-1.5 text-xs hover:border-[#9E7C44]"
                          >
                            <Check className="h-3 w-3" />
                            {r.approved ? 'Hide' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete review by ${r.customerName}`}
                            onClick={async () => {
                              await apiFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                              onCatalogRefresh();
                              load();
                            }}
                            className="text-red-700 p-1.5"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {section === 'gallery' && (
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch('/api/admin/gallery', { method: 'POST', body: JSON.stringify(newGallery) });
                    setNewGallery({ title: '', category: 'Shop', image: '/src/assets/images/hero_barbershop_1797772371169.jpg' });
                    flash('Gallery item added.');
                    onCatalogRefresh();
                    load();
                  }}
                  className="border border-[#E3DED3] bg-white p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
                >
                  <input required placeholder="Title" value={newGallery.title} onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <input placeholder="Category" value={newGallery.category} onChange={(e) => setNewGallery({ ...newGallery, category: e.target.value })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <input placeholder="Image URL" value={newGallery.image} onChange={(e) => setNewGallery({ ...newGallery, image: e.target.value })} className="border border-[#D9D3C7] px-3 py-2 text-sm" />
                  <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-4 py-2 text-xs font-semibold">Add Photo</button>
                </form>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {data.gallery.map((g) => (
                    <div key={g.id} className="border border-[#E3DED3] bg-white p-3 flex items-center justify-between text-xs">
                      <span className="truncate pr-2">{g.title}</span>
                      <button type="button" onClick={async () => { await apiFetch(`/api/admin/gallery/${g.id}`, { method: 'DELETE' }); onCatalogRefresh(); load(); }} className="text-red-700 shrink-0">Delete</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'messages' && (
              <div className="divide-y divide-[#E3DED3] border border-[#E3DED3] bg-white">
                {data.contactMessages.length === 0 ? (
                  <div className="p-6 text-sm text-[#625E57]">No contact messages received yet.</div>
                ) : (
                  data.contactMessages.map((m) => (
                    <div key={m.id} className="p-4 flex items-start justify-between gap-4">
                      <div>
                        <div className="font-medium text-sm">{m.name} ({m.email}) — {m.subject}</div>
                        <div className="text-xs text-[#625E57] mt-1">{m.message}</div>
                      </div>
                      {!m.read && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/messages/${m.id}/read`, { method: 'PATCH' });
                            load();
                          }}
                          className="text-xs text-[#9E7C44] font-semibold shrink-0"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {section === 'settings' && settingsDraft && (
              <form onSubmit={handleSaveSettings} className="border border-[#E3DED3] bg-white p-6 space-y-4 max-w-3xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Business Name</label>
                    <input value={settingsDraft.businessName} onChange={(e) => setSettingsDraft({ ...settingsDraft, businessName: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Contact Phone</label>
                    <input value={settingsDraft.phone} onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Business Email</label>
                    <input value={settingsDraft.email} onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Google Maps URL</label>
                    <input value={settingsDraft.mapsUrl} onChange={(e) => setSettingsDraft({ ...settingsDraft, mapsUrl: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">Location (EN)</label>
                    <input value={settingsDraft.location} onChange={(e) => setSettingsDraft({ ...settingsDraft, location: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">Hero Headline (EN)</label>
                    <input value={settingsDraft.tagline} onChange={(e) => setSettingsDraft({ ...settingsDraft, tagline: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">About Story (EN)</label>
                    <textarea rows={3} value={settingsDraft.aboutStory} onChange={(e) => setSettingsDraft({ ...settingsDraft, aboutStory: e.target.value })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Buffer Minutes</label>
                    <input type="number" value={settingsDraft.bufferMinutes} onChange={(e) => setSettingsDraft({ ...settingsDraft, bufferMinutes: Number(e.target.value) })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Slot Interval (min)</label>
                    <input type="number" value={settingsDraft.slotIntervalMinutes} onChange={(e) => setSettingsDraft({ ...settingsDraft, slotIntervalMinutes: Number(e.target.value) })} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                  </div>
                </div>
                <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-2.5 text-xs font-semibold hover:bg-[#9E7C44]">
                  Save Business Settings
                </button>
              </form>
            )}

            {section === 'audit' && (
              <div className="overflow-x-auto border border-[#E3DED3] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E3DED3] bg-[#EFECE4] text-[#625E57]">
                    <tr>
                      <th className="py-3 px-3">Time</th>
                      <th className="py-3 px-3">Actor</th>
                      <th className="py-3 px-3">Action</th>
                      <th className="py-3 px-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3DED3]">
                    {data.auditLogs.length === 0 ? (
                      <tr><td colSpan={4} className="p-6 text-[#625E57]">No audit events logged yet.</td></tr>
                    ) : (
                      data.auditLogs.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                          <td className="py-2.5 px-3">{l.actorEmail}</td>
                          <td className="py-2.5 px-3 font-mono">{l.action}</td>
                          <td className="py-2.5 px-3 text-[#625E57]">{l.details}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {section === 'security' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiFetch<{ user: PublicUser }>('/api/auth/change-password', {
                      method: 'POST',
                      body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
                    });
                    onUserUpdate(res.user);
                    setCurPass('');
                    setNewPass('');
                    flash('Admin password changed successfully.');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to change password.');
                  }
                }}
                className="border border-[#E3DED3] bg-white p-6 max-w-md space-y-4"
              >
                <h2 className="font-display text-2xl font-semibold">Change Admin Password</h2>
                <input type="password" required placeholder="Current Password" value={curPass} onChange={(e) => setCurPass(e.target.value)} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                <input type="password" required minLength={8} placeholder="New Password (8+ chars)" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full border border-[#D9D3C7] px-3 py-2 text-sm" />
                <button type="submit" className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-2.5 text-xs font-semibold">Update Password</button>
              </form>
            )}
          </>
        )}
        </main>
      </div>
    </div>
  );
}
