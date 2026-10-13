/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** "true" zeigt auf der Login-Seite Testzugänge (Demo). */
  readonly VITE_SHOW_DEMO_USERS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
