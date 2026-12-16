/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HERO_FRAMES_MANIFEST?: string;
  readonly VITE_WHATSAPP_NUMBER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
