import { Compass, Globe2, Info, Package, Printer, Radio } from 'lucide-react';
import type { ReactNode } from 'react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const navIcons: Record<string, ReactNode> = {
  '/': <Globe2 />,
  '/meridian': <Compass />,
  '/relay': <Radio />,
  '/parcel-run': <Package />,
  '/dial-in': <Printer />,
  '/about': <Info />,
};

mountApp({ ...config, nav: config.nav.map((item) => ({ ...item, icon: navIcons[item.to] })) }, <App />);
