import type { Feature, Geometry } from "geojson";

export type Estado = "inmaduro" | "transicion" | "maduro" | "enfermo" | "desconocido";

export type Conteo = Record<Estado, number>;

export interface FrutoVista {
  id: string;
  especie: string;
  estado: Estado;
}

export interface ArbolVista {
  id: string;
  /** "Árbol 15" */
  nombre: string;
  /** "Cultivo C15" */
  cultivo: string;
  loteId: string | null;
  lote: string;
  /** [latitud, longitud] */
  posicion: [number, number] | null;
  frutos: FrutoVista[];
  conteo: Conteo;
  /** Estado que da color a la mazorca del mapa. null si no tiene frutos. */
  estado: Estado | null;
}

export interface LoteVista {
  id: string;
  nombre: string;
  finca: string;
  administrativo: boolean;
  feature: Feature<Geometry> | null;
  arboles: ArbolVista[];
  conteo: Conteo;
  total: number;
}

export interface FincaVista {
  nombre: string;
  lotes: LoteVista[];
  arboles: ArbolVista[];
  conteo: Conteo;
  total: number;
}
