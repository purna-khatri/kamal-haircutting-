import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Upload, MapPin, Calendar as CalIcon } from 'lucide-react';
import type {
  Appointment,
  Language,
  PaymentMethod,
  PublicBootstrapData,
  PublicUser,
  TimeSlot,
} from '../../shared/types';
import { BarberPhoto, SafeImage } from '../components/SafeImage';
import { apiFetch } from '../lib/api';
import { TRANSLATIONS, formatNpr } from '../lib/i18n';
import {
  formatDisplayDate,
  formatTime12h,
  getCountdownParts,
  getKathmanduTodayIso,
  isSaturdayIso,
} from '../lib/kathmandu';
import { navigateTo } from '../lib/router';

interface BookingPageProps {
  data: PublicBootstrapData;
  lang: Language;
  user: PublicUser | null;
  initialHairstyleId: string | null;
  initialServiceId: string | null;
  initialBarberId: string | null;
  slotVersion: number;
  onBookingComplete: (appt: Appointment) => void;
}

const STEP_LABELS = [
  'Hairstyle',
  'Services',
  'Barber',
  'Date',
  'Availability',
  'Time Slot',
  'Review',
  'Payment',
  'Confirm',
];

function CountdownBlock({ date, time }: { date: string; time: string }) {
  const [parts, setParts] = useState(() => getCountdownParts(date, time));
  useEffect(() => {
    const id = window.setInterval(() => setParts(getCountdownParts(date, time)), 1000);
    return () => window.clearInterval(id);
  }, [date, time]);
  if (parts.passed) {
    return <div className="text-sm text-[#C9A96E]">Your appointment time has arrived.</div>;
  }
  return (
    <div className="grid grid-cols-4 gap-3 text-center">
      {[
        ['Days', parts.days],
        ['Hours', parts.hours],
        ['Minutes', parts.minutes],
        ['Seconds', parts.seconds],
      ].map(([label, val]) => (
        <div key={label as string} className="border border-[#34312C] bg-[#181715] py-3 px-2">
          <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#C9A96E] tabular-nums">
            {String(val).padStart(2, '0')}
          </div>
          <div className="text-[11px] text-[#B8B2A6] mt-1">{label}</div>
        </div>
      ))}
    </div>
  );
}

