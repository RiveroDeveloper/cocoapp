import type { FeatureCollection } from "geojson";
import { useRecurso } from "./useRecurso";

export const useLotes = (activo = true) => useRecurso<FeatureCollection>("/lotes/", activo);
