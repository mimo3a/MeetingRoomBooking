import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/auth/RequireAuth';
import { Layout } from '@/components/Layout';
import { RouteAnnouncer } from '@/components/RouteAnnouncer';
import { AdminPage } from '@/pages/AdminPage';
import { LoginPage } from '@/pages/LoginPage';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RoomsPage } from '@/pages/RoomsPage';
import { StatisticsPage } from '@/pages/StatisticsPage';

// Die Raumseite lädt beim ersten Öffnen nach: Sie bringt Rechnen und Buchungsdialog der Timeline
// mit, die Startseite (Raumliste) bleibt schlank. Die installierte App hat sie im Cache.
const RoomDetailPage = lazy(() =>
  import('@/pages/RoomDetailPage').then((module) => ({ default: module.RoomDetailPage })),
);

// Komponenten-Schaufenster nur im Entwicklungsbuild; im Produktionsbuild landet es nicht im Bundle.
const UiShowcasePage = import.meta.env.DEV ? lazy(() => import('@/pages/UiShowcasePage')) : null;

export function App() {
  return (
    <>
      <RouteAnnouncer />
      <Routes>
        <Route path="login" element={<LoginPage />} />
        {UiShowcasePage && (
          <Route
            path="ui"
            element={
              <Suspense fallback={null}>
                <UiShowcasePage />
              </Suspense>
            }
          />
        )}
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<RoomsPage />} />
          <Route
            path="raeume/:roomId"
            element={
              <Suspense fallback={null}>
                <RoomDetailPage />
              </Suspense>
            }
          />
          <Route path="buchungen" element={<MyBookingsPage />} />
          <Route
            path="verwaltung/*"
            element={
              <RequireAuth roles={['ADMIN']}>
                <AdminPage />
              </RequireAuth>
            }
          />
          <Route
            path="statistik"
            element={
              <RequireAuth roles={['ADMIN']}>
                <StatisticsPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
