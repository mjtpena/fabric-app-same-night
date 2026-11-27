import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { Delivery, DeliveryStatus, Gathering, Office, Schema } from '../model';
import { computeOrderBy } from './rules';

export class RuleError extends Error {
  category = 'validation';
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  category = 'permission';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export interface WorkspaceData {
  gathering: Gathering | null;
  offices: Office[];
  deliveries: Delivery[];
}

export async function loadWorkspace(store: DataStore<Schema>): Promise<WorkspaceData> {
  const [gatherings, offices, deliveries] = await Promise.all([
    store.repo('Gathering').list(),
    store.repo('Office').list(),
    store.repo('Delivery').list(),
  ]);
  const gathering = gatherings[0] ?? null;
  const scopedOffices = gathering ? offices.filter((o) => o.gatheringId === gathering.id) : offices;
  const officeIds = new Set(scopedOffices.map((o) => o.id));
  const scopedDeliveries = deliveries.filter((d) => officeIds.has(d.officeId));
  return {
    gathering,
    offices: scopedOffices.sort((a, b) => a.city.localeCompare(b.city)),
    deliveries: scopedDeliveries.sort((a, b) => a.personName.localeCompare(b.personName)),
  };
}

export async function updateGatheringSlot(
  store: DataStore<Schema>,
  actor: Person,
  gathering: Gathering,
  nextStartUtc: string,
): Promise<Gathering> {
  if (!actor.isAdmin && actor.sub !== gathering.organiserSub) {
    throw new PermissionError('Only the gathering organiser can change the global party slot.');
  }
  const d = new Date(nextStartUtc);
  if (Number.isNaN(d.getTime())) {
    throw new RuleError('Invalid UTC timestamp.');
  }
  return store.repo('Gathering').update(gathering.id, { startUtc: d.toISOString() });
}

export async function assignOfficeHost(
  store: DataStore<Schema>,
  actor: Person,
  office: Office,
  hostSub: string,
  hostName: string,
): Promise<Office> {
  if (!actor.isAdmin && actor.sub !== office.organiserSub && actor.sub !== office.hostSub) {
    throw new PermissionError('Only the organiser or current office host can update the host.');
  }
  if (!hostName.trim()) {
    throw new RuleError('Host name is required.');
  }
  return store.repo('Office').update(office.id, { hostSub: hostSub.trim(), hostName: hostName.trim() });
}

export async function createDelivery(
  store: DataStore<Schema>,
  actor: Person,
  gathering: Gathering,
  office: Office,
  input: { personName: string; region: string; vendor: string; cost: number },
): Promise<Delivery> {
  if (!actor.isAdmin && actor.sub !== office.organiserSub && actor.sub !== office.hostSub) {
    throw new PermissionError('Only the organiser or office host can add deliveries.');
  }
  if (input.personName.trim().length < 2) {
    throw new RuleError('Recipient name must be at least 2 characters.');
  }
  if (input.cost < 0) {
    throw new RuleError('Delivery cost cannot be negative.');
  }
  const orderBy = computeOrderBy(gathering.startUtc, office.tzId, office.holidays);
  return store.repo('Delivery').create({
    officeId: office.id,
    organiserSub: office.organiserSub,
    hostSub: office.hostSub,
    personName: input.personName.trim(),
    region: input.region.trim() || office.city,
    vendor: input.vendor.trim() || 'Local Artisan Bakery',
    status: 'planned',
    orderBy,
    cost: input.cost,
  });
}

export async function updateDeliveryStatus(
  store: DataStore<Schema>,
  actor: Person,
  delivery: Delivery,
  status: DeliveryStatus,
): Promise<Delivery> {
  if (!actor.isAdmin && actor.sub !== delivery.organiserSub && actor.sub !== delivery.hostSub) {
    throw new PermissionError('Only the organiser or office host can update delivery status.');
  }
  return store.repo('Delivery').update(delivery.id, { status });
}
