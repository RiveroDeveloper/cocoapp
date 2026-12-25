import type { Estado } from "../../types/domain";

/** Los tonos se definen en styles/index.css, con una versión para cada tema. */
export const COLORS: Record<Estado, string> = {
  inmaduro: "var(--inmaduro)",
  transicion: "var(--transicion)",
  maduro: "var(--maduro)",
  enfermo: "var(--enfermo)",
  desconocido: "var(--desconocido)",
};
