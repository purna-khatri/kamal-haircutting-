import { useEffect, useState } from 'react';
import { Menu, X, MapPin, Phone, Mail, Clock, Sun, Moon, Globe } from 'lucide-react';
import type { BusinessSettings, Language, PublicUser } from '../../shared/types';
import { TRANSLATIONS } from '../lib/i18n';
import { navigateTo, type AppRoute } from '../lib/router';

export type ThemeMode = 'light' | 'dark';

interface HeaderProps {
  route: AppRoute;
  lang: Language;
  setLang: (l: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  user: PublicUser | null;
  businessName: string;
}

export function SiteHeader({
  route,
  lang,
  setLang,
  theme,
  onToggleTheme,
  user,
  businessName,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryLinks: { label: string; to: AppRoute }[] = [
    { label: t.services, to: '/services' },
    { label: t.hairstyles, to: '/hairstyles' },
    { label: t.team, to: '/team' },
    { label: t.gallery, to: '/gallery' },
    { label: t.contact, to: '/contact' },
  ];

  const accountRoute: AppRoute = user
    ? user.role === 'admin' || user.role === 'super_admin'
      ? '/admin'
      : '/dashboard'
    : '/login';
  const accountLabel = user
    ? user.role === 'admin' || user.role === 'super_admin'
      ? t.admin
      : t.dashboard
    : t.login;

  const mobileLinks: { label: string; to: AppRoute }[] = [
    { label: t.home, to: '/' },
    { label: t.about, to: '/about' },
    { label: t.services, to: '/services' },
    { label: t.hairstyles, to: '/hairstyles' },
    { label: t.team, to: '/team' },
    { label: t.gallery, to: '/gallery' },
    { label: t.offers, to: '/offers' },
    { label: t.queue, to: '/queue' },
    { label: t.contact, to: '/contact' },
    { label: accountLabel, to: accountRoute },
  ];

  return (
    <header
      className={`site-header sticky top-0 z-40 border-b border-[#E3DED3] backdrop-blur-md no-print ${
        scrolled ? 'is-scrolled' : ''
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Circular emblem logo + crisp brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setMobileOpen(false);
            navigateTo('/');
          }}
          aria-label={businessName}
          className="inline-flex items-center gap-2.5 sm:gap-3 shrink-0 group focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
        >
          <span className="h-11 w-11 sm:h-12 sm:w-12 rounded-full overflow-hidden bg-[#0E0E0D] ring-2 ring-[#C9A45C] shadow-sm shrink-0 flex items-center justify-center transition-transform duration-200 group-hover:scale-[1.03]">
            <img
              src="/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png"
              alt={businessName}
              className="h-full w-full object-cover object-center scale-[1.12]"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg sm:text-[21px] font-bold tracking-[0.06em] text-[#1A1917] uppercase whitespace-nowrap">
              Kamal
            </span>
            <span className="mt-0.5 text-[9px] sm:text-[10px] font-semibold tracking-[0.2em] text-[#9E7C44] uppercase whitespace-nowrap">
              Hair Cutting
            </span>
          </span>
        </a>

        {/* Center: Main navigation */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary">
          {primaryLinks.map((item) => {
            const active = route === item.to;
            return (
              <a
                key={item.to}
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(item.to);
                }}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
                  active
                    ? 'text-[#1A1917] border-[#C9A45C]'
                    : 'text-[#625E57] border-transparent hover:text-[#1A1917] hover:border-[#E3DED3]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right: Language switcher, Theme toggle, Login, Book Now */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Desktop / Tablet Language Switcher */}
          <div
            className="hidden sm:inline-flex items-center border border-[#D9D3C7] bg-[#EFECE4] p-0.5 rounded-lg"
            role="group"
            aria-label={t.languageLabel}
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#0E0E0D] text-[#FAF9F6]'
                  : 'text-[#625E57] hover:text-[#1A1917]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('ne')}
              aria-pressed={lang === 'ne'}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === 'ne'
                  ? 'bg-[#0E0E0D] text-[#FAF9F6]'
                  : 'text-[#625E57] hover:text-[#1A1917]'
              }`}
            >
              नेपाली
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
            title={theme === 'dark' ? t.switchToLight : t.switchToDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D9D3C7] bg-[#EFECE4] text-[#1A1917] hover:border-[#C9A45C] transition-colors shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#C9A45C]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {/* Login / Account */}
          <a
            href={accountRoute}
            onClick={(e) => {
              e.preventDefault();
              navigateTo(accountRoute);
            }}
            className="hidden md:inline-block px-2 text-sm font-medium text-[#625E57] hover:text-[#1A1917] whitespace-nowrap shrink-0"
          >
            {accountLabel}
          </a>

          {/* Primary CTA: Book Now */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigateTo('/book');
            }}
            className="rounded-lg bg-[#0E0E0D] text-[#FAF9F6] px-3.5 sm:px-5 py-2.5 text-xs font-semibold tracking-wide hover:bg-[#9E7C44] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44]"
          >
            {t.bookNow}
          </button>

          {/* Mobile Hamburger */}
          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#1A1917] border border-[#D9D3C7] hover:border-[#C9A45C] shrink-0"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E3DED3] bg-[#FAF9F6] px-4 py-5 shadow-lg">
          <nav className="grid grid-cols-2 gap-2" aria-label="Mobile">
            {mobileLinks.map((item) => (
              <a
                key={item.to}
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  setMobileOpen(false);
                  navigateTo(item.to);
                }}
                className={`py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
                  route === item.to ? 'bg-[#EFECE4] text-[#1A1917]' : 'text-[#625E57] hover:bg-[#EFECE4]/50'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 pt-4 border-t border-[#E3DED3] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#9E7C44]" />
              <div className="inline-flex border border-[#D9D3C7] bg-[#EFECE4] p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setLang('en');
                    setMobileOpen(false);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md ${
                    lang === 'en' ? 'bg-[#0E0E0D] text-[#FAF9F6]' : 'text-[#625E57]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLang('ne');
                    setMobileOpen(false);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md ${
                    lang === 'ne' ? 'bg-[#0E0E0D] text-[#FAF9F6]' : 'text-[#625E57]'
                  }`}
                >
                  नेपाली
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 border border-[#D9D3C7] bg-[#EFECE4] px-3 py-1.5 text-xs font-semibold text-[#1A1917] rounded-lg"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-[#C9A45C]" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? t.lightMode : t.darkMode}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

interface FooterProps {
  settings: BusinessSettings;
  lang: Language;
}

export function SiteFooter({ settings, lang }: FooterProps) {
  const t = TRANSLATIONS[lang];
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    if (!legalModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [legalModal]);

  return (
    <>
      <footer className="bg-[#0B0B0B] text-[#EFECE4] border-t border-[#2A2824] no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-12 border-b border-[#2A2824]">
            <div className="md:col-span-4 space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full overflow-hidden bg-[#0E0E0D] ring-2 ring-[#C9A45C]/80 shrink-0 flex items-center justify-center">
                  <img
                    src="/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png"
                    alt={settings.businessName}
                    className="h-full w-full object-cover object-center scale-[1.12]"
                  />
                </div>
                <div className="leading-none">
                  <div className="font-display text-3xl font-bold tracking-[0.06em] text-[#FAF9F6] uppercase">
                    Kamal
                  </div>
                  <div className="mt-1 text-xs font-semibold tracking-[0.24em] text-[#C9A45C] uppercase">
                    Hair Cutting
                  </div>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-[#B8B2A6] max-w-sm">
                {lang === 'ne' ? settings.taglineNe : settings.tagline} —{' '}
                {lang === 'ne' ? settings.locationNe : settings.location}
              </p>
              <div className="flex items-center gap-4 pt-1 text-xs">
                <a
                  href={buildWhatsAppUrl(settings.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#25D366] hover:underline font-medium"
                >
                  WhatsApp
                </a>
                <span className="text-[#3A362F]" aria-hidden="true">·</span>
                <a
                  href={settings.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#C9A45C] hover:underline font-medium"
                >
                  Google Maps
                </a>
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <div className="text-xs font-semibold text-[#C9A45C]">{t.quickLinks}</div>
              <ul className="space-y-2 text-sm text-[#B8B2A6]">
                {([
                  ['/about', t.about],
                  ['/services', t.services],
                  ['/hairstyles', t.hairstyles],
                  ['/team', t.team],
                  ['/gallery', t.gallery],
                  ['/offers', t.offers],
                ] as [AppRoute, string][]).map(([to, label]) => (
                  <li key={to}>
                    <a
                      href={to}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(to);
                      }}
                      className="hover:text-[#FAF9F6] transition-colors"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <div className="text-xs font-semibold text-[#C9A45C]">{t.bookAppointment}</div>
              <ul className="space-y-2 text-sm text-[#B8B2A6]">
                <li>
                  <a href="/book" onClick={(e) => { e.preventDefault(); navigateTo('/book'); }} className="hover:text-[#FAF9F6]">
                    {t.bookNow}
                  </a>
                </li>
                <li>
                  <a href="/queue" onClick={(e) => { e.preventDefault(); navigateTo('/queue'); }} className="hover:text-[#FAF9F6]">
                    {t.queue}
                  </a>
                </li>
                <li>
                  <a href="/login" onClick={(e) => { e.preventDefault(); navigateTo('/login'); }} className="hover:text-[#FAF9F6]">
                    {t.login}
                  </a>
                </li>
                <li>
                  <a href="/kamal-hair-cutting/admin" onClick={(e) => { e.preventDefault(); navigateTo('/kamal-hair-cutting/admin'); }} className="hover:text-[#FAF9F6]">
                    {t.admin}
                  </a>
                </li>
                <li>
                  <a href="/contact" onClick={(e) => { e.preventDefault(); navigateTo('/contact'); }} className="hover:text-[#FAF9F6]">
                    {t.contact}
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3 text-sm text-[#B8B2A6]">
              <div className="text-xs font-semibold text-[#C9A45C]">{t.contact}</div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#C9A45C] mt-0.5 shrink-0" />
                <span>{lang === 'ne' ? settings.locationNe : settings.location}</span>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <Phone className="h-4 w-4 text-[#C9A45C] shrink-0" />
                <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="hover:text-[#FAF9F6] tabular-nums">
                  {settings.phone}
                </a>
                <span className="text-[#433F39]" aria-hidden="true">·</span>
                <a
                  href={buildWhatsAppUrl(settings.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#25D366] hover:underline whitespace-nowrap"
                >
                  WhatsApp
                </a>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#C9A45C] shrink-0" />
                <a href={`mailto:${settings.email}`} className="hover:text-[#FAF9F6]">
                  {settings.email}
                </a>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-[#C9A45C] mt-0.5 shrink-0" />
                <div>
                  <div>{t.sundayToFriday}: 8:30 AM – 7:30 PM</div>
                  <div className="text-[#C9A45C]">{t.saturdayClosed}</div>
                </div>
              </div>
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block pt-2 text-xs font-semibold text-[#C9A45C] border-b border-[#C9A45C]/50 hover:border-[#C9A45C]"
              >
                {t.openInMaps} →
              </a>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9C968A]">
            <div>
              © {new Date().getFullYear()} {settings.businessName}. {t.allRightsReserved}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-[#FAF9F6] transition-colors border-b border-transparent hover:border-[#C9A45C]"
              >
                {t.privacyPolicy}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-[#FAF9F6] transition-colors border-b border-transparent hover:border-[#C9A45C]"
              >
                {t.termsOfService}
              </button>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">
                {t.allTimesNote} {settings.timezone}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#E3DED3] bg-[#FAF9F6] p-6 sm:p-8 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E3DED3] pb-3">
              <h2 className="font-display text-3xl font-semibold text-[#1A1917]">
                {legalModal === 'privacy' ? t.privacyPolicy : t.termsOfService}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label={t.closeBtn}
                className="p-1.5 text-[#625E57] hover:text-[#1A1917] rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {legalModal === 'privacy' ? (
              <p className="text-sm leading-relaxed text-[#625E57]">
                {lang === 'ne'
                  ? 'कमल हेयर कटिङले तपाईंको नाम, फोन नम्बर, इमेल र अपोइन्टमेन्ट विवरणहरू बुकिङ व्यवस्थापन, लाइभ लाइन अद्यावधिक र ग्राहक सेवाको लागि मात्र प्रयोग गर्छ। तपाईंको व्यक्तिगत जानकारी कुनै तेस्रो पक्षसँग बिक्री वा साझेदारी गरिँदैन।'
                  : 'Kamal Hair Cutting collects only the name, phone number, email, and appointment preferences needed to manage bookings, live queue notifications, and receipts. Uploaded hairstyle reference images are stored securely for your barber and never shared publicly without consent.'}
              </p>
            ) : (
              <p className="text-sm leading-relaxed text-[#625E57]">
                {lang === 'ne'
                  ? 'कृपया आफ्नो अपोइन्टमेन्ट समयभन्दा १० मिनेट अगाडि सैलुनमा उपस्थित हुनुहोस्। शनिबार साप्ताहिक बिदा रहनेछ। अपोइन्टमेन्ट रद्द वा परिवर्तन गर्नुपरेमा समयभन्दा कम्तीमा २ घण्टा अगाडि जानकारी दिनुहोला।'
                  : 'Please arrive 10 minutes before your confirmed slot (Asia/Kathmandu time). Kamal Hair Cutting is closed every Saturday for our weekly holiday. Cancellations or reschedules should be submitted through your account or by calling +977 9829839069.'}
              </p>
            )}
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="bg-[#0E0E0D] text-[#FAF9F6] px-5 py-2.5 text-xs font-semibold hover:bg-[#9E7C44]"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const DEFAULT_WHATSAPP_MESSAGE = 'Hello, I am from Kamal Salon';

export function buildWhatsAppUrl(phone: string): string {
  const digits = (phone || '+977 9829839069').replace(/\D/g, '') || '9779829839069';
  return `https://wa.me/${digits}?text=${encodeURIComponent(DEFAULT_WHATSAPP_MESSAGE)}`;
}

export function WhatsAppButton({ phone }: { phone: string }) {
  const href = buildWhatsAppUrl(phone);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat on WhatsApp (${phone})`}
      title="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 no-print group flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-all duration-200 hover:scale-105 hover:bg-[#1EBE5D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E0E0D]"
    >
      <span className="pointer-events-none hidden sm:block absolute right-16 rounded-lg whitespace-nowrap bg-[#0E0E0D] text-[#FAF9F6] text-xs font-medium px-3 py-1.5 opacity-0 translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 shadow-md">
        WhatsApp Us
      </span>
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.24 8.24 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z" />
      </svg>
    </a>
  );
}
