import type { PathOptions, PolylineOptions } from "leaflet";

// Leaflet dibuja sobre la foto satelital, que es la misma en ambos temas.
// La línea es opaca: así un límite compartido se ve igual que uno exterior.
export const loteStyle = (activo: boolean): PolylineOptions => ({
  className: "trazo-lote",
  // Sin simplificar, los lotes vecinos comparten exactamente la misma línea.
  smoothFactor: 0,
  color: "#c3d3c8",
  opacity: 1,
  weight: 1.5,
  fillColor: "#a9d6bd",
  fillOpacity: activo ? 0.22 : 0.07,
});

/** Contorno del lote activo, por encima de las líneas de sus vecinos. */
export const contornoStyle = (): PolylineOptions => ({
  smoothFactor: 0,
  color: "#ffffff",
  weight: 2.5,
  fill: false,
  interactive: false,
});

export const cultivoStyle = (): PathOptions => ({
  className: "trazo-cultivo",
  color: "#e6f1ea",
  opacity: 0.3,
  weight: 1,
  fillColor: "#e6f1ea",
  fillOpacity: 0.07,
  interactive: false,
});
