import { describe, expect, it } from 'vitest';

import type { Delivery, Office } from '../model';
import {
  allocateStipends,
  auditHosts,
  computeOrderBy,
  evaluateSlot,
  findBestSlot,
  getLocalParts,
  isDeliveryPastCutoff,
  officePainMinutes,
  solarPosition,
  terminatorNightPath,
} from './rules';

function makeOffice(overrides: Partial<Office>): Office {
  return {
    id: overrides.id ?? 'off-1',
    gatheringId: 'g-1',
    organiserSub: 'demo-admin',
    city: overrides.city ?? 'London',
    country: overrides.country ?? 'GB',
    tzId: overrides.tzId ?? 'Europe/London',
    headcount: overrides.headcount ?? 20,
    remoteCount: overrides.remoteCount ?? 5,
    mode: overrides.mode ?? 'in-person',
    stipend: overrides.stipend ?? 40,
    currency: overrides.currency ?? 'USD',
    fxToBase: overrides.fxToBase ?? 1,
    holidays: overrides.holidays ?? '',
    hostSub: overrides.hostSub === undefined ? 'demo-host' : overrides.hostSub,
    hostName: overrides.hostName === undefined ? 'Host' : overrides.hostName,
  };
}

describe('Rule 1: Local time with IANA zones and DST in December', () => {
  it('pins Australia/Sydney (UTC+11), Europe/London (UTC+0), America/Toronto (UTC-5), Asia/Kolkata (UTC+5:30)', () => {
    const utc = '2026-12-10T10:00:00.000Z'; // Thursday 10:00 UTC
    const syd = getLocalParts(utc, 'Australia/Sydney');
    const lon = getLocalParts(utc, 'Europe/London');
    const tor = getLocalParts(utc, 'America/Toronto');
    const kol = getLocalParts(utc, 'Asia/Kolkata');

    expect(syd.timeLabel).toBe('21:00');
    expect(syd.weekdayShort).toBe('Thu');
    expect(lon.timeLabel).toBe('10:00');
    expect(lon.weekdayShort).toBe('Thu');
    expect(tor.timeLabel).toBe('05:00');
    expect(tor.weekdayShort).toBe('Thu');
    expect(kol.timeLabel).toBe('15:30');
    expect(kol.weekdayShort).toBe('Thu');
  });
});

describe('Rule 2: Slot pain and best slot solver', () => {
  it('computes zero pain when inside local evening window on a weekday', () => {
    // 2026-12-10 18:00 UTC = 18:00 London (Thu) -> inside 17:00-22:00
    const pain = officePainMinutes('2026-12-10T18:00:00.000Z', 120, 'Europe/London', 1020, 1320);
    expect(pain).toBe(0);
  });

  it('penalises weekend minutes even if clock time is in evening window', () => {
    // 2026-12-12 is Saturday
    const pain = officePainMinutes('2026-12-12T18:00:00.000Z', 120, 'Europe/London', 1020, 1320);
    expect(pain).toBe(120);
  });

  it('finds a slot with total pain <= every other candidate and is reproducible', () => {
    const offices = [
      makeOffice({ id: 'syd', city: 'Sydney', tzId: 'Australia/Sydney', headcount: 34 }),
      makeOffice({ id: 'sin', city: 'Singapore', tzId: 'Asia/Singapore', headcount: 22 }),
      makeOffice({ id: 'blr', city: 'Bengaluru', tzId: 'Asia/Kolkata', headcount: 26 }),
      makeOffice({ id: 'lon', city: 'London', tzId: 'Europe/London', headcount: 24 }),
      makeOffice({ id: 'tor', city: 'Toronto', tzId: 'America/Toronto', headcount: 18 }),
    ];
    const proposal = '2026-12-10T14:00:00.000Z';
    const res1 = findBestSlot(proposal, 120, offices, 1020, 1320);
    const res2 = findBestSlot(proposal, 120, offices, 1020, 1320);

    expect(res1.best.startUtc).toBe(res2.best.startUtc);
    expect(res1.best.totalPain).toBe(res2.best.totalPain);
    for (const c of res1.candidates) {
      expect(res1.best.totalPain).toBeLessThanOrEqual(c.totalPain);
    }
    expect(res1.everyoneFits).toBe(false);
    expect(res1.repeatSessionUtc).toBe(
      new Date(new Date(res1.best.startUtc).getTime() + 8 * 3_600_000).toISOString(),
    );
  });

  it('reports everyoneFits when total pain is 0 and omits repeat session', () => {
    const offices = [
      makeOffice({ id: 'lon', city: 'London', tzId: 'Europe/London', headcount: 20 }),
    ];
    const res = findBestSlot('2026-12-10T18:00:00.000Z', 120, offices, 1020, 1320);
    expect(res.everyoneFits).toBe(true);
    expect(res.best.totalPain).toBe(0);
    expect(res.repeatSessionUtc).toBeNull();
  });

  it('evaluates slot counts accurately', () => {
    const offices = [
      makeOffice({ id: 'lon', city: 'London', tzId: 'Europe/London', headcount: 20 }),
      makeOffice({ id: 'syd', city: 'Sydney', tzId: 'Australia/Sydney', headcount: 30 }),
    ];
    const ev = evaluateSlot('2026-12-10T18:00:00.000Z', 120, offices, 1020, 1320);
    expect(ev.officesFitting).toBe(1);
    expect(ev.staffFitting).toBe(20);
    expect(ev.totalStaff).toBe(50);
  });
});

