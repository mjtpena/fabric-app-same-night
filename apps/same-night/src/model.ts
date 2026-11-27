import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type OfficeMode = 'in-person' | 'watch-party' | 'remote-only';
export type DeliveryStatus = 'planned' | 'ordered' | 'dispatched' | 'delivered' | 'missed';

export interface Gathering {
  id: string;
  gatheringName: string;
  startUtc: string;
  durationMin: number;
  windowStartMin: number;
  windowEndMin: number;
  stipendCapBase: number;
  budgetBase: number;
  baseCurrency: string;
  organiserSub: string;
}

export interface Office {
  id: string;
  gatheringId: string;
  organiserSub: string;
  city: string;
  country: string;
  tzId: string;
  headcount: number;
  remoteCount: number;
  mode: OfficeMode;
  stipend: number;
  currency: string;
  fxToBase: number;
  holidays: string;
  hostSub: string | null;
  hostName: string | null;
}

export interface Delivery {
  id: string;
  officeId: string;
  organiserSub: string;
  hostSub: string | null;
  personName: string;
  region: string;
  vendor: string;
  status: DeliveryStatus;
  orderBy: string;
  cost: number;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Gathering: Gathering;
  Office: Office;
  Delivery: Delivery;
};

export const limits = {
  gatheringName: { min: 3, max: 80 },
  baseCurrency: { max: 3 },
  city: { min: 2, max: 60 },
  country: { max: 2 },
  tzId: { max: 40 },
  holidays: { max: 200 },
  hostName: { max: 100 },
  personName: { min: 2, max: 100 },
  region: { max: 40 },
  vendor: { max: 60 },
} as const;

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Gathering: {
    name: 'Gathering',
    fields: {
      id: 'uuid',
      gatheringName: 'text',
      startUtc: 'date',
      durationMin: 'int',
      windowStartMin: 'int',
      windowEndMin: 'int',
      stipendCapBase: 'decimal',
      budgetBase: 'decimal',
      baseCurrency: 'text',
      organiserSub: 'text',
    },
  },
  Office: {
    name: 'Office',
    fields: {
      id: 'uuid',
      gatheringId: 'uuid',
      organiserSub: 'text',
      city: 'text',
      country: 'text',
      tzId: 'text',
      headcount: 'int',
      remoteCount: 'int',
      mode: 'set',
      stipend: 'decimal',
      currency: 'text',
      fxToBase: 'decimal',
      holidays: 'text',
      hostSub: 'text',
      hostName: 'text',
    },
  },
  Delivery: {
    name: 'Delivery',
    fields: {
      id: 'uuid',
      officeId: 'uuid',
      organiserSub: 'text',
      hostSub: 'text',
      personName: 'text',
      region: 'text',
      vendor: 'text',
      status: 'set',
      orderBy: 'date',
      cost: 'decimal',
    },
  },
};
