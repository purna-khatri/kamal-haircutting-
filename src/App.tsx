import { useCallback, useEffect, useState } from 'react';
import type { Language, PublicBootstrapData, PublicUser, QueueSnapshot } from '../shared/types';
import { SiteFooter, SiteHeader, WhatsAppButton, type ThemeMode } from './components/Layout';
import { apiFetch, useRealtimeEvents } from './lib/api';
import { normalizeRoute, navigateTo, type AppRoute } from './lib/router';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  ContactPage,
  GalleryPage,
  HairstylesPage,
  OffersPage,
  ServicesPage,
  TeamPage,
} from './pages/PublicPages';
import { QueuePage } from './pages/QueuePage';
import { BookingPage } from './pages/BookingPage';
import { CustomerLoginPage, CustomerRegisterPage, ForgotPasswordPage } from './pages/AuthPages';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboard } from './pages/AdminDashboard';

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => normalizeRoute(window.location.pathname));
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('kamal-lang');
      return saved === 'ne' ? 'ne' : 'en';
    } catch {
      return 'en';
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const attr = document.documentElement.getAttribute('data-theme');
      if (attr === 'dark' || attr === 'light') return attr;
      const saved = localStorage.getItem('kamal-theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem('kamal-lang', next);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = next;
  }, []);
  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next;
      try {
        localStorage.setItem('kamal-theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  const [data, setData] = useState<PublicBootstrapData | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [bootError, setBootError] = useState('');
  const [slotVersion, setSlotVersion] = useState(0);
  const [syncKey, setSyncKey] = useState(0);

  // Pre-selected items when jumping from Hairstyles / Services / Team -> Book
  const [preHairstyleId, setPreHairstyleId] = useState<string | null>(null);
  const [preServiceId, setPreServiceId] = useState<string | null>(null);
  const [preBarberId, setPreBarberId] = useState<string | null>(null);

  useEffect(() => {
    const onPop = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await apiFetch<PublicBootstrapData>('/api/bootstrap');
      setData(res);
      setBootError('');
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to reach server.');
    }
  }, []);

  const loadSession = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: PublicUser | null }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
    loadSession();
  }, [loadBootstrap, loadSession]);

  // Real-time Server-Sent Events subscription
  const sseConnected = useRealtimeEvents((event, payload) => {
    if (event === 'queue:updated' && payload) {
      setData((prev) => (prev ? { ...prev, queue: payload as QueueSnapshot } : prev));
      setSyncKey((k) => k + 1);
    } else if (event === 'slot:changed') {
      setSlotVersion((v) => v + 1);
      setSyncKey((k) => k + 1);
    } else if (event === 'appointment:created' || event === 'appointment:updated' || event === 'payment:updated') {
      setSyncKey((k) => k + 1);
      setSlotVersion((v) => v + 1);
    } else if (event === 'catalog:updated' || event === 'settings:updated') {
      loadBootstrap();
    } else if (event === 'notification:created') {
      setSyncKey((k) => k + 1);
    }
  });

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] p-6 text-center">
        <div className="max-w-md space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1A1917]">Kamal Hair Cutting</h1>
          <p className="text-sm text-[#625E57]">{bootError}</p>
          <button
            type="button"
            onClick={loadBootstrap}
            className="bg-[#0E0E0D] text-[#FAF9F6] px-5 py-2.5 text-xs font-semibold"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6]">
        <div className="font-display text-2xl text-[#625E57]">Loading Kamal Hair Cutting…</div>
      </div>
    );
  }

  const isAdmin = user && (user.role === 'admin' || user.role === 'super_admin');

  // Dedicated full-screen Admin Portal (login + workspace)
  if (route === '/admin') {
    return isAdmin ? (
      <AdminDashboard
        user={user}
        syncKey={syncKey}
        onUserUpdate={setUser}
        onCatalogRefresh={loadBootstrap}
      />
    ) : (
      <AdminLoginPage
        onSuccess={(u) => {
          setUser(u);
          navigateTo('/admin');
        }}
      />
    );
  }

  return (
    <div className="public-theme min-h-screen flex flex-col">
      <SiteHeader
        route={route}
        lang={lang}
        setLang={setLang}
        theme={theme}
        onToggleTheme={toggleTheme}
        user={user}
        businessName={data.settings.businessName}
      />

      <main className="flex-1">
        {route === '/' && (
          <HomePage
            data={data}
            lang={lang}
            onSelectHairstyle={(id) => setPreHairstyleId(id)}
            onSelectService={(id) => setPreServiceId(id)}
            onSelectBarber={(id) => setPreBarberId(id)}
          />
        )}
        {route === '/about' && <AboutPage data={data} lang={lang} />}
        {route === '/services' && (
          <ServicesPage
            data={data}
            lang={lang}
            onSelectService={(id) => setPreServiceId(id)}
          />
        )}
        {route === '/hairstyles' && (
          <HairstylesPage
            data={data}
            lang={lang}
            onSelectHairstyle={(id) => setPreHairstyleId(id)}
          />
        )}
        {route === '/team' && (
          <TeamPage
            data={data}
            lang={lang}
            onSelectBarber={(id) => setPreBarberId(id)}
          />
        )}
        {route === '/gallery' && <GalleryPage data={data} lang={lang} />}
        {route === '/offers' && <OffersPage data={data} lang={lang} />}
        {route === '/contact' && <ContactPage data={data} lang={lang} />}
        {route === '/queue' && <QueuePage queue={data.queue} connected={sseConnected} lang={lang} />}
        {route === '/book' && (
          <BookingPage
            data={data}
            lang={lang}
            user={user}
            initialHairstyleId={preHairstyleId}
            initialServiceId={preServiceId}
            initialBarberId={preBarberId}
            slotVersion={slotVersion}
            onBookingComplete={() => {
              setSyncKey((k) => k + 1);
              setSlotVersion((v) => v + 1);
              loadBootstrap();
            }}
          />
        )}
        {route === '/login' && (
          <CustomerLoginPage integrations={data.integrations} lang={lang} onAuthSuccess={setUser} />
        )}
        {route === '/register' && <CustomerRegisterPage lang={lang} onAuthSuccess={setUser} />}
        {route === '/forgot-password' && <ForgotPasswordPage lang={lang} />}
        {route === '/dashboard' &&
          (user ? (
            <CustomerDashboard
              user={user}
              barbers={data.barbers}
              settings={data.settings}
              lang={lang}
              syncKey={syncKey}
              onUserUpdate={setUser}
            />
          ) : (
            <CustomerLoginPage
              integrations={data.integrations}
              lang={lang}
              onAuthSuccess={(u) => {
                setUser(u);
                navigateTo('/dashboard');
              }}
            />
          ))}
      </main>

      <SiteFooter settings={data.settings} lang={lang} />
      <WhatsAppButton phone={data.settings.phone} />
    </div>
  );
}
