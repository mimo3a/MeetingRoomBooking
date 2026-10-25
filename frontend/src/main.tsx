import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from '@/App';
import { retryOnceUnlessTimeout } from '@/api/client';
import { AuthProvider } from '@/auth/AuthContext';
import { Toaster } from '@/components/ui/Toaster';
import '@/index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Standard: beim Zurückkehren in die App neu laden. Das Polling (CLAUDE.md: 10–30 s) setzt
      // jede Abfrage mit Live-Daten selbst über `refetchInterval` (Raumliste, Raumseite, Belegung,
      // Türanzeige: 15 s)
      refetchOnWindowFocus: true,
      staleTime: 10_000,
      // Einmal nachfassen, nach dem Zeitlimit nicht (sonst stünde der Fehler erst nach 41 s da)
      retry: retryOnceUnlessTimeout,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
