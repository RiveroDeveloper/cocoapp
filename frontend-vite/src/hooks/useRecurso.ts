import { useCallback, useEffect, useRef, useState } from "react";
import { pedir } from "../utils/api";

interface Recurso<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/** Lee una ruta del backend. Si una recarga falla, conserva los datos anteriores. */
export function useRecurso<T>(ruta: string, activo = true, minutosEntreCargas: number | null = null) {
  const [estado, setEstado] = useState<Recurso<T>>({ data: null, loading: activo, error: null });
  const control = useRef<AbortController | null>(null);

  const recargar = useCallback(async () => {
    control.current?.abort();
    const actual = new AbortController();
    control.current = actual;
    setEstado((e) => ({ ...e, loading: true }));
    try {
      const data = await pedir<T>(ruta, { signal: actual.signal });
      if (!actual.signal.aborted) setEstado({ data, loading: false, error: null });
    } catch (err) {
      if (actual.signal.aborted) return;
      setEstado((e) => ({ ...e, loading: false, error: err instanceof Error ? err.message : "Error desconocido" }));
    }
  }, [ruta]);

  useEffect(() => {
    if (!activo) return;
    void recargar();
    return () => control.current?.abort();
  }, [activo, recargar]);

  useEffect(() => {
    if (!activo || !minutosEntreCargas) return;
    const id = setInterval(() => {
      if (!document.hidden) void recargar();
    }, minutosEntreCargas * 60_000);
    return () => clearInterval(id);
  }, [activo, minutosEntreCargas, recargar]);

  return { ...estado, recargar };
}
