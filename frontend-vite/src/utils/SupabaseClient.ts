import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | null = null;

/** Se crea al primer uso: la demo sin cuenta no lo necesita ni lo descarga. */
export function getSupabase(): SupabaseClient {
  if (cliente) return cliente;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el .env");
  }
  cliente = createClient(url, anonKey);
  return cliente;
}
