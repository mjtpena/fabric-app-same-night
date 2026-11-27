import { AppMarker } from './AppMarker.js';
import { Delivery } from './Delivery.js';
import { Gathering } from './Gathering.js';
import { Office } from './Office.js';
import { Person } from './Person.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Gathering: Gathering;
  Office: Office;
  Delivery: Delivery;
};

export const schema = [Person, AppMarker, Gathering, Office, Delivery];
