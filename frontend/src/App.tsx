import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/auth/RequireAuth';
import { Layout } from '@/components/Layout';
import { RouteAnnouncer } from '@/components/RouteAnnouncer';
import { AdminPage } from '@/pages/AdminPage';
import { LoginPage } from '@/pages/LoginPage';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RoomDetailPage } from '@/pages/RoomDetailPage';
import { RoomsPage } from '@/pages/RoomsPage';
import { StatisticsPage } from '@/pages/StatisticsPage';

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
          <Route path="raeume/:roomId" element={<RoomDetailPage />} />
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
