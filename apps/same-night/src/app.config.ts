/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Organiser' },
  { sub: 'demo-host-lon', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'London Host' },
  { sub: 'demo-host-syd', name: 'Mina Cho', email: 'mina@example.com', isAdmin: false, role: 'Sydney Host' },
  { sub: 'demo-viewer', name: 'Jordan Lee', email: 'jordan@example.com', isAdmin: false, role: 'Viewer' },
];

export const config: AppConfig<Schema> = {
  appId: 'same-night',
  title: 'Same Night',
  tagline: 'Hybrid party across global time zones',
  accent: 'indigo',
  logoPaths: [
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
    'M12 2a7 10 0 0 1 0 20',
    'M2.5 12h19',
    'M16.5 8.5h1.5v1.5h-1.5Z',
    'M7 14.5h1.5V16H7Z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Terminator', end: true },
    { to: '/meridian', label: 'Meridian' },
    { to: '/relay', label: 'Relay' },
    { to: '/parcel-run', label: 'Parcel run' },
    { to: '/dial-in', label: 'Dial-in card' },
    { to: '/about', label: 'About' },
  ],
};
