import { date, decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub).or(claims.sub.eq(item.hostSub)),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub).or(claims.sub.eq(item.hostSub)),
  exclude: ['organiserSub', 'officeId'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub).or(claims.sub.eq(item.hostSub)),
})
export class Delivery {
  @uuid()
  id!: string;

  @uuid()
  officeId!: string;

  @text({ max: 64 })
  organiserSub!: string;

  @text({ max: 64, optional: true })
  hostSub?: string;

  @text({ min: 2, max: 100 })
  personName!: string;

  @text({ max: 40 })
  region!: string;

  @text({ max: 60 })
  vendor!: string;

  @set('planned', 'ordered', 'dispatched', 'delivered', 'missed')
  status!: 'planned' | 'ordered' | 'dispatched' | 'delivered' | 'missed';

  @date()
  orderBy!: Date;

  @decimal()
  cost!: number;
}
