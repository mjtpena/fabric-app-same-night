import type { Delivery, Office } from '../model';
import {
  LEAD_BUSINESS_DAYS,
  REPEAT_OFFSET_HOURS,
  SEARCH_HALF_WINDOW_HOURS,
  SLOT_STEP_MIN,
} from './config';

export interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  weekday: number; // 0=Sun .. 6=Sat
  weekdayShort: string;
  hour: number; // 0-23
  minute: number; // 0-59
  minutesOfDay: number;
  isoDate: string; // YYYY-MM-DD
  timeLabel: string; // HH:MM
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(tzId: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(tzId);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: tzId,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(tzId, fmt);
  }
  return fmt;
}

/** Rule 1: Local time using IANA zone with DST via Intl.DateTimeFormat. */
export function getLocalParts(utcInput: Date | string | number, tzId: string): LocalParts {
  const date = utcInput instanceof Date ? utcInput : new Date(utcInput);
  const parts = getFormatter(tzId).formatToParts(date);
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let weekdayShort = 'Mon';

  for (const p of parts) {
    if (p.type === 'year') year = Number(p.value);
    else if (p.type === 'month') month = Number(p.value);
    else if (p.type === 'day') day = Number(p.value);
    else if (p.type === 'hour') hour = Number(p.value) % 24;
    else if (p.type === 'minute') minute = Number(p.value);
    else if (p.type === 'weekday') weekdayShort = p.value;
  }

  const weekday = WEEKDAY_MAP[weekdayShort] ?? 1;
  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return {
    year,
    month,
    day,
    weekday,
    weekdayShort,
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
    isoDate,
    timeLabel,
  };
}

export function isWeekend(weekday: number): boolean {
  return weekday === 0 || weekday === 6;
}

function intervalPainOnDay(
  startMin: number,
  endMin: number,
  weekday: number,
  windowStartMin: number,
  windowEndMin: number,
): number {
  const dur = Math.max(0, endMin - startMin);
  if (dur === 0) return 0;
  if (isWeekend(weekday)) return dur;
  const overlap = Math.max(0, Math.min(endMin, windowEndMin) - Math.max(startMin, windowStartMin));
  return dur - overlap;
}

/**
 * Rule 2 helper: minutes of [startUtc, startUtc + durationMin] falling outside
 * [windowStartMin, windowEndMin] or on a weekend day in the office's local zone.
 */
export function officePainMinutes(
  startUtc: Date | string | number,
  durationMin: number,
  tzId: string,
  windowStartMin: number,
  windowEndMin: number,
): number {
  if (durationMin <= 0) return 0;
  const startMs = startUtc instanceof Date ? startUtc.getTime() : new Date(startUtc).getTime();
  const startParts = getLocalParts(startMs, tzId);
  const endParts = getLocalParts(startMs + durationMin * 60_000, tzId);

  if (startParts.isoDate === endParts.isoDate) {
    return intervalPainOnDay(
      startParts.minutesOfDay,
      startParts.minutesOfDay + durationMin,
      startParts.weekday,
      windowStartMin,
      windowEndMin,
    );
  }

  // Crosses local midnight: split into day 1 [startMin, 1440] and day 2 [0, remainder]
  const day1Dur = Math.max(0, 1440 - startParts.minutesOfDay);
  const day2Dur = Math.max(0, durationMin - day1Dur);
  const pain1 = intervalPainOnDay(startParts.minutesOfDay, 1440, startParts.weekday, windowStartMin, windowEndMin);
  const pain2 = intervalPainOnDay(0, day2Dur, endParts.weekday, windowStartMin, windowEndMin);
  return pain1 + pain2;
}

export interface OfficeSlotEval {
  officeId: string;
  city: string;
  tzId: string;
  headcount: number;
  localStart: LocalParts;
  localEnd: LocalParts;
  painMin: number;
  weightedPain: number;
  inWindow: boolean;
}

