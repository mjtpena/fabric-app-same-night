import { decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub).or(claims.sub.eq(item.hostSub)),
  exclude: ['organiserSub', 'gatheringId'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class Office {
  @uuid()
  id!: string;

  @uuid()
  gatheringId!: string;

  @text({ max: 64 })
  organiserSub!: string;

  @text({ min: 2, max: 60 })
  city!: string;

  @text({ max: 2 })
  country!: string;

  @text({ max: 40 })
  tzId!: string;

  @int()
  headcount!: number;

  @int()
  remoteCount!: number;

  @set('in-person', 'watch-party', 'remote-only')
  mode!: 'in-person' | 'watch-party' | 'remote-only';

  @decimal()
  stipend!: number;

  @text({ max: 3 })
  currency!: string;

  @decimal()
  fxToBase!: number;

  @text({ max: 200 })
  holidays!: string;

  @text({ max: 64, optional: true })
  hostSub?: string;

  @text({ max: 100, optional: true })
  hostName?: string;
}
