/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** `true`: Schnell-Login mit den Demo-Konten auf der Anmeldeseite (INT-102) */
  readonly VITE_DEMO_LOGINS?: string;
  /** SHA-256 (hex) des Zugangspassworts für den Schnell-Login, leer = keine Abfrage (INT-102) */
  readonly VITE_DEMO_PASSPHRASE_SHA256?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