export function BookingPage({
  data,
  lang,
  user,
  initialHairstyleId,
  initialServiceId,
  initialBarberId,
  slotVersion,
  onBookingComplete,
}: BookingPageProps) {
  const t = TRANSLATIONS[lang];
  const activeHairstyles = data.hairstyles.filter((h) => h.active);
  const activeServices = data.services.filter((s) => s.active);
  const activeBarbers = data.barbers.filter((b) => b.active);

  const [step, setStep] = useState(1);
  const [hairstyleId, setHairstyleId] = useState<string>(initialHairstyleId || activeHairstyles[0]?.id || '');
  const [referenceImageDataUrl, setReferenceImageDataUrl] = useState<string>('');
  const [referenceImageName, setReferenceImageName] = useState<string>('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    initialServiceId ? [initialServiceId] : activeServices[0] ? [activeServices[0].id] : []
  );
  const [barberId, setBarberId] = useState<string>(initialBarberId || 'any');
  const [date, setDate] = useState<string>(() => {
    const today = getKathmanduTodayIso();
    if (isSaturdayIso(today)) {
      const d = new Date(`${today}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1);
      return d.toISOString().slice(0, 10);
    }
    return today;
  });
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [isClosed, setIsClosed] = useState(false);
  const [closedReason, setClosedReason] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountNpr: number; title: string } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<{
    appointment: Appointment;
    gatewayConfigured: boolean;
  } | null>(null);

  const selectedServices = activeServices.filter((s) => selectedServiceIds.includes(s.id));
  const selectedHairstyle = activeHairstyles.find((h) => h.id === hairstyleId);
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0) || 30;
  const subtotalNpr = selectedServices.reduce((sum, s) => sum + s.priceNpr, 0);
  const discountNpr = appliedCoupon ? appliedCoupon.discountNpr : 0;
  const totalPriceNpr = Math.max(0, subtotalNpr - discountNpr);

  const fetchSlots = useCallback(async () => {
    if (!date) return;
    setLoadingSlots(true);
    try {
      const res = await apiFetch<{
        isClosed: boolean;
        closedReason?: string;
        slots: TimeSlot[];
      }>(
        `/api/availability?date=${encodeURIComponent(date)}&barberId=${encodeURIComponent(barberId)}&duration=${totalDuration}`
      );
      setIsClosed(res.isClosed);
      setClosedReason(res.closedReason || '');
      setSlots(res.slots);
      if (selectedTime) {
        const stillOpen = res.slots.find((s) => s.time === selectedTime && s.available);
        if (!stillOpen) setSelectedTime('');
      }
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [date, barberId, totalDuration, selectedTime]);

  useEffect(() => {
    if (step >= 4 && step <= 8 && !confirmed) {
      fetchSlots();
    }
  }, [date, barberId, totalDuration, slotVersion, step, confirmed, fetchSlots]);

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setAppliedCoupon(null);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Reference image must be smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceImageDataUrl(reader.result);
        setReferenceImageName(file.name);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) return;
    try {
      const res = await apiFetch<{ valid: boolean; code: string; title: string; discountNpr: number }>(
        '/api/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code: couponInput.trim(), subtotalNpr }),
        }
      );
      setAppliedCoupon({ code: res.code, discountNpr: res.discountNpr, title: res.title });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Coupon could not be applied.');
    }
  };

  const handleConfirmBooking = async () => {
    if (!user) {
      navigateTo('/login');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ appointment: Appointment; paymentGatewayConfigured: boolean }>(
        '/api/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            hairstyleId: hairstyleId || null,
            serviceIds: selectedServiceIds,
            barberId,
            date,
            startTime: selectedTime,
            specialInstructions,
            referenceImageDataUrl: referenceImageDataUrl || undefined,
            couponCode: appliedCoupon?.code || '',
            paymentMethod,
            customerPhone: customerPhone || user.phone,
          }),
        }
      );
      setConfirmed({
        appointment: res.appointment,
        gatewayConfigured: res.paymentGatewayConfigured,
      });
      setStep(9);
      onBookingComplete(res.appointment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed. Please choose another slot.');
      fetchSlots();
    } finally {
      setSubmitting(false);
    }
  };

  const canAdvance = (): boolean => {
    if (step === 2) return selectedServiceIds.length > 0;
    if (step === 4) return Boolean(date) && !isClosed;
    if (step === 6) return Boolean(selectedTime);
    return true;
  };

  const nextStep = () => {
    setError('');
    if (!canAdvance()) return;
    if (step === 4) {
      setStep(5);
      return;
    }
    setStep((s) => Math.min(9, s + 1));
  };

  const selectedSlotObj = slots.find((s) => s.time === selectedTime);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="mb-8 pb-6 border-b border-[#E3DED3] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#9E7C44] mb-1">Online Appointment</div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1A1917]">
            {t.bookAppointment}
          </h1>
        </div>
        <div className="text-xs font-mono text-[#625E57] tabular-nums">
          Step {step} of 9 · {STEP_LABELS[step - 1]}
        </div>
      </div>

      {/* Stepper Bar */}
      <div className="mb-10 overflow-x-auto pb-2">
        <div className="flex items-center min-w-[680px] gap-1">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step || Boolean(confirmed);
            return (
              <button
                key={label}
                type="button"
                disabled={Boolean(confirmed) || num > step}
                onClick={() => { if (!confirmed && num < step) setStep(num); }}
                className={`flex-1 py-2 px-1 text-[11px] font-medium border-b-2 text-left transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0E0E0D] text-[#1A1917]'
                    : done
                    ? 'border-[#9E7C44] text-[#9E7C44]'
                    : 'border-[#E3DED3] text-[#8E8980]'
                }`}
              >
                <span className="font-mono mr-1">{num}.</span>
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mb-6 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {/* Confirmation Screen (Step 9) */}
      {step === 9 && confirmed ? (
        <div className="bg-[#0E0E0D] text-[#FAF9F6] p-8 sm:p-12 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-[#2A2825]">
            <div>
              <div className="text-xs font-semibold text-[#C9A96E] mb-2">
                {confirmed.appointment.paymentMethod === 'cash' ? 'Booking Confirmed' : 'Slot Reserved — Payment Pending'}
              </div>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#FAF9F6]">
                {confirmed.appointment.reference}
              </h2>
              <p className="mt-2 text-sm text-[#C9C3B8]">
                Queue Number #{String(confirmed.appointment.queueNumber || 1).padStart(2, '0')} · {formatDisplayDate(confirmed.appointment.date)} at {formatTime12h(confirmed.appointment.startTime)}
              </p>
            </div>
            <div className="text-left md:text-right">
              <div className="text-xs text-[#B8B2A6]">Total Payable</div>
              <div className="font-mono text-2xl font-semibold text-[#C9A96E] tabular-nums">
                {formatNpr(confirmed.appointment.totalPriceNpr)}
              </div>
              <div className="text-xs text-[#B8B2A6] mt-1">
                {confirmed.appointment.paymentMethod.toUpperCase()} · {confirmed.appointment.paymentStatus}
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#C9A96E] mb-3">Your Appointment Starts In (Asia/Kathmandu)</div>
            <CountdownBlock date={confirmed.appointment.date} time={confirmed.appointment.startTime} />
          </div>

          {!confirmed.gatewayConfigured && confirmed.appointment.paymentMethod !== 'cash' && (
            <div className="border border-[#C9A96E]/50 bg-[#1B1916] p-4 text-sm text-[#EFECE4]">
              {confirmed.appointment.paymentMethod.toUpperCase()} sandbox credentials are not configured in this environment yet. Your slot is reserved — please pay at the shop counter or add gateway keys in environment settings.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm border-t border-[#2A2825] pt-6">
            <div>
              <div className="text-xs text-[#9C968A]">Hairstyle</div>
              <div className="mt-1 text-[#FAF9F6]">{confirmed.appointment.hairstyleName}</div>
            </div>
            <div>
              <div className="text-xs text-[#9C968A]">Barber</div>
              <div className="mt-1 text-[#FAF9F6]">{confirmed.appointment.barberName}</div>
            </div>
            <div>
              <div className="text-xs text-[#9C968A]">Services</div>
              <div className="mt-1 text-[#FAF9F6]">{confirmed.appointment.services.map((s) => s.name).join(', ')}</div>
            </div>
            <div>
              <div className="text-xs text-[#9C968A]">Shop Location</div>
              <div className="mt-1 text-[#FAF9F6]">{data.settings.location}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-2">
            <a
              href={data.settings.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-[#C9A96E] text-[#0E0E0D] px-6 py-3 text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#FAF9F6] transition-colors"
            >
              <MapPin className="h-3.5 w-3.5" />
              {t.openInMaps}
            </a>
            <button
              type="button"
              onClick={() => navigateTo('/dashboard')}
              className="border border-[#433F39] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:border-[#C9A96E]"
            >
              View in My Account
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/queue')}
              className="border border-[#433F39] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:border-[#C9A96E]"
            >
              Open Live Queue
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Main Step Panel */}
          <div className="lg:col-span-8 space-y-6">
            {step === 1 && (
              <div className="space-y-6">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">Choose Your Hairstyle</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {activeHairstyles.map((style) => {
                    const selected = hairstyleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setHairstyleId(style.id)}
                        className={`text-left border transition-colors ${
                          selected ? 'border-[#0E0E0D] bg-[#EFECE4]' : 'border-[#E3DED3] bg-[#FAF9F6] hover:border-[#9E7C44]'
                        }`}
                      >
                        <div className="aspect-[3/4] overflow-hidden bg-[#EFECE4]">
                          <SafeImage src={style.image} alt={style.name} className="h-full w-full object-cover object-top" />
                        </div>
                        <div className="p-3">
                          <div className="text-sm font-semibold text-[#1A1917] flex items-center justify-between gap-2">
                            <span className="truncate">{style.name}</span>
                            {selected && <Check className="h-4 w-4 text-[#9E7C44] shrink-0" />}
                          </div>
                          <div className="text-xs text-[#625E57] tabular-nums mt-0.5">
                            {style.estimatedMinutes} min · {formatNpr(style.startingPriceNpr)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Reference photo upload & instructions */}
                <div className="border-t border-[#E3DED3] pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-[#1A1917] mb-2">
                      Reference Photo (Optional, JPEG/PNG/WEBP max 3 MB)
                    </label>
                    <label className="flex items-center gap-3 border border-dashed border-[#B5AE9E] bg-[#EFECE4]/50 px-4 py-3 cursor-pointer hover:border-[#9E7C44]">
                      <Upload className="h-4 w-4 text-[#9E7C44] shrink-0" />
                      <span className="text-xs text-[#625E57] truncate">
                        {referenceImageName || 'Upload reference hairstyle image'}
                      </span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1A1917] mb-2">
                      Special Instructions for Barber
                    </label>
                    <textarea
                      rows={2}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="e.g. Keep top medium length, zero fade on temples..."
                      className="w-full border border-[#D9D3C7] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#9E7C44] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">Select One or More Services</h2>
                <div className="divide-y divide-[#E3DED3] border-t border-b border-[#E3DED3]">
                  {activeServices.map((srv) => {
                    const checked = selectedServiceIds.includes(srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => toggleService(srv.id)}
                        className={`w-full py-4 px-3 text-left flex items-center justify-between gap-4 transition-colors ${
                          checked ? 'bg-[#EFECE4]' : 'hover:bg-[#EFECE4]/40'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 h-5 w-5 border flex items-center justify-center shrink-0 ${
                              checked ? 'bg-[#0E0E0D] border-[#0E0E0D] text-[#FAF9F6]' : 'border-[#B5AE9E]'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <div>
                            <div className="font-medium text-sm text-[#1A1917]">
                              {lang === 'ne' ? srv.nameNe : srv.name}
                            </div>
                            <div className="text-xs text-[#625E57]">
                              {srv.category} · {srv.durationMinutes} min
                            </div>
                          </div>
                        </div>
                        <div className="font-mono text-sm font-semibold text-[#1A1917] tabular-nums shrink-0">
                          {formatNpr(srv.priceNpr)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">Select Your Barber</h2>
                <button
                  type="button"
                  onClick={() => setBarberId('any')}
                  className={`w-full p-5 text-left border transition-colors flex items-center justify-between ${
                    barberId === 'any' ? 'border-[#0E0E0D] bg-[#EFECE4]' : 'border-[#E3DED3] hover:border-[#9E7C44]'
                  }`}
                >
                  <div>
                    <div className="font-display text-2xl font-semibold text-[#1A1917]">{t.anyAvailableBarber}</div>
                    <div className="text-xs text-[#625E57] mt-0.5">Fastest available chair automatically assigned</div>
                  </div>
                  {barberId === 'any' && <Check className="h-5 w-5 text-[#9E7C44]" />}
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  {activeBarbers.map((b) => {
                    const selected = barberId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBarberId(b.id)}
                        className={`text-left border transition-colors ${
                          selected ? 'border-[#0E0E0D] bg-[#EFECE4]' : 'border-[#E3DED3] hover:border-[#9E7C44]'
                        }`}
                      >
                        <div className="aspect-square overflow-hidden bg-[#EFECE4]">
                          <BarberPhoto
                            src={b.photo}
                            alt={b.name}
                            showPhoto={b.showPhoto !== false}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div className="p-3.5">
                          <div className="font-semibold text-sm text-[#1A1917] flex items-center justify-between">
                            <span>{b.name}</span>
                            {selected && <Check className="h-4 w-4 text-[#9E7C44]" />}
                          </div>
                          <div className="text-xs text-[#625E57] mt-0.5">{b.experienceYears} yrs · {b.title}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">Select Appointment Date</h2>
                <div className="border border-[#E3DED3] bg-[#EFECE4]/50 p-6 space-y-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#1A1917]">
                    <CalIcon className="h-4 w-4 text-[#9E7C44]" />
                    Choose Date (Sunday to Friday)
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={getKathmanduTodayIso()}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setSelectedTime('');
                    }}
                    className="w-full sm:w-72 border border-[#D9D3C7] bg-[#FAF9F6] px-4 py-3 text-sm font-mono focus:border-[#9E7C44] focus:outline-none"
                  />
                  {isClosed ? (
                    <div className="text-sm font-medium text-[#9E7C44]">
                      {closedReason || 'Shop is closed on this date. Saturdays are our weekly holiday.'}
                    </div>
                  ) : (
                    <div className="text-sm text-[#625E57]">
                      {formatDisplayDate(date)} is open · Real-time slots ready for {totalDuration} minutes.
                    </div>
                  )}
                </div>
              </div>
            )}

            {(step === 5 || step === 6) && (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-3xl font-semibold text-[#1A1917]">
                      {step === 5 ? 'Live Slot Availability' : 'Pick Your Time Slot'}
                    </h2>
                    <p className="text-sm text-[#625E57] mt-1">
                      {formatDisplayDate(date)} · Calculated in real time ({totalDuration} min total)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={fetchSlots}
                    className="border border-[#E3DED3] px-3 py-1.5 text-xs font-medium text-[#1A1917] hover:border-[#9E7C44]"
                  >
                    Refresh
                  </button>
                </div>

                {loadingSlots ? (
                  <div className="py-12 text-center text-sm text-[#625E57]">Checking live barber schedules...</div>
                ) : isClosed ? (
                  <div className="border border-[#E3DED3] p-8 text-center text-sm text-[#9E7C44]">
                    {closedReason}
                  </div>
                ) : slots.length === 0 ? (
                  <div className="border border-[#E3DED3] p-8 text-center text-sm text-[#625E57]">
                    No slots found for this date.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {slots.map((slot) => {
                      const active = selectedTime === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => {
                            setSelectedTime(slot.time);
                            if (step === 5) setStep(6);
                          }}
                          className={`border py-3 px-3 text-left transition-colors ${
                            !slot.available
                              ? 'border-[#E3DED3] bg-[#EFECE4]/60 text-[#9C968A] cursor-not-allowed'
                              : active
                              ? 'border-[#0E0E0D] bg-[#0E0E0D] text-[#FAF9F6]'
                              : 'border-[#D9D3C7] bg-[#FAF9F6] text-[#1A1917] hover:border-[#9E7C44]'
                          }`}
                        >
                          <div className="font-mono text-sm font-semibold tabular-nums">
                            {formatTime12h(slot.time)}
                          </div>
                          <div className={`text-[11px] mt-0.5 truncate ${active ? 'text-[#C9A96E]' : 'text-[#625E57]'}`}>
                            {slot.available ? slot.barberName?.split(' ')[0] || 'Available' : slot.reason || 'Booked'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {step === 7 && (
              <div className="space-y-6">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">Review Your Booking</h2>
                {!user && (
                  <div className="border border-[#9E7C44] bg-[#EFECE4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="text-sm text-[#1A1917]">
                      Sign in or create a customer account to finalize your booking and track live queue status.
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('/login')}
                      className="bg-[#0E0E0D] text-[#FAF9F6] px-5 py-2.5 text-xs font-semibold whitespace-nowrap"
                    >
                      Sign In / Register
                    </button>
                  </div>
                )}
                <div className="divide-y divide-[#E3DED3] border-t border-b border-[#E3DED3] text-sm">
                  <div className="py-3 flex justify-between">
                    <span className="text-[#625E57]">Hairstyle</span>
                    <span className="font-medium text-[#1A1917]">{selectedHairstyle?.name || 'Custom Selection'}</span>
                  </div>
                  <div className="py-3 flex justify-between">
                    <span className="text-[#625E57]">Services</span>
                    <span className="font-medium text-[#1A1917] text-right">{selectedServices.map((s) => s.name).join(', ')}</span>
                  </div>
                  <div className="py-3 flex justify-between">
                    <span className="text-[#625E57]">Barber</span>
                    <span className="font-medium text-[#1A1917]">{selectedSlotObj?.barberName || (barberId === 'any' ? t.anyAvailableBarber : activeBarbers.find((b) => b.id === barberId)?.name)}</span>
                  </div>
                  <div className="py-3 flex justify-between">
                    <span className="text-[#625E57]">Date & Time</span>
                    <span className="font-mono text-xs font-semibold text-[#1A1917] tabular-nums">
                      {formatDisplayDate(date)} · {selectedTime ? formatTime12h(selectedTime) : '-'} ({totalDuration} min)
                    </span>
                  </div>
                  <div className="py-3 flex justify-between items-center gap-4">
                    <span className="text-[#625E57]">Contact Phone</span>
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+977 98..."
                      className="border border-[#D9D3C7] bg-[#FAF9F6] px-3 py-1.5 text-sm w-48 focus:border-[#9E7C44] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="block text-xs font-semibold text-[#1A1917] mb-2">Have a Coupon Code?</label>
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="WELCOME50"
                      className="border border-[#D9D3C7] bg-[#FAF9F6] px-3.5 py-2 text-sm font-mono uppercase focus:border-[#9E7C44] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="border border-[#0E0E0D] px-5 py-2 text-xs font-semibold hover:bg-[#0E0E0D] hover:text-[#FAF9F6] transition-colors"
                    >
                      Apply
                    </button>
                  </div>
                  {appliedCoupon && (
                    <div className="mt-2 text-xs text-emerald-700 font-medium">
                      Applied {appliedCoupon.code} — Saved {formatNpr(appliedCoupon.discountNpr)}
                    </div>
                  )}
                  {couponError && <div className="mt-2 text-xs text-red-700">{couponError}</div>}
                </div>
              </div>
            )}

            {step === 8 && (
              <div className="space-y-6">
                <h2 className="font-display text-3xl font-semibold text-[#1A1917]">Select Payment Method</h2>
                <div className="space-y-3">
                  {([
                    {
                      id: 'cash' as PaymentMethod,
                      title: 'Cash at Shop',
                      desc: 'Confirm instantly now and pay NPR in cash at our Sanibheri–Simli counter.',
                      note: 'Always available',
                    },
                    {
                      id: 'esewa' as PaymentMethod,
                      title: 'eSewa Digital Wallet',
                      desc: 'Server-verified eSewa v2 checkout (official sandbox/production API).',
                      note: data.integrations.esewaConfigured ? `Ready (${data.integrations.esewaEnv})` : 'Requires ESEWA_SECRET_KEY',
                    },
                    {
                      id: 'khalti' as PaymentMethod,
                      title: 'Khalti Digital Wallet',
                      desc: 'Server-verified Khalti ePayment v2 gateway.',
                      note: data.integrations.khaltiConfigured ? `Ready (${data.integrations.khaltiEnv})` : 'Requires KHALTI_SECRET_KEY',
                    },
                  ]).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`w-full text-left border p-5 transition-colors flex items-start justify-between gap-4 ${
                        paymentMethod === pm.id ? 'border-[#0E0E0D] bg-[#EFECE4]' : 'border-[#E3DED3] hover:border-[#9E7C44]'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-sm text-[#1A1917]">{pm.title}</div>
                        <div className="text-xs text-[#625E57] mt-1">{pm.desc}</div>
                        <div className="text-[11px] font-medium text-[#9E7C44] mt-1">{pm.note}</div>
                      </div>
                      {paymentMethod === pm.id && <Check className="h-5 w-5 text-[#9E7C44] shrink-0" />}
                    </button>
                  ))}
                </div>
                {!user && (
                  <div className="text-sm text-[#9E7C44]">
                    Please sign in before confirming your booking.
                  </div>
                )}
              </div>
            )}

            {/* Step Navigation Controls */}
            <div className="pt-6 border-t border-[#E3DED3] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-2 border border-[#D9D3C7] px-5 py-3 text-xs font-semibold text-[#1A1917] hover:border-[#0E0E0D] disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              {step < 8 ? (
                <button
                  type="button"
                  disabled={!canAdvance()}
                  onClick={nextStep}
                  className="inline-flex items-center gap-2 bg-[#0E0E0D] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:bg-[#9E7C44] transition-colors disabled:opacity-40"
                >
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || !selectedTime || selectedServiceIds.length === 0}
                  onClick={handleConfirmBooking}
                  className="inline-flex items-center gap-2 bg-[#9E7C44] text-[#FAF9F6] px-7 py-3 text-xs font-semibold hover:bg-[#0E0E0D] transition-colors disabled:opacity-40"
                >
                  {submitting ? 'Confirming...' : user ? 'Confirm Booking' : 'Sign In to Confirm'}
                </button>
              )}
            </div>
          </div>

          {/* Live Summary Rail */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 border border-[#E3DED3] bg-[#EFECE4] p-6 space-y-5">
              <div className="font-display text-2xl font-semibold text-[#1A1917] pb-3 border-b border-[#D9D3C7]">
                Appointment Summary
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-xs text-[#625E57]">Hairstyle</div>
                  <div className="font-medium text-[#1A1917]">{selectedHairstyle?.name || 'Not selected'}</div>
                </div>
                <div>
                  <div className="text-xs text-[#625E57]">Services ({selectedServices.length})</div>
                  {selectedServices.length === 0 ? (
                    <div className="text-xs text-[#625E57] italic">Select at least one</div>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {selectedServices.map((s) => (
                        <li key={s.id} className="flex justify-between text-xs">
                          <span className="text-[#1A1917]">{s.name}</span>
                          <span className="font-mono tabular-nums text-[#625E57]">{formatNpr(s.priceNpr)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex justify-between text-xs pt-2 border-t border-[#D9D3C7]">
                  <span className="text-[#625E57]">Duration</span>
                  <span className="font-mono text-[#1A1917] tabular-nums">{totalDuration} min</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#625E57]">Date</span>
                  <span className="font-mono text-[#1A1917] tabular-nums">{date}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#625E57]">Time</span>
                  <span className="font-mono text-[#1A1917] tabular-nums">{selectedTime ? formatTime12h(selectedTime) : 'Pending'}</span>
                </div>
              </div>
              <div className="pt-4 border-t border-[#D9D3C7] space-y-1.5">
                {discountNpr > 0 && (
                  <div className="flex justify-between text-xs text-emerald-700">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span className="font-mono tabular-nums">-{formatNpr(discountNpr)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline">
                  <span className="text-sm font-semibold text-[#1A1917]">Total</span>
                  <span className="font-mono text-xl font-semibold text-[#1A1917] tabular-nums">
                    {formatNpr(totalPriceNpr)}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
