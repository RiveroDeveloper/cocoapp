/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** "true" abre la demo sin pedir cuenta. */
  readonly VITE_AUTH_DISABLED?: string;
  /** "true" usa src/data/muestra.json. Solo funciona con el servidor de desarrollo. */
  readonly VITE_DATOS_MUESTRA?: string;
}
