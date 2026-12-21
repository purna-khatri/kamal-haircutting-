import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import heroBarbershop from '../assets/images/hero_barbershop_1797772371169.jpg';
import type { IntegrationStatus, Language, PublicUser } from '../../shared/types';
import { apiFetch, setAuthToken } from '../lib/api';
import { TRANSLATIONS, type Translations } from '../lib/i18n';
import { navigateTo } from '../lib/router';

interface AuthProps {
  integrations: IntegrationStatus;
  lang: Language;
  onAuthSuccess: (user: PublicUser) => void;
}

const GOOGLE_ERROR_MESSAGES: Record<string, { en: string; ne: string }> = {
  google_oauth_failed: {
    en: 'Google sign-in could not be completed. Please try again.',
    ne: 'गुगल साइन इन पूरा हुन सकेन। कृपया फेरि प्रयास गर्नुहोस्।',
  },
  google_token_error: {
    en: 'Google could not verify this sign-in. Please try again or use email and password.',
    ne: 'गुगलले यो साइन इन प्रमाणित गर्न सकेन। फेरि प्रयास गर्नुहोस् वा इमेल र पासवर्ड प्रयोग गर्नुहोस्।',
  },
  google_email_unverified: {
    en: 'Please verify your Google email address before signing in.',
    ne: 'साइन इन गर्नु अघि आफ्नो गुगल इमेल ठेगाना प्रमाणित गर्नुहोस्।',
  },
  google_network_error: {
    en: 'A network error interrupted Google sign-in. Please try again.',
    ne: 'नेटवर्क त्रुटिका कारण गुगल साइन इन रोकियो। कृपया फेरि प्रयास गर्नुहोस्।',
  },
};

function getGoogleSignInError(lang: Language): string {
  const code = new URLSearchParams(window.location.search).get('error') || '';
  const message = GOOGLE_ERROR_MESSAGES[code];
  return message ? (lang === 'ne' ? message.ne : message.en) : '';
}

interface AuthShellProps {
  t: Translations;
  eyebrow?: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

interface AuthFieldProps {
  id: string;
  label: string;
  icon: LucideIcon;
  children: ReactNode;
}

function AuthField({ id, label, icon: Icon, children }: AuthFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-[#1A1917]">
        {label}
      </label>
      <div className="relative mt-2">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8980]" />
        {children}
      </div>
    </div>
  );
}