export interface SlotEvaluation {
  startUtc: string;
  totalPain: number;
  officesFitting: number;
  totalOffices: number;
  staffFitting: number;
  totalStaff: number;
  byOffice: OfficeSlotEval[];
}

export function evaluateSlot(
  startUtc: Date | string | number,
  durationMin: number,
  offices: Office[],
  windowStartMin: number,
  windowEndMin: number,
): SlotEvaluation {
  const startMs = startUtc instanceof Date ? startUtc.getTime() : new Date(startUtc).getTime();
  const iso = new Date(startMs).toISOString();
  let totalPain = 0;
  let officesFitting = 0;
  let staffFitting = 0;
  let totalStaff = 0;

  const byOffice: OfficeSlotEval[] = offices.map((office) => {
    const localStart = getLocalParts(startMs, office.tzId);
    const localEnd = getLocalParts(startMs + durationMin * 60_000, office.tzId);
    const painMin = officePainMinutes(startMs, durationMin, office.tzId, windowStartMin, windowEndMin);
    const weightedPain = office.headcount * painMin;
    const inWindow = painMin === 0;
    totalPain += weightedPain;
    totalStaff += office.headcount;
    if (inWindow) {
      officesFitting += 1;
      staffFitting += office.headcount;
    }
    return {
      officeId: office.id,
      city: office.city,
      tzId: office.tzId,
      headcount: office.headcount,
      localStart,
      localEnd,
      painMin,
      weightedPain,
      inWindow,
    };
  });

  return {
    startUtc: iso,
    totalPain,
    officesFitting,
    totalOffices: offices.length,
    staffFitting,
    totalStaff,
    byOffice,
  };
}

export interface BestSlotResult {
  best: SlotEvaluation;
  everyoneFits: boolean;
  repeatSessionUtc: string | null;
  candidates: SlotEvaluation[];
}

/**
 * Rule 2: Search every 15-min UTC candidate within ±12h of proposalUtc.
 * Choose minimum totalPain; ties go to earliest. If totalPain > 0, suggest repeat session +8h.
 */
export function findBestSlot(
  proposalUtc: Date | string | number,
  durationMin: number,
  offices: Office[],
  windowStartMin: number,
  windowEndMin: number,
): BestSlotResult {
  const baseMs = proposalUtc instanceof Date ? proposalUtc.getTime() : new Date(proposalUtc).getTime();
  const halfMin = SEARCH_HALF_WINDOW_HOURS * 60;
  const candidates: SlotEvaluation[] = [];
  let best: SlotEvaluation | null = null;

  for (let offsetMin = -halfMin; offsetMin <= halfMin; offsetMin += SLOT_STEP_MIN) {
    const candidateMs = baseMs + offsetMin * 60_000;
    const ev = evaluateSlot(candidateMs, durationMin, offices, windowStartMin, windowEndMin);
    candidates.push(ev);
    if (!best || ev.totalPain < best.totalPain) {
      best = ev;
    }
  }

  const chosen = best ?? evaluateSlot(baseMs, durationMin, offices, windowStartMin, windowEndMin);
  const everyoneFits = chosen.totalPain === 0;
  const repeatSessionUtc = everyoneFits
    ? null
    : new Date(new Date(chosen.startUtc).getTime() + REPEAT_OFFSET_HOURS * 3_600_000).toISOString();

  return {
    best: chosen,
    everyoneFits,
    repeatSessionUtc,
    candidates,
  };
}

export interface OfficeStipendAllocation {
  officeId: string;
  city: string;
  remoteCount: number;
  perPersonRawBase: number;
  perPersonCappedBase: number;
  rawTotalBase: number;
  allocatedBase: number;
  scaledPerPersonBase: number;
}

export interface StipendSummary {
  totalRawBase: number;
  totalAllocatedBase: number;
  budgetBase: number;
  overBudgetBy: number;
  overBudgetPct: number;
  isScaled: boolean;
  byOffice: OfficeStipendAllocation[];
}

