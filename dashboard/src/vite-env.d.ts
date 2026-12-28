/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_API_TOKEN: string;
  readonly VITE_GITHUB_CLIENT_ID?: string;
  readonly VITE_GITHUB_ALLOWED_USER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
