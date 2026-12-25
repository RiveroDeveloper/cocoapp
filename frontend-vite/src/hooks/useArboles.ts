import type { Arbol } from "../types/db";
import { useRecurso } from "./useRecurso";

export const useArboles = (activo: boolean, minutosEntreCargas: number | null) =>
  useRecurso<{ arboles: Arbol[] }>("/arboles/", activo, minutosEntreCargas);
