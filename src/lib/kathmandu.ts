// Asia/Kathmandu is UTC+05:45 year-round (no DST)
export function getKathmanduTodayIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getKathmanduTargetMs(date: string, time: string): number {
  return new Date(`${date}T${time}:00+05:45`).getTime();
}

export function getCountdownParts(date: string, time: string): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  passed: boolean;
} {
  const diff = getKathmanduTargetMs(date, time) - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, passed: true };
  }
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { days, hours, minutes, seconds, passed: false };
}

export function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function isSaturdayIso(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 6;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function getKathmanduNowParts(): { date: string; dayOfWeek: number; minutes: number; time: string } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const hour = map.hour === '24' ? '00' : map.hour;
  const date = `${map.year}-${map.month}-${map.day}`;
  const time = `${hour}:${map.minute}`;
  const [y, m, d] = date.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
  return { date, dayOfWeek, minutes: parseMinutes(time), time };
}

export function getShopOpenStatus(
  businessHours: { dayOfWeek: number; dayName: string; isOpen: boolean; openTime: string; closeTime: string }[],
  holidays: { date: string; reason: string }[]
): { isOpen: boolean; detailEn: string; detailNe: string } {
  const now = getKathmanduNowParts();
  const holiday = holidays.find((h) => h.date === now.date);
  if (holiday) {
    return {
      isOpen: false,
      detailEn: `Holiday today (${holiday.reason})`,
      detailNe: `आज बिदा (${holiday.reason})`,
    };
  }
  const today = businessHours.find((d) => d.dayOfWeek === now.dayOfWeek);
  if (!today || !today.isOpen) {
    return {
      isOpen: false,
      detailEn: now.dayOfWeek === 6 ? 'Saturday — Weekly Holiday' : 'Closed today',
      detailNe: now.dayOfWeek === 6 ? 'शनिबार — साप्ताहिक बिदा' : 'आज बन्द छ',
    };
  }
  const openMin = parseMinutes(today.openTime);
  const closeMin = parseMinutes(today.closeTime);
  if (now.minutes >= openMin && now.minutes < closeMin) {
    return {
      isOpen: true,
      detailEn: `Open until ${formatTime12h(today.closeTime)} (NPT)`,
      detailNe: `${formatTime12h(today.closeTime)} सम्म खुला (NPT)`,
    };
  }
  if (now.minutes < openMin) {
    return {
      isOpen: false,
      detailEn: `Opens today at ${formatTime12h(today.openTime)} (NPT)`,
      detailNe: `आज ${formatTime12h(today.openTime)} बजे खुल्छ (NPT)`,
    };
  }
  return {
    isOpen: false,
    detailEn: `Closed for today (${formatTime12h(today.openTime)} – ${formatTime12h(today.closeTime)})`,
    detailNe: `आजको लागि बन्द (${formatTime12h(today.openTime)} – ${formatTime12h(today.closeTime)})`,
  };
}