/**
 * Rule 3: Stipend = min(stipend * fxToBase, stipendCapBase) per remote person.
 * Over budget scales down proportionally with cents allocated by largest remainder.
 */
export function allocateStipends(
  offices: Office[],
  stipendCapBase: number,
  budgetBase: number,
): StipendSummary {
  const rawItems = offices.map((office) => {
    const perPersonRawBase = office.stipend * office.fxToBase;
    const perPersonCappedBase = Math.min(perPersonRawBase, stipendCapBase);
    const rawTotalBase = perPersonCappedBase * office.remoteCount;
    return { office, perPersonRawBase, perPersonCappedBase, rawTotalBase };
  });

  const totalRawBase = Math.round(rawItems.reduce((s, x) => s + x.rawTotalBase, 0) * 100) / 100;
  const budgetCents = Math.round(budgetBase * 100);
  const rawCentsTotal = Math.round(totalRawBase * 100);
  const isScaled = rawCentsTotal > budgetCents && rawCentsTotal > 0;

  let allocatedCentsList: number[];
  if (!isScaled) {
    allocatedCentsList = rawItems.map((x) => Math.round(x.rawTotalBase * 100));
  } else {
    const exacts = rawItems.map((x, idx) => {
      const exact = (x.rawTotalBase / totalRawBase) * budgetCents;
      const floored = Math.floor(exact);
      return { idx, floored, remainder: exact - floored };
    });
    const floorSum = exacts.reduce((s, e) => s + e.floored, 0);
    let leftover = budgetCents - floorSum;
    const sorted = [...exacts].sort((a, b) => b.remainder - a.remainder || a.idx - b.idx);
    allocatedCentsList = exacts.map((e) => e.floored);
    for (let i = 0; i < sorted.length && leftover > 0; i++) {
      allocatedCentsList[sorted[i].idx] += 1;
      leftover -= 1;
    }
  }

  const byOffice: OfficeStipendAllocation[] = rawItems.map((x, i) => {
    const allocatedBase = allocatedCentsList[i] / 100;
    const scaledPerPersonBase = x.office.remoteCount > 0 ? Math.round((allocatedBase / x.office.remoteCount) * 100) / 100 : 0;
    return {
      officeId: x.office.id,
      city: x.office.city,
      remoteCount: x.office.remoteCount,
      perPersonRawBase: Math.round(x.perPersonRawBase * 100) / 100,
      perPersonCappedBase: Math.round(x.perPersonCappedBase * 100) / 100,
      rawTotalBase: Math.round(x.rawTotalBase * 100) / 100,
      allocatedBase,
      scaledPerPersonBase,
    };
  });

  const totalAllocatedBase = Math.round(byOffice.reduce((s, x) => s + x.allocatedBase, 0) * 100) / 100;
  const overBudgetBy = Math.max(0, Math.round((totalRawBase - budgetBase) * 100) / 100);
  const overBudgetPct = budgetBase > 0 ? Math.round(((totalRawBase - budgetBase) / budgetBase) * 1000) / 10 : 0;

  return {
    totalRawBase,
    totalAllocatedBase,
    budgetBase,
    overBudgetBy,
    overBudgetPct,
    isScaled,
    byOffice,
  };
}

/**
 * Rule 4: Delivery cut-off = start - leadBusinessDays counting local business days
 * (skipping weekends and listed ISO holiday dates).
 */