function AuthShell({ t, eyebrow, title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#FAF9F6] lg:flex">
      {/* Brand experience panel */}
      <section className="relative hidden min-h-[720px] w-[46%] shrink-0 overflow-hidden bg-[#0B0B0B] lg:flex" aria-label="Kamal Hair Cutting experience">
        <img
          src={heroBarbershop}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0B0B]/85 via-[#0B0B0B]/55 to-[#0B0B0B]/95" />
        <div className="absolute -left-24 top-24 h-72 w-72 rounded-full border border-[#C9A45C]/20" aria-hidden="true" />
        <div className="absolute -right-16 bottom-20 h-56 w-56 rounded-full border border-[#C9A45C]/15" aria-hidden="true" />

        <div className="relative z-10 flex w-full flex-col justify-between p-10 xl:p-14">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#0E0E0D] ring-2 ring-[#C9A45C]">
              <img
                src="/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png"
                alt=""
                className="h-full w-full scale-[1.12] object-cover"
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold uppercase tracking-[0.08em] text-[#F5F2EB]">Kamal</span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#C9A45C]">Hair Cutting</span>
            </span>
          </div>

          <div className="max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A45C]/35 bg-[#C9A45C]/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFBD78]">
              <Sparkles className="h-3 w-3" />
              {t.customerPortal}
            </span>
            <h2 className="mt-6 font-display text-4xl font-semibold leading-[1.08] text-[#F5F2EB] xl:text-5xl">
              {t.authVisualTitle}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#B8B1A5]">{t.authVisualText}</p>
            <ul className="mt-8 space-y-3">
              {[t.bookAppointment, t.liveShopQueue, t.onlinePayments].map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm text-[#E8E3D9]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C9A45C]/15 text-[#DFBD78]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2.5 border-t border-white/10 pt-6 text-xs text-[#B8B1A5]">
            <MapPin className="h-4 w-4 shrink-0 text-[#C9A45C]" />
            <span>Sanibheri–Simli, Rukum West, Nepal</span>
          </div>
        </div>
      </section>

      {/* Form panel */}
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:px-12 lg:py-16">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#0E0E0D] ring-2 ring-[#C9A45C]">
              <img
                src="/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png"
                alt=""
                className="h-full w-full scale-[1.12] object-cover"
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold uppercase tracking-[0.08em] text-[#1A1917]">Kamal</span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#9E7C44]">Hair Cutting</span>
            </span>
          </div>

          <div className="rounded-2xl border border-[#E3DED3] bg-white p-6 shadow-[0_24px_70px_rgba(17,17,17,0.07)] sm:p-9">
            <div className="flex items-center gap-3">
              <span className="h-0.5 w-9 rounded-full bg-[#9E7C44]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9E7C44]">
                {eyebrow ?? t.customerPortal}
              </span>
            </div>
            <h1 className="mt-4 font-display text-4xl font-semibold text-[#1A1917]">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#625E57]">{subtitle}</p>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E3DED3] bg-[#F5F1E8] px-3.5 py-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C44]" />
              <p className="text-[11px] leading-relaxed text-[#625E57]">{t.authSecureNote}</p>
            </div>

            {children}
          </div>
        </div>
      </section>
    </div>
  );
}

export function CustomerLoginPage({ integrations, lang, onAuthSuccess }: AuthProps) {
  const t = TRANSLATIONS[lang];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => getGoogleSignInError(lang));

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('error')) return;
    url.searchParams.delete('error');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: PublicUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, rememberMe }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
      navigateTo(res.user.role === 'admin' || res.user.role === 'super_admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    window.location.href = '/api/auth/google';
  };

  return (
    <AuthShell t={t} title={t.signIn} subtitle={t.signInSubtitle}>
      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <AuthField id="login-email" label={t.emailAddress} icon={Mail}>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-4 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
        </AuthField>

        <AuthField id="login-password" label={t.password} icon={LockKeyhole}>
          <input
            id="login-password"
            type={showPass ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-11 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
          <button
            type="button"
            aria-label={showPass ? 'Hide password' : 'Show password'}
            onClick={() => setShowPass((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#8E8980] transition-colors hover:bg-[#EFECE4] hover:text-[#1A1917] focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
          >
            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </AuthField>

        <div className="flex items-center justify-between gap-3 text-xs">
          <label htmlFor="remember-me" className="inline-flex cursor-pointer items-center gap-2.5 text-[#625E57]">
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9D3C7] accent-[#9E7C44]"
            />
            {t.rememberMe}
          </label>
          <button
            type="button"
            onClick={() => navigateTo('/forgot-password')}
            className="font-semibold text-[#9E7C44] transition-colors hover:text-[#1A1917] hover:underline focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
          >
            {t.forgotPassword}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0E0E0D] text-sm font-semibold text-[#FAF9F6] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#9E7C44] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44] disabled:translate-y-0 disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {t.signingIn}
            </>
          ) : (
            <>
              {t.signIn}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </form>

      {integrations.googleOAuthConfigured && (
        <>
          <div className="my-6 flex items-center gap-3 text-[11px] text-[#8E8980]">
            <span className="h-px flex-1 bg-[#E3DED3]" />
            <span className="uppercase tracking-wider">{t.orLabel}</span>
            <span className="h-px flex-1 bg-[#E3DED3]" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#D9D3C7] bg-white px-4 text-sm font-semibold text-[#1A1917] transition-colors hover:border-[#9E7C44] hover:bg-[#F5F1E8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
              <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84c.87-2.6 3.3-4.51 6.16-4.51Z" />
            </svg>
            {t.continueWithGoogle}
          </button>
        </>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 border-t border-[#E3DED3] pt-6 text-center text-xs text-[#625E57]">
        <span>{t.newToShop}</span>
        <button
          type="button"
          onClick={() => navigateTo('/register')}
          className="inline-flex items-center gap-1 font-semibold text-[#1A1917] underline decoration-[#9E7C44] decoration-2 underline-offset-4 transition-colors hover:text-[#9E7C44] focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
        >
          {t.createAccount}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </AuthShell>
  );
}

export function CustomerRegisterPage({ lang, onAuthSuccess }: { lang: Language; onAuthSuccess: (user: PublicUser) => void }) {
  const t = TRANSLATIONS[lang];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: PublicUser; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password, rememberMe: true }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
      navigateTo('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell t={t} eyebrow={t.newCustomer} title={t.createAccount} subtitle={t.registerSubtitle}>
      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <AuthField id="register-name" label={t.fullName} icon={UserRound}>
          <input
            id="register-name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-4 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
        </AuthField>

        <AuthField id="register-email" label={t.emailAddress} icon={Mail}>
          <input
            id="register-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-4 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
        </AuthField>

        <AuthField id="register-phone" label={t.phoneNumber} icon={Phone}>
          <input
            id="register-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+977 98..."
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-4 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
        </AuthField>

        <AuthField id="register-password" label={`${t.password} (6+)`} icon={LockKeyhole}>
          <input
            id="register-password"
            type={showPass ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-11 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
          <button
            type="button"
            aria-label={showPass ? 'Hide password' : 'Show password'}
            onClick={() => setShowPass((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#8E8980] transition-colors hover:bg-[#EFECE4] hover:text-[#1A1917] focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
          >
            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </AuthField>

        <button
          type="submit"
          disabled={loading}
          className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0E0E0D] text-sm font-semibold text-[#FAF9F6] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#9E7C44] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44] disabled:translate-y-0 disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {t.creatingAccount}
            </>
          ) : (
            <>
              {t.createAccount}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </form>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 border-t border-[#E3DED3] pt-6 text-center text-xs text-[#625E57]">
        <span>{t.alreadyRegistered}</span>
        <button
          type="button"
          onClick={() => navigateTo('/login')}
          className="inline-flex items-center gap-1 font-semibold text-[#1A1917] underline decoration-[#9E7C44] decoration-2 underline-offset-4 transition-colors hover:text-[#9E7C44] focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
        >
          {t.signIn}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </AuthShell>
  );
}

export function ForgotPasswordPage({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMsg(res.message);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell t={t} eyebrow={t.accountRecovery} title={t.forgotPassword} subtitle={t.forgotSubtitle}>
      {msg && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#9E7C44]/40 bg-[#F5F1E8] px-3.5 py-3 text-[11px] leading-relaxed text-[#625E57]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C44]" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800">
          {err}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <AuthField id="forgot-email" label={t.emailAddress} icon={Mail}>
          <input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-4 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
          />
        </AuthField>

        <button
          type="submit"
          disabled={loading}
          className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0E0E0D] text-sm font-semibold text-[#FAF9F6] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#9E7C44] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44] disabled:translate-y-0 disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {t.requestResetLink}
            </>
          ) : (
            <>
              {t.requestResetLink}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </form>

      <div className="mt-7 border-t border-[#E3DED3] pt-6 text-center">
        <button
          type="button"
          onClick={() => navigateTo('/login')}
          className="text-xs font-semibold text-[#625E57] transition-colors hover:text-[#9E7C44] hover:underline focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
        >
          {t.backToSignIn}
        </button>
      </div>
    </AuthShell>
  );
}
