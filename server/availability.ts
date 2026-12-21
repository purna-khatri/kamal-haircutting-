import type {
  Appointment,
  Barber,
  BarberBreak,
  BlockedSlot,
  BusinessDayHours,
  BusinessSettings,
  Holiday,
  QueueEntry,
  QueueSnapshot,
  TimeSlot,
} from '../shared/types.ts';

const ACTIVE_SLOT_STATUSES = new Set([
  'pending',
  'confirmed',
  'arrived',
  'waiting',
  'called',
  'in_service',
]);

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Current date/time in Asia/Kathmandu (UTC+05:45)
export function getKathmanduNow(): { date: string; minutes: number; time: string } {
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
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  const date = `${map.year}-${map.month}-${map.day}`;
  const time = `${hour}:${map.minute}`;
  return { date, time, minutes: parseTimeToMinutes(time) };
}

export function getDayOfWeekFromDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export interface AvailabilityContext {
  settings: BusinessSettings;
  businessHours: BusinessDayHours[];
  holidays: Holiday[];
  blockedSlots: BlockedSlot[];
  barbers: Barber[];
  barberBreaks: BarberBreak[];
  appointments: Appointment[];
}

export function checkBarberSlotAvailability(
  ctx: AvailabilityContext,
  barber: Barber,
  date: string,
  startMinutes: number,
  durationMinutes: number,
  excludeAppointmentId?: string
): { ok: boolean; reason?: string } {
  if (!barber.active) {
    return { ok: false, reason: 'Barber inactive' };
  }
  const buffer = Math.max(0, ctx.settings.bufferMinutes || 0);
  const endMinutes = startMinutes + durationMinutes;
  const endWithBuffer = endMinutes + buffer;

  // Holiday check
  const holiday = ctx.holidays.find((h) => h.date === date);
  if (holiday) {
    return { ok: false, reason: `Closed (${holiday.reason})` };
  }

  // Business day hours check
  const dow = getDayOfWeekFromDate(date);
  const bizDay = ctx.businessHours.find((d) => d.dayOfWeek === dow);
  if (!bizDay || !bizDay.isOpen) {
    return { ok: false, reason: dow === 6 ? 'Saturday Closed' : 'Shop Closed' };
  }
  const bizOpen = parseTimeToMinutes(bizDay.openTime);
  const bizClose = parseTimeToMinutes(bizDay.closeTime);
  if (startMinutes < bizOpen || endMinutes > bizClose) {
    return { ok: false, reason: 'Outside business hours' };
  }

  // Barber schedule check
  const sched = barber.schedules.find((s) => s.dayOfWeek === dow);
  if (!sched || !sched.isOpen) {
    return { ok: false, reason: 'Barber off duty' };
  }
  const bOpen = parseTimeToMinutes(sched.openTime);
  const bClose = parseTimeToMinutes(sched.closeTime);
  if (startMinutes < bOpen || endMinutes > bClose) {
    return { ok: false, reason: 'Outside barber hours' };
  }

  // Past slot check for today in Asia/Kathmandu
  const ktm = getKathmanduNow();
  if (date < ktm.date) {
    return { ok: false, reason: 'Past date' };
  }
  if (date === ktm.date && startMinutes <= ktm.minutes + 10) {
    return { ok: false, reason: 'Time passed' };
  }

  // Barber break check
  for (const br of ctx.barberBreaks) {
    if (br.barberId === barber.id && br.dayOfWeek === dow) {
      if (intervalsOverlap(startMinutes, endMinutes, parseTimeToMinutes(br.startTime), parseTimeToMinutes(br.endTime))) {
        return { ok: false, reason: br.label || 'Barber break' };
      }
    }
  }

  // Blocked slot check
  for (const bl of ctx.blockedSlots) {
    if (bl.date === date && (bl.barberId === 'all' || bl.barberId === barber.id)) {
      if (intervalsOverlap(startMinutes, endMinutes, parseTimeToMinutes(bl.startTime), parseTimeToMinutes(bl.endTime))) {
        return { ok: false, reason: bl.reason || 'Blocked' };
      }
    }
  }

  // Existing appointment overlap check (including buffer time)
  for (const appt of ctx.appointments) {
    if (excludeAppointmentId && appt.id === excludeAppointmentId) continue;
    if (appt.date !== date || appt.barberId !== barber.id) continue;
    if (!ACTIVE_SLOT_STATUSES.has(appt.status)) continue;
    const apptStart = parseTimeToMinutes(appt.startTime);
    const apptEndWithBuffer = parseTimeToMinutes(appt.endTime) + buffer;
    if (intervalsOverlap(startMinutes, endWithBuffer, apptStart, apptEndWithBuffer)) {
      return { ok: false, reason: 'Booked' };
    }
  }

  return { ok: true };
}

