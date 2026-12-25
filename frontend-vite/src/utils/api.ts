export const USA_MUESTRA = import.meta.env.DEV && import.meta.env.VITE_DATOS_MUESTRA === "true";

export const AUTH_DISABLED = import.meta.env.VITE_AUTH_DISABLED === "true";

// El plan gratuito del servidor se duerme: la primera respuesta puede tardar cerca de un minuto.
const ESPERA_MS = 90_000;

const base = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

type Muestra = typeof import("../data/muestra.json");

const RUTAS_MUESTRA: Record<string, (m: Muestra) => unknown> = {
  "/arboles/": (m) => m.arboles,
  "/cultivos/": (m) => m.cultivos,
  "/lotes/": (m) => m.lotes,
  "/notifications/": () => [],
};

export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  if (import.meta.env.DEV && USA_MUESTRA) {
    const muestra = (await import("../data/muestra.json")).default as unknown as Muestra;
    return RUTAS_MUESTRA[ruta]?.(muestra) as T;
  }

  if (!base) throw new Error("Falta configurar la dirección del servidor (VITE_API_URL).");

  const limite = AbortSignal.timeout(ESPERA_MS);
  const signal = opciones.signal ? AbortSignal.any([opciones.signal, limite]) : limite;
  let res: Response;
  try {
    res = await fetch(base + ruta, { ...opciones, signal });
  } catch (err) {
    if (opciones.signal?.aborted) throw err;
    throw new Error(limite.aborted ? "El servidor tardó demasiado en responder." : "No hay conexión con el servidor.");
  }
  if (!res.ok) throw new Error(`El servidor respondió con un error (${res.status}).`);
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error("El servidor respondió con datos que no se pueden leer.");
  }
}
