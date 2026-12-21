import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  ListOrdered,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { PublicUser } from '../../shared/types';
import { apiFetch, setAuthToken } from '../lib/api';
import { navigateTo } from '../lib/router';

interface AdminLoginProps {
  onSuccess: (user: PublicUser) => void;
}

interface AdminFieldProps {
  id: string;
  label: string;
  icon: LucideIcon;
  children: ReactNode;
}

function AdminField({ id, label, icon: Icon, children }: AdminFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-[#1A1917]">
        {label}
      </label>
      <div className="relative mt-2">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#625E57]" />
        {children}
      </div>
    </div>
  );
}

export function AdminLoginPage({ onSuccess }: AdminLoginProps) {
  const [setupStatus, setSetupStatus] = useState<{
    adminClaimed: boolean;
    envPasscodeSet: boolean;
    adminEmail: string;
  } | null>(null);
  const [email, setEmail] = useState('kamalhair12@gmail.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ adminClaimed: boolean; envPasscodeSet: boolean; adminEmail: string }>('/api/auth/admin/setup-status')
      .then((res) => {
        setSetupStatus(res);
        setEmail(res.adminEmail);
      })
      .catch(() => {});
  }, []);

  const needsInitialClaim = setupStatus && !setupStatus.adminClaimed && !setupStatus.envPasscodeSet;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (needsInitialClaim) {
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        const res = await apiFetch<{ user: PublicUser; token: string }>('/api/auth/admin/claim', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await apiFetch<{ user: PublicUser; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, rememberMe: true, adminOnly: true }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-theme min-h-screen bg-[#FAF9F6] lg:flex">
      {/* Secure operations panel */}
      <section className="relative hidden min-h-screen w-[46%] shrink-0 overflow-hidden bg-[#0E0E0D] lg:flex" aria-label="Administration portal">
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #C9A45C 1px, transparent 1px), linear-gradient(to bottom, #C9A45C 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
          aria-hidden="true"
        />
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#C9A45C]/10 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-[#C9A45C]/10 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 flex w-full flex-col justify-between p-10 text-[#FAF9F6] xl:p-14">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#0B0B0B] ring-2 ring-[#C9A45C]">
              <img
                src="/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png"
                alt=""
                className="h-full w-full scale-[1.12] object-cover"
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold uppercase tracking-[0.08em]">Kamal</span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#C9A45C]">Hair Cutting</span>
            </span>
          </div>

          <div className="max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A45C]/35 bg-[#C9A45C]/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFBD78]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Restricted Access
            </span>
            <h2 className="mt-6 font-display text-4xl font-semibold leading-[1.08] xl:text-5xl">
              Shop operations, beautifully organized.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#B8B2A6]">
              One secure workspace for appointments, the live queue, barbers, payments, and daily performance.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                { icon: Calendar, label: 'Appointments & calendar' },
                { icon: ListOrdered, label: 'Live queue management' },
                { icon: CreditCard, label: 'Payments & reports' },
              ].map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 text-sm text-[#E8E3D9]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C9A45C]/15 text-[#DFBD78]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <Icon className="h-4 w-4 text-[#C9A45C]" />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2.5 border-t border-white/10 pt-6 text-xs text-[#B8B2A6]">
            <MapPin className="h-4 w-4 shrink-0 text-[#C9A45C]" />
            <span>Sanibheri–Simli, Rukum West, Nepal</span>
          </div>
        </div>
      </section>

      {/* Admin sign-in form */}
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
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
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#C9A45C]/15 text-[#9E7C44]">
                <LockKeyhole className="h-4 w-4" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9E7C44]">
                {needsInitialClaim ? 'One-Time Super Admin Setup' : 'Administration Portal'}
              </span>
            </div>
            <h1 className="mt-4 font-display text-4xl font-semibold text-[#1A1917]">
              {needsInitialClaim ? 'Claim Admin Access' : 'Admin Sign In'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#625E57]">
              {needsInitialClaim
                ? 'No Super Admin password has been configured yet. Set the initial password securely for Kamal Hair Cutting.'
                : 'Restricted portal for shop management and live operations.'}
            </p>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E3DED3] bg-[#F5F1E8] px-3.5 py-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C44]" />
              <p className="text-[11px] leading-relaxed text-[#625E57]">
                Authorized staff only. Every sign-in is secured and logged.
              </p>
            </div>

            {error && (
              <div role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <AdminField id="admin-email" label="Admin Email" icon={Mail}>
                <input
                  id="admin-email"
                  type="email"
                  required
                  readOnly={Boolean(needsInitialClaim)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`h-12 w-full rounded-xl border border-[#D9D3C7] pl-11 pr-4 text-sm transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10 ${
                    needsInitialClaim ? 'bg-[#F5F1E8] text-[#625E57]' : 'bg-white text-[#1A1917]'
                  }`}
                />
              </AdminField>

              <AdminField
                id="admin-password"
                label={needsInitialClaim ? 'Create Strong Password (8+ characters)' : 'Password'}
                icon={LockKeyhole}
              >
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={needsInitialClaim ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-11 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#625E57] transition-colors hover:bg-[#EFECE4] hover:text-[#1A1917] focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </AdminField>

              {needsInitialClaim && (
                <AdminField id="admin-confirm" label="Confirm Password" icon={ShieldCheck}>
                  <input
                    id="admin-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-12 w-full rounded-xl border border-[#D9D3C7] bg-white pl-11 pr-11 text-sm text-[#1A1917] transition-colors focus:border-[#9E7C44] focus:outline-none focus:ring-4 focus:ring-[#9E7C44]/10"
                  />
                  <button
                    type="button"
                    aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'}
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#625E57] transition-colors hover:bg-[#EFECE4] hover:text-[#1A1917] focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </AdminField>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] text-xs font-semibold text-[#0E0E0D] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#DFBD78] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44] disabled:translate-y-0 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    {needsInitialClaim ? 'Securing Access...' : 'Verifying Access...'}
                  </>
                ) : (
                  <>
                    {needsInitialClaim ? 'Save & Enter Dashboard' : 'Sign In to Dashboard'}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#625E57] transition-colors hover:text-[#9E7C44] hover:underline focus-visible:outline-2 focus-visible:outline-[#9E7C44]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to website
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
