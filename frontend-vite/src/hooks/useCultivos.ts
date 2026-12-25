import type { FeatureCollection } from "geojson";
import { useRecurso } from "./useRecurso";

export const useCultivos = (activo = true) => useRecurso<FeatureCollection>("/cultivos/", activo);