export function computeOrderBy(
  startUtc: Date | string | number,
  tzId: string,
  holidaysCsv: string,
  leadBusinessDays = LEAD_BUSINESS_DAYS,
): string {
  const holidays = new Set(
    holidaysCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const startParts = getLocalParts(startUtc, tzId);
  // Work in UTC noon of the local calendar date to step calendar days safely
  let cursor = new Date(Date.UTC(startParts.year, startParts.month - 1, startParts.day, 12, 0, 0));
  let remaining = leadBusinessDays;

  while (remaining > 0) {
    cursor = new Date(cursor.getTime() - 86_400_000);
    const wd = cursor.getUTCDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (wd !== 0 && wd !== 6 && !holidays.has(iso)) {
      remaining -= 1;
    }
  }

  return cursor.toISOString();
}

export function isDeliveryPastCutoff(delivery: Delivery, nowUtc: Date | string | number): boolean {
  if (delivery.status === 'missed') return true;
  if (delivery.status === 'ordered' || delivery.status === 'dispatched' || delivery.status === 'delivered') {
    return false;
  }
  const nowMs = nowUtc instanceof Date ? nowUtc.getTime() : new Date(nowUtc).getTime();
  return nowMs > new Date(delivery.orderBy).getTime();
}

export interface HostAuditIssue {
  officeId: string;
  city: string;
  mode: Office['mode'];
  message: string;
}

/** Rule 5: Every office needs a host; remote-only needs a nominated delivery contact. */
export function auditHosts(offices: Office[]): HostAuditIssue[] {
  const issues: HostAuditIssue[] = [];
  for (const o of offices) {
    if (!o.hostSub || !o.hostName) {
      issues.push({
        officeId: o.id,
        city: o.city,
        mode: o.mode,
        message:
          o.mode === 'remote-only'
            ? `${o.city} (remote-only) needs a nominated delivery contact`
            : `${o.city} needs an office host`,
      });
    }
  }
  return issues;
}

/**
 * Astronomy helper for the Terminator Strip SVG:
 * Computes sub-solar declination (deg) and sub-solar longitude (deg) from UTC timestamp.
 */
export function solarPosition(utcInput: Date | string | number): { declDeg: number; subSolarLonDeg: number } {
  const d = utcInput instanceof Date ? utcInput : new Date(utcInput);
  const startOfYear = Date.UTC(d.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((d.getTime() - startOfYear) / 86_400_000) + 1;
  // Approximate solar declination in degrees (-23.44° at Dec solstice)
  const declDeg = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
  const utcHours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  // At 12:00 UTC the sun is over 0° longitude; moves west 15° per hour
  let subSolarLonDeg = (12 - utcHours) * 15;
  while (subSolarLonDeg > 180) subSolarLonDeg -= 360;
  while (subSolarLonDeg < -180) subSolarLonDeg += 360;
  return { declDeg, subSolarLonDeg };
}

/**
 * Returns an SVG path string for the night-side polygon on an equirectangular map [0..width] x [0..height].
 */
export function terminatorNightPath(utcInput: Date | string | number, width: number, height: number): string {
  const { declDeg, subSolarLonDeg } = solarPosition(utcInput);
  const declRad = (declDeg * Math.PI) / 180;
  const tanDecl = Math.tan(declRad);
  const steps = 120;
  const pts: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const lon = -180 + (360 * i) / steps;
    const hourAngleRad = ((lon - subSolarLonDeg) * Math.PI) / 180;
    // Terminator latitude: tan(lat) = -cos(H) / tan(decl)
    let latDeg: number;
    if (Math.abs(tanDecl) < 1e-4) {
      latDeg = Math.cos(hourAngleRad) >= 0 ? -89.5 : 89.5;
    } else {
      latDeg = (Math.atan(-Math.cos(hourAngleRad) / tanDecl) * 180) / Math.PI;
    }
    const x = ((lon + 180) / 360) * width;
    const y = ((90 - latDeg) / 180) * height;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }

  // Close along the dark pole (North pole if decl < 0 in December, South pole if decl > 0)
  const darkPoleY = declDeg < 0 ? 0 : height;
  pts.push(`L${width.toFixed(1)},${darkPoleY.toFixed(1)}`);
  pts.push(`L0,${darkPoleY.toFixed(1)}`);
  pts.push('Z');
  return pts.join(' ');
}

export function formatMinutesAsClock(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
