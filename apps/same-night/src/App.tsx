import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { DialInPage } from './pages/DialInPage';
import { HomePage } from './pages/HomePage';
import { MeridianPage } from './pages/MeridianPage';
import { ParcelRunPage } from './pages/ParcelRunPage';
import { RelayPage } from './pages/RelayPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell immersive><HomePage /></AppShell>} />
      <Route path="/meridian" element={<AppShell><MeridianPage /></AppShell>} />
      <Route path="/relay" element={<AppShell><RelayPage /></AppShell>} />
      <Route path="/parcel-run" element={<AppShell><ParcelRunPage /></AppShell>} />
      <Route path="/dial-in" element={<AppShell><DialInPage /></AppShell>} />
      <Route path="/about" element={<AppShell><AboutPage /></AppShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
