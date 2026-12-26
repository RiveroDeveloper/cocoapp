import L from "leaflet";

export const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const esMovil = () => window.matchMedia("(max-width: 760px)").matches;

/** Parte del mapa que no tapan los paneles, en píxeles desde cada borde. */
export function margenes() {
  const m = { top: 24, right: 24, bottom: 24, left: 24 };
  const caja = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
  const barra = caja(".barra");
  const dock = caja(".dock");
  const panel = caja(".panel");
  const filtro = caja(".filtro");
  const tarjeta = caja(".tarjeta");
  if (barra) m.top = barra.bottom + 12;
  if (filtro && esMovil()) m.top = Math.max(m.top, filtro.bottom + 12);
  if (dock) m.bottom = window.innerHeight - dock.top + 12;
  if (panel) {
    if (esMovil()) m.bottom = window.innerHeight - panel.top + 12;
    else m.left = panel.right + 24;
  }
  if (tarjeta) {
    if (esMovil()) m.bottom = window.innerHeight - tarjeta.top + 12;
    else m.right = window.innerWidth - tarjeta.left + 24;
  }
  return m;
}

export function encuadrar(map: L.Map, limites: L.LatLngBounds, animar: boolean) {
  const m = margenes();
  const opciones = {
    paddingTopLeft: [m.left, m.top] as L.PointTuple,
    paddingBottomRight: [m.right, m.bottom] as L.PointTuple,
    maxZoom: 19,
  };
  if (animar && !sinMovimiento()) map.flyToBounds(limites, { ...opciones, duration: 0.7 });
  else map.fitBounds(limites, { ...opciones, animate: false });
}

/** Lleva un punto al centro de la zona visible, con aire arriba para su ficha. */
export function volarA(map: L.Map, punto: L.LatLngExpression, zoomMinimo: number) {
  const zoom = Math.max(map.getZoom(), zoomMinimo);
  const m = margenes();
  const { x, y } = map.getSize();
  const alto = Math.min(140, (y - m.top - m.bottom) / 4);
  const meta = L.point((m.left + x - m.right) / 2, (m.top + y - m.bottom) / 2 + alto);
  const centro = map.unproject(map.project(punto, zoom).add(L.point(x / 2, y / 2)).subtract(meta), zoom);
  if (sinMovimiento()) map.setView(centro, zoom, { animate: false });
  else map.flyTo(centro, zoom, { duration: 0.8 });
}

/** Mueve lo mínimo para que la ficha abierta quepa en la zona visible. */
export function mostrarFicha(map: L.Map) {
  const ficha = map.getContainer().querySelector(".leaflet-popup-content-wrapper")?.getBoundingClientRect();
  if (!ficha) return;
  const m = margenes();
  const { x, y } = map.getSize();
  const ajuste = (ini: number, fin: number, min: number, max: number) =>
    ini < min ? ini - min : fin > max ? fin - max : 0;
  const dx = ajuste(ficha.left, ficha.right, m.left - 8, x - m.right + 8);
  const dy = ajuste(ficha.top, ficha.bottom, m.top, y - m.bottom);
  if (dx || dy) map.panBy([dx, dy], { animate: !sinMovimiento(), duration: 0.35 });
}
