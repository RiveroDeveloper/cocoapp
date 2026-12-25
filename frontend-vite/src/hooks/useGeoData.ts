import { useCallback, useMemo } from "react";
import { construirFinca } from "../utils/modelo";
import { useArboles } from "./useArboles";
import { useCultivos } from "./useCultivos";
import { useLotes } from "./useLotes";

/**
 * Única fuente de datos de la app: el mapa, las zonas, las estadísticas y los
 * avisos salen de aquí, así que sus cifras siempre coinciden.
 */
export function useGeoData(activo: boolean, minutosEntreCargas: number | null) {
  // Solo se recargan los árboles y sus frutos: los límites del terreno no cambian de un minuto a otro.
  const arboles = useArboles(activo, minutosEntreCargas);
  const cultivos = useCultivos(activo);
  const lotes = useLotes(activo);

  const { recargar: recargarArboles } = arboles;
  const { recargar: recargarCultivos } = cultivos;
  const { recargar: recargarLotes } = lotes;
  const recargar = useCallback(
    () => Promise.all([recargarArboles(), recargarCultivos(), recargarLotes()]),
    [recargarArboles, recargarCultivos, recargarLotes]
  );

  const finca = useMemo(
    () => construirFinca(arboles.data?.arboles ?? [], cultivos.data, lotes.data),
    [arboles.data, cultivos.data, lotes.data]
  );

  const fallas = [
    arboles.error && "los árboles",
    cultivos.error && "los cultivos",
    lotes.error && "los lotes",
  ].filter((f): f is string => !!f);

  return {
    finca,
    cultivos: cultivos.data,
    cargando: arboles.loading || cultivos.loading || lotes.loading,
    /** Hay árboles en memoria, aunque la última recarga haya fallado. */
    listo: arboles.data !== null,
    completo: arboles.data !== null && cultivos.data !== null && lotes.data !== null,
    fallas,
    error: arboles.error ?? cultivos.error ?? lotes.error,
    recargar,
  };
}

export type GeoData = ReturnType<typeof useGeoData>;