describe('Rule 3: Stipend cap and largest-remainder budget scaling', () => {
  it('caps per-person stipend and scales proportionally so sum equals budget exactly', () => {
    const offices = [
      makeOffice({ id: 'o1', city: 'Sydney', remoteCount: 7, stipend: 80, fxToBase: 0.65 }), // 52 -> capped 50 * 7 = 350
      makeOffice({ id: 'o2', city: 'London', remoteCount: 7, stipend: 40, fxToBase: 1.25 }), // 50 * 7 = 350
      makeOffice({ id: 'o3', city: 'Toronto', remoteCount: 7, stipend: 60, fxToBase: 0.75 }), // 45 * 7 = 315
    ];
    // Raw total = 1015, budget = 950 -> scaled down, must sum to 950.00 exactly
    const summary = allocateStipends(offices, 50, 950);
    expect(summary.isScaled).toBe(true);
    expect(summary.totalRawBase).toBe(1015);
    expect(summary.totalAllocatedBase).toBe(950);
    const sumCents = summary.byOffice.reduce((s, o) => s + Math.round(o.allocatedBase * 100), 0);
    expect(sumCents).toBe(95000);
  });

  it('does not scale when under budget', () => {
    const offices = [makeOffice({ id: 'o1', remoteCount: 5, stipend: 30, fxToBase: 1 })];
    const summary = allocateStipends(offices, 50, 500);
    expect(summary.isScaled).toBe(false);
    expect(summary.totalAllocatedBase).toBe(150);
    expect(summary.overBudgetBy).toBe(0);
  });
});

describe('Rule 4: Delivery cut-off with business days and holidays', () => {
  it('counts 3 local business days backwards skipping weekends', () => {
    // Party on Monday 2026-12-14 18:00 UTC in London -> 3 business days back is Wed 2026-12-09
    const orderBy = computeOrderBy('2026-12-14T18:00:00.000Z', 'Europe/London', '');
    expect(orderBy.slice(0, 10)).toBe('2026-12-09');
  });

  it('shifts cut-off earlier when a listed holiday falls in the lead window', () => {
    // Party on Thu 2026-12-10 in London; without holiday -> Mon 2026-12-07; with 2026-12-08 holiday -> Fri 2026-12-04
    const noHoliday = computeOrderBy('2026-12-10T18:00:00.000Z', 'Europe/London', '');
    const withHoliday = computeOrderBy('2026-12-10T18:00:00.000Z', 'Europe/London', '2026-12-08');
    expect(noHoliday.slice(0, 10)).toBe('2026-12-07');
    expect(withHoliday.slice(0, 10)).toBe('2026-12-04');
  });

  it('flags planned deliveries past cut-off as missed-risk', () => {
    const del: Delivery = {
      id: 'd1',
      officeId: 'o1',
      organiserSub: 'demo-admin',
      hostSub: 'demo-host',
      personName: 'Taylor Chen',
      region: 'London',
      vendor: 'Artisan Box',
      status: 'planned',
      orderBy: '2026-12-07T12:00:00.000Z',
      cost: 45,
    };
    expect(isDeliveryPastCutoff(del, '2026-12-08T10:00:00.000Z')).toBe(true);
    expect(isDeliveryPastCutoff(del, '2026-12-06T10:00:00.000Z')).toBe(false);
    expect(isDeliveryPastCutoff({ ...del, status: 'ordered' }, '2026-12-08T10:00:00.000Z')).toBe(false);
  });
});

describe('Rule 5: Host audit & terminator astronomy', () => {
  it('flags missing hosts and calls out remote-only delivery contacts', () => {
    const offices = [
      makeOffice({ id: 'o1', city: 'London', hostSub: 'h1', hostName: 'Priya' }),
      makeOffice({ id: 'o2', city: 'Toronto', mode: 'remote-only', hostSub: null, hostName: null }),
    ];
    const issues = auditHosts(offices);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain('nominated delivery contact');
  });

  it('computes winter solstice declination near -23 deg in December and valid SVG path', () => {
    const pos = solarPosition('2026-12-21T12:00:00.000Z');
    expect(pos.declDeg).toBeLessThan(-22);
    expect(Math.abs(pos.subSolarLonDeg)).toBeLessThan(1);
    const path = terminatorNightPath('2026-12-21T12:00:00.000Z', 1000, 500);
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
  });
});
