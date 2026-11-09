import { Route, Routes } from 'react-router-dom';
import { AdminBookingsPage } from '@/admin/AdminBookingsPage';
import { DeviceEventsPage } from '@/admin/DeviceEventsPage';
import { DoorSimulatorPage } from '@/admin/DoorSimulatorPage';
import { FacilitiesPage } from '@/admin/FacilitiesPage';
import { TagsPage } from '@/admin/TagsPage';
import { UsersPage } from '@/admin/UsersPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

/**
 * Verwaltung (nur Admin, geschützt in App.tsx unter `verwaltung/*`). Die Unterseiten stehen hier
 * als eigene Routen, ihre Titel zusätzlich in `navigation.ts` (`pages`). Eine unbekannte Adresse
 * unter /verwaltung zeigt „Seite nicht gefunden“ statt still die Startseite.
 */
export function AdminPage() {
  return (
    <Routes>
      <Route index element={<FacilitiesPage />} />
      <Route path="tags" element={<TagsPage />} />
      <Route path="buchungen" element={<AdminBookingsPage />} />
      <Route path="tuersystem" element={<DoorSimulatorPage />} />
      <Route path="ereignislog" element={<DeviceEventsPage />} />
      <Route path="nutzer" element={<UsersPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
