import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RoomsPage } from '@/pages/RoomsPage';

// Komponenten-Schaufenster nur im Entwicklungsbuild; im Produktionsbuild landet es nicht im Bundle.
const UiShowcasePage = import.meta.env.DEV ? lazy(() => import('@/pages/UiShowcasePage')) : null;

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<RoomsPage />} />
        <Route path="buchungen" element={<MyBookingsPage />} />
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
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
