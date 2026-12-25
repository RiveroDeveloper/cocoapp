import type { FincaVista } from "../types/domain";
import { contarEstado, plural } from "./estados";

export type NotificationType = "error" | "warning" | "info" | "success";

export interface Aviso {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Solo los avisos del servidor traen fecha. */
  timestamp?: string;
  read: boolean;
  arbolId?: string;
  loteId?: string;
}

/**
 * Avisos calculados con los datos del mapa. El id incluye la cantidad para que
 * un aviso ya leído vuelva a aparecer si el número cambia.
 */
export function avisosDeFinca(finca: FincaVista): Omit<Aviso, "read">[] {
  const enfermos = finca.arboles
    .filter((a) => a.conteo.enfermo > 0)
    .map((a) => ({
      id: `enfermo:${a.id}:${a.conteo.enfermo}`,
      type: "error" as const,
      title: `${plural(a.conteo.enfermo, "fruto enfermo", "frutos enfermos")} en ${a.nombre}`,
      message: `${a.lote}, ${a.cultivo}. De ${plural(a.frutos.length, "fruto", "frutos")} en total.`,
      arbolId: a.id,
    }));

  const maduros = finca.lotes
    .filter((l) => l.conteo.maduro > 0)
    .sort((a, b) => b.conteo.maduro - a.conteo.maduro)
    .map((l) => ({
      id: `maduro:${l.id}:${l.conteo.maduro}`,
      type: "success" as const,
      title: `${plural(l.conteo.maduro, "fruto maduro", "frutos maduros")} en ${l.nombre}`,
      message: `De ${plural(l.total, "fruto", "frutos")}. ${contarEstado(l.conteo.transicion, "transicion")}.`,
      loteId: l.id,
    }));

  return [...enfermos, ...maduros];
}

export function haceCuanto(fecha: string): string {
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60_000);
  if (!Number.isFinite(minutos)) return "";
  if (minutos < 1) return "Ahora";
  if (minutos < 60) return `Hace ${minutos} min`;
  if (minutos < 1440) return `Hace ${Math.floor(minutos / 60)} h`;
  return `Hace ${plural(Math.floor(minutos / 1440), "día", "días")}`;
}
