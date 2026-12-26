import L from "leaflet";
import type { Estado } from "../types/domain";

// Contorno de los árboles sin frutos. Los demás usan un retrato del modelo 3D de su estado.
export const MAZORCA = {
  cuerpo: "M16 5c5 1 7.5 6.500 7.500 12S20 28.500 16 31c-4-2.500-7.500-8.500-7.500-14S11 6 16 5Z",
  tallo: "M16 5V1.500",
  surcos: "M13.500 8c-1.800 6-1.600 13 .7 19M18.500 8c1.800 6 1.600 13-.7 19",
};

export const imagenMazorca = (estado: Estado) => `${import.meta.env.BASE_URL}cacaos/${estado}.webp`;

const iconos = new Map<Estado | null, L.DivIcon>();

export function iconoArbol(estado: Estado | null): L.DivIcon {
  let icono = iconos.get(estado);
  if (!icono) {
    const dibujo = estado
      ? `<img src="${imagenMazorca(estado)}" alt="" draggable="false">`
      : `<svg viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(32 16 16)"><path class="mazorca__tallo" d="${MAZORCA.tallo}"/><path class="mazorca__cuerpo" d="${MAZORCA.cuerpo}"/><path class="mazorca__surcos" d="${MAZORCA.surcos}"/></g></svg>`;
    icono = L.divIcon({
      className: estado ? "arbol" : "arbol arbol--vacio",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `<span class="mazorca">${dibujo}</span>`,
    });
    iconos.set(estado, icono);
  }
  return icono;
}

export function iconoEtiqueta(nombre: string): L.DivIcon {
  const span = document.createElement("span");
  span.textContent = nombre;
  return L.divIcon({ className: "etiqueta-lote", iconSize: [80, 20], iconAnchor: [40, 10], html: span });
}
