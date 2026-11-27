import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { DEFAULT_DURATION_MIN, DEFAULT_WINDOW_END_MIN, DEFAULT_WINDOW_START_MIN } from './domain/config';
import { computeOrderBy } from './domain/rules';
import type { DeliveryStatus, Schema } from './model';

const REMOTE_NAMES = [
  'Aarav Mehta', 'Maya Lin', 'Liam O’Connor', 'Priya Nair', 'Noah Vance',
  'Chloe Park', 'Ethan Brooks', 'Zara Patel', 'Lucas Silva', 'Hannah Reid',
  'Rohan Kulkarni', 'Sofia Rossi', 'Owen Grant', 'Ananya Rao', 'Caleb Wu',
  'Grace Kim', 'Dev Sharma', 'Isla Campbell', 'Mateo Cruz', 'Nadia Al-Mansoor',
  'Finn Gallagher', 'Meera Iyer', 'Julian Hayes', 'Sienna Walsh', 'Arjun Verma',
  'Freya Lindqvist', 'Kieran Patel', 'Tessa Morales', 'Leo Zhang', 'Amara Okafor',
  'Declan Price',
];

const VENDORS: Record<string, string> = {
  Sydney: 'Harbour Feast Co.',
  Singapore: 'Tiong Bahru Hamper',
  Bengaluru: 'Indiranagar Roasters',
  London: 'Borough Market Box',
  Toronto: 'Kensington Provisions',
};

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const existing = await store.repo('Gathering').list();
  if (existing.length > 0) return;

  // Anchor gathering to the next Thursday after ctx.now + 2 days at 11:00 UTC
  // (At 11:00 UTC: Sydney 22:00 [end of window -> 120m pain], Singapore 19:00 [fits],
  //  Bengaluru 16:30 [30m pain], London 11:00 [outside], Toronto 06:00 [outside].
  //  Better slot at 10:00 UTC fits Sydney 21:00 (partial), Singapore 18:00 (fits), Bengaluru 15:30 ->
  //  Wait: let's pick 09:00 UTC as proposed slot:
  //  Sydney 20:00-22:00 (fits!), Singapore 17:00-19:00 (fits!), Bengaluru 14:30-16:30 (outside),
  //  London 09:00-11:00 (outside), Toronto 04:00-06:00 (outside).
  //  And at 11:30 UTC: Bengaluru 17:00-19:00 (fits!), Singapore 19:30-21:30 (fits!), Sydney 22:30 (outside).
  //  Even better: proposed slot 12:30 UTC -> Bengaluru 18:00-20:00 (fits), Singapore 20:30-22:30 (30m pain),
  //  London 12:30 (outside), Toronto 07:30 (outside), Sydney 23:30 (outside).)
  const base = new Date(ctx.now.getTime() + 2 * 86_400_000);
  const dayOfWeek = base.getUTCDay();
  const daysToThu = (4 - dayOfWeek + 7) % 7;
  const partyDate = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + daysToThu, 12, 30, 0),
  );

  // Raw stipend total:
  // Sydney: 7 remote * min(76 * 0.65 = 49.40, 50) = 345.80
  // Singapore: 6 remote * min(65 * 0.74 = 48.10, 50) = 288.60
  // Bengaluru: 6 remote * min(4100 * 0.012 = 49.20, 50) = 295.20
  // London: 6 remote * min(40 * 1.25 = 50.00, 50) = 300.00
  // Toronto: 6 remote * min(68 * 0.73 = 49.64, 50) = 297.84
  // Total raw = 1527.44 USD. Budget = 1440.00 USD -> over budget by ~6.1%!
  const gathering = await store.repo('Gathering').create({
    gatheringName: 'Solstice Global Gathering',
    startUtc: partyDate.toISOString(),
    durationMin: DEFAULT_DURATION_MIN,
    windowStartMin: DEFAULT_WINDOW_START_MIN,
    windowEndMin: DEFAULT_WINDOW_END_MIN,
    stipendCapBase: 50,
    budgetBase: 1440,
    baseCurrency: 'USD',
    organiserSub: 'demo-admin',
  });

  // 5 offices, 124 total staff (34 + 22 + 26 + 24 + 18 = 124), 31 remote (7 + 6 + 6 + 6 + 6 = 31)
  const officeSeeds = [
    {
      city: 'Sydney',
      country: 'AU',
      tzId: 'Australia/Sydney',
      headcount: 34,
      remoteCount: 7,
      mode: 'in-person' as const,
      stipend: 76,
      currency: 'AUD',
      fxToBase: 0.65,
      holidays: '',
      hostSub: 'demo-host-syd',
      hostName: 'Mina Cho',
    },
    {
      city: 'Singapore',
      country: 'SG',
      tzId: 'Asia/Singapore',
      headcount: 22,
      remoteCount: 6,
      mode: 'in-person' as const,
      stipend: 65,
      currency: 'SGD',
      fxToBase: 0.74,
      holidays: '',
      hostSub: 'demo-host-sin',
      hostName: 'Rafi Tan',
    },
    {
      city: 'Bengaluru',
      country: 'IN',
      tzId: 'Asia/Kolkata',
      headcount: 26,
      remoteCount: 6,
      mode: 'watch-party' as const,
      stipend: 4100,
      currency: 'INR',
      fxToBase: 0.012,
      holidays: '',
      hostSub: 'demo-host-blr',
      hostName: 'Kavya Nair',
    },
    {
      city: 'London',
      country: 'GB',
      tzId: 'Europe/London',
      headcount: 24,
      remoteCount: 6,
      mode: 'in-person' as const,
      stipend: 40,
      currency: 'GBP',
      fxToBase: 1.25,
      holidays: '',
      hostSub: 'demo-host-lon',
      hostName: 'Sam Taylor',
    },
    {
      city: 'Toronto',
      country: 'CA',
      tzId: 'America/Toronto',
      headcount: 18,
      remoteCount: 6,
      mode: 'remote-only' as const,
      stipend: 68,
      currency: 'CAD',
      fxToBase: 0.73,
      holidays: '',
      hostSub: null,
      hostName: null,
    },
  ];

  const offices = [];
  for (const o of officeSeeds) {
    const created = await store.repo('Office').create({
      gatheringId: gathering.id,
      organiserSub: 'demo-admin',
      ...o,
    });
    offices.push(created);
  }

  // 31 deliveries (exact match to 31 remote people), with 4 past cut-off
  let nameIdx = 0;
  let pastCutoffCount = 0;
  for (const office of offices) {
    const baseOrderBy = computeOrderBy(gathering.startUtc, office.tzId, office.holidays);
    for (let i = 0; i < office.remoteCount; i++) {
      const personName = REMOTE_NAMES[nameIdx % REMOTE_NAMES.length];
      nameIdx += 1;

      let status: DeliveryStatus = 'ordered';
      let orderBy = baseOrderBy;
      if (pastCutoffCount < 4 && i === 0 && office.city !== 'London') {
        // Make 4 deliveries past cut-off (still 'planned' and orderBy in the past relative to ctx.now)
        status = 'planned';
        orderBy = new Date(ctx.now.getTime() - (pastCutoffCount + 1) * 86_400_000).toISOString();
        pastCutoffCount += 1;
      } else if (i === 1) {
        status = 'dispatched';
      } else if (i === 2) {
        status = 'delivered';
      } else if (i >= 4) {
        status = 'planned';
        orderBy = new Date(ctx.now.getTime() + 2 * 86_400_000).toISOString();
      }

      await store.repo('Delivery').create({
        officeId: office.id,
        organiserSub: 'demo-admin',
        hostSub: office.hostSub,
        personName,
        region: `${office.city} Metro`,
        vendor: VENDORS[office.city] ?? 'Local Artisan Box',
        status,
        orderBy,
        cost: Math.round(Math.min(office.stipend * office.fxToBase, 50) * 100) / 100,
      });
    }
  }
}
