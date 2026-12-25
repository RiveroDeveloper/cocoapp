import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { FincaVista } from "../types/domain";
import { pedir } from "../utils/api";
import { avisosDeFinca, type Aviso } from "../utils/notifications";
import { useAuth } from "./useAuth";
import { useRecurso } from "./useRecurso";

const CLAVE = "cocoaApp_avisos";

interface Memoria {
  leidos: string[];
  borrados: string[];
}

function leerMemoria(): Memoria {
  try {
    const m = JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Partial<Memoria>;
    return {
      leidos: Array.isArray(m.leidos) ? m.leidos : [],
      borrados: Array.isArray(m.borrados) ? m.borrados : [],
    };
  } catch {
    return { leidos: [], borrados: [] };
  }
}

export function useNotifications(finca: FincaVista, listo: boolean, activo: boolean, minutosEntreCargas: number | null) {
  const { demo } = useAuth();
  const { data: remotas, recargar } = useRecurso<Aviso[]>("/notifications/", activo, minutosEntreCargas);
  const [memoria, setMemoria] = useState(leerMemoria);

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(memoria));
    } catch {
      // Sin almacenamiento, la memoria dura lo que dure la pestaña.
    }
  }, [memoria]);

  const calculados = useMemo(() => (activo ? avisosDeFinca(finca) : []), [activo, finca]);

  const avisos = useMemo<Aviso[]>(() => {
    if (!activo) return [];
    const recientes = [...(remotas ?? [])].sort((a, b) => (b.timestamp ?? "").localeCompare(a.timestamp ?? ""));
    return [...calculados.map((a) => ({ ...a, read: false })), ...recientes]
      .filter((a) => !memoria.borrados.includes(a.id))
      .map((a) => ({ ...a, read: a.read || memoria.leidos.includes(a.id) }));
  }, [activo, calculados, remotas, memoria]);

  // Avisa solo de frutos enfermos que aparecen después de la primera carga.
  const conocidos = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!listo || !activo) return;
    const enfermos = calculados.filter((a) => a.type === "error");
    if (conocidos.current) {
      for (const a of enfermos) {
        if (!conocidos.current.has(a.id)) toast.error(a.title, { description: a.message });
      }
    }
    conocidos.current = new Set(enfermos.map((a) => a.id));
  }, [activo, calculados, listo]);

  // En la demo sin cuenta, leer o borrar un aviso solo cambia este navegador.
  const esRemota = (id: string) => !demo && !!remotas?.some((r) => r.id === id);

  const marcar = async (campo: keyof Memoria, ids: string[], enviar: () => Promise<unknown>) => {
    setMemoria((m) => ({ ...m, [campo]: [...new Set([...m[campo], ...ids])] }));
    const suyas = ids.filter(esRemota);
    if (!suyas.length) return;
    try {
      await enviar();
    } catch {
      setMemoria((m) => ({ ...m, [campo]: m[campo].filter((id) => !suyas.includes(id)) }));
      toast.error("No se pudo guardar el cambio. Inténtalo de nuevo.");
    }
  };

  return {
    avisos,
    recargar,
    sinLeer: avisos.filter((a) => !a.read).length,
    marcarLeido: (id: string) => marcar("leidos", [id], () => pedir(`/notifications/${id}/read/`, { method: "PUT" })),
    marcarTodos: () =>
      marcar(
        "leidos",
        avisos.filter((a) => !a.read).map((a) => a.id),
        () => pedir("/notifications/mark-all-read/", { method: "PUT" })
      ),
    borrar: (id: string) => marcar("borrados", [id], () => pedir(`/notifications/${id}/`, { method: "DELETE" })),
  };
}

export type Avisos = ReturnType<typeof useNotifications>;