export function calculateAvailableSlots(
  ctx: AvailabilityContext,
  date: string,
  barberId: string, // specific barber id or 'any'
  durationMinutes: number,
  excludeAppointmentId?: string
): { isClosed: boolean; closedReason?: string; slots: TimeSlot[] } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { isClosed: true, closedReason: 'Invalid date', slots: [] };
  }
  const safeDuration = Math.max(15, Math.min(360, Math.round(durationMinutes || 30)));
  const holiday = ctx.holidays.find((h) => h.date === date);
  if (holiday) {
    return { isClosed: true, closedReason: `Closed — ${holiday.reason}`, slots: [] };
  }
  const dow = getDayOfWeekFromDate(date);
  const bizDay = ctx.businessHours.find((d) => d.dayOfWeek === dow);
  if (!bizDay || !bizDay.isOpen) {
    return {
      isClosed: true,
      closedReason: dow === 6 ? 'Saturday — Weekly Holiday' : 'Shop Closed',
      slots: [],
    };
  }

  const candidateBarbers =
    barberId === 'any'
      ? ctx.barbers.filter((b) => b.active)
      : ctx.barbers.filter((b) => b.id === barberId && b.active);

  if (candidateBarbers.length === 0) {
    return { isClosed: true, closedReason: 'No active barber available', slots: [] };
  }

  const interval = Math.max(15, ctx.settings.slotIntervalMinutes || 30);
  const openMin = parseTimeToMinutes(bizDay.openTime);
  const closeMin = parseTimeToMinutes(bizDay.closeTime);
  const slots: TimeSlot[] = [];

  for (let start = openMin; start + safeDuration <= closeMin; start += interval) {
    const time = formatMinutesToTime(start);
    const endTime = formatMinutesToTime(start + safeDuration);

    let assignedBarber: Barber | null = null;
    let firstReason = 'Unavailable';

    for (const barber of candidateBarbers) {
      const check = checkBarberSlotAvailability(ctx, barber, date, start, safeDuration, excludeAppointmentId);
      if (check.ok) {
        assignedBarber = barber;
        break;
      } else if (firstReason === 'Unavailable' && check.reason) {
        firstReason = check.reason;
      }
    }

    if (assignedBarber) {
      slots.push({
        time,
        endTime,
        available: true,
        barberId: assignedBarber.id,
        barberName: assignedBarber.name,
      });
    } else {
      slots.push({
        time,
        endTime,
        available: false,
        reason: firstReason,
      });
    }
  }

  return { isClosed: false, slots };
}

export function buildQueueSnapshot(appointments: Appointment[], targetDate?: string): QueueSnapshot {
  const ktm = getKathmanduNow();
  const date = targetDate || ktm.date;
  const todays = appointments
    .filter((a) => a.date === date && !['cancelled', 'no_show'].includes(a.status))
    .sort((a, b) => {
      const qA = a.queueNumber ?? 9999;
      const qB = b.queueNumber ?? 9999;
      if (qA !== qB) return qA - qB;
      return parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
    });

  const activeInChair = todays.find((a) => a.status === 'in_service') || todays.find((a) => a.status === 'called') || null;
  const waitingList = todays.filter((a) =>
    ['pending', 'confirmed', 'arrived', 'waiting', 'called'].includes(a.status) && a.id !== activeInChair?.id
  );
  // Prioritize physically arrived/waiting, then confirmed by time
  waitingList.sort((a, b) => {
    const rank = (s: string) =>
      s === 'called' ? 0 : s === 'waiting' ? 1 : s === 'arrived' ? 2 : s === 'confirmed' ? 3 : 4;
    if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
    return (a.queueNumber ?? 999) - (b.queueNumber ?? 999);
  });

  const toEntry = (a: Appointment, index: number, cumulativeWait: number): QueueEntry => ({
    appointmentId: a.id,
    reference: a.reference,
    queueNumber: a.queueNumber ?? index + 1,
    customerName: a.customerName,
    barberId: a.barberId,
    barberName: a.barberName,
    hairstyleName: a.hairstyleName,
    serviceNames: a.services.map((s) => s.name).join(', '),
    appointmentTime: a.startTime,
    durationMinutes: a.durationMinutes,
    status: a.status,
    estimatedWaitMinutes: cumulativeWait,
    customersAhead: index,
  });

  const current = activeInChair ? toEntry(activeInChair, 0, 0) : null;
  let waitAcc = activeInChair ? Math.max(10, Math.round(activeInChair.durationMinutes * 0.6)) : 0;
  const waitingEntries: QueueEntry[] = waitingList.map((a, idx) => {
    const entry = toEntry(a, idx + (activeInChair ? 1 : 0), waitAcc);
    waitAcc += a.durationMinutes;
    return entry;
  });

  const allToday: QueueEntry[] = todays.map((a, idx) => ({
    appointmentId: a.id,
    reference: a.reference,
    queueNumber: a.queueNumber ?? idx + 1,
    customerName: a.customerName,
    barberId: a.barberId,
    barberName: a.barberName,
    hairstyleName: a.hairstyleName,
    serviceNames: a.services.map((s) => s.name).join(', '),
    appointmentTime: a.startTime,
    durationMinutes: a.durationMinutes,
    status: a.status,
    estimatedWaitMinutes: 0,
    customersAhead: 0,
  }));

  return {
    date,
    current,
    next: waitingEntries[0] || null,
    waiting: waitingEntries,
    allToday,
    updatedAt: new Date().toISOString(),
  };
}
