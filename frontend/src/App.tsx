import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/auth/RequireAuth';
import { Layout } from '@/components/Layout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { RouteAnnouncer } from '@/components/RouteAnnouncer';
import { ServiceWorkerBridge } from '@/notifications/ServiceWorkerBridge';
import { AccountPage } from '@/pages/AccountPage';
import { LoginPage } from '@/pages/LoginPage';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RoomsPage } from '@/pages/RoomsPage';

// Die Raumseite lädt beim ersten Öffnen nach: Sie bringt Rechnen und Buchungsdialog der Timeline
// mit, die Startseite (Raumliste) bleibt schlank. Die installierte App hat sie im Cache.
const RoomDetailPage = lazy(() =>
  import('@/pages/RoomDetailPage').then((module) => ({ default: module.RoomDetailPage })),
);

// Türanzeige für ein Tablet an der Tür: eigener Vollbild-Rahmen, ohne Anmeldung, lädt nach.
const DisplayPage = lazy(() =>
  import('@/pages/DisplayPage').then((module) => ({ default: module.DisplayPage })),
);

// Komponenten-Schaufenster nur im Entwicklungsbuild; im Produktionsbuild landet es nicht im Bundle.
const UiShowcasePage = import.meta.env.DEV ? lazy(() => import('@/pages/UiShowcasePage')) : null;

// Die Verwaltung braucht nur ein Admin; sie lädt erst beim Öffnen und bleibt aus dem Startpaket
const AdminPage = lazy(() =>
  import('@/pages/AdminPage').then((module) => ({ default: module.AdminPage })),
);

// Ebenso die Statistik, und mit ihr Recharts (eigenes Paket „charts“, vite.config.ts)
const StatisticsPage = lazy(() =>
  import('@/pages/StatisticsPage').then((module) => ({ default: module.StatisticsPage })),
);

export function App() {
  return (
    <>
      <RouteAnnouncer />
      {/* Push und Tipp auf eine Mitteilung aus dem Service Worker (INT-34) */}
      <ServiceWorkerBridge />
      <Routes>
        <Route path="login" element={<LoginPage />} />
        {/* Außerhalb von RequireAuth und Layout: kein Login, kein Header, keine Weiterleitung. Alles
            unter /display gehört der Türanzeige, auch eine falsche Adresse (sie sagt das selbst). */}
        <Route
          path="display/*"
          element={
            // Ohne Rahmen der App: eigene Fehlergrenze, die Meldung steht dann in einem eigenen main
            <ErrorBoundary standalone>
              <Suspense fallback={null}>
                <DisplayPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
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
          <Route path="konto" element={<AccountPage />} />
          <Route
            path="verwaltung/*"
            element={
              <RequireAuth roles={['ADMIN']}>
                <Suspense fallback={null}>
                  <AdminPage />
                </Suspense>
              </RequireAuth>
            }
          />
          <Route
            path="statistik"
            element={
              <RequireAuth roles={['ADMIN']}>
                <Suspense fallback={null}>
                  <StatisticsPage />
                </Suspense>
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
