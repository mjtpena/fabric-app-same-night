import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
  exclude: ['organiserSub'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class Gathering {
  @uuid()
  id!: string;

  @text({ min: 3, max: 80 })
  gatheringName!: string;

  @date()
  startUtc!: Date;

  @int()
  durationMin!: number;

  @int()
  windowStartMin!: number;

  @int()
  windowEndMin!: number;

  @decimal()
  stipendCapBase!: number;

  @decimal()
  budgetBase!: number;

  @text({ max: 3 })
  baseCurrency!: string;

  @text({ max: 64 })
  organiserSub!: string;
}
