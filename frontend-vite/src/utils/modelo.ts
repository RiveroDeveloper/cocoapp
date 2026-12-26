import type { FeatureCollection, Geometry, Position } from "geojson";
import type { Arbol } from "../types/db";
import type { ArbolVista, FincaVista, LoteVista } from "../types/domain";
import { contar, estadoPrincipal, leerEstado, sumar, totalDe } from "./estados";

type Punto = [number, number];

const porNombre = (a: { nombre: string }, b: { nombre: string }) =>
  a.nombre.localeCompare(b.nombre, "es", { numeric: true });

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const clave = (v: unknown) => texto(v).toLowerCase();

function poligonos(geo: Geometry | null | undefined): Position[][][] {
  if (geo?.type === "Polygon") return [geo.coordinates];
  if (geo?.type === "MultiPolygon") return geo.coordinates;
  return [];
}

/** Bordes de una geometría, en [longitud, latitud]. */
export const anillos = (geo: Geometry | null | undefined): Position[][] => poligonos(geo).flat();

function enAnillo([x, y]: Punto, anillo: Position[]) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/** El primer anillo es el borde; los demás son huecos. */
export const contiene = (geo: Geometry | null | undefined, punto: Punto) =>
  poligonos(geo).some(([borde, ...huecos]) => enAnillo(punto, borde) && !huecos.some((h) => enAnillo(punto, h)));

export function centro(geo: Geometry | null | undefined): Punto | null {
  const borde = poligonos(geo)[0]?.[0];
  if (!borde?.length) return null;
  const suma = borde.reduce<Punto>((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
  return [suma[0] / borde.length, suma[1] / borde.length];
}

/** Distancia de un punto al segmento ab. */
function aSegmento(x: number, y: number, [ax, ay]: Position, [bx, by]: Position) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + t * dx - x, ay + t * dy - y);
}

// El nombre es más ancho que alto: los obstáculos a los lados cuentan como más cercanos.
const ANCHO = 0.55;

/**
 * Punto del lote más alejado de árboles y bordes: ahí se lee mejor su nombre.
 * `copa` es lo que cada árbol tapa hacia el norte en la vista 3D, en grados.
 */
export function puntoEtiqueta(lote: LoteVista, copa = 0): [number, number] | null {
  const bordes = poligonos(lote.feature?.geometry).map((p) => p[0]);
  if (!bordes.length) return null;
  const vertices = bordes.flat();
  const xs = vertices.map((p) => p[0]);
  const ys = vertices.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const arboles = lote.arboles.flatMap((a) => (a.posicion ? [a.posicion, [a.posicion[0] + copa, a.posicion[1]] as [number, number]] : []));
  const estrecho = (p: Position): Position => [p[0] * ANCHO, p[1]];
  const lados = bordes.flatMap((b) => b.slice(1).map((p, i) => [estrecho(b[i]), estrecho(p)] as const));
  let mejor: { d: number; p: [number, number] } | null = null;
  for (let i = 1; i < 24; i++) {
    for (let j = 1; j < 24; j++) {
      const x = x0 + ((x1 - x0) * i) / 24;
      const y = y0 + ((y1 - y0) * j) / 24;
      if (!contiene(lote.feature?.geometry, [x, y])) continue;
      const aBorde = Math.min(...lados.map(([a, b]) => aSegmento(x * ANCHO, y, a, b)));
      const aArbol = Math.min(Infinity, ...arboles.map(([lat, lng]) => Math.hypot((lng - x) * ANCHO, lat - y)));
      // Cada árbol lleva alrededor el círculo de su cultivo: pide más aire que un borde.
      const d = Math.min(aBorde, aArbol / 2);
      if (!mejor || d > mejor.d) mejor = { d, p: [y, x] };
    }
  }
  return mejor?.p ?? null;
}

/** "Lote 5 - Cultivo C11 - Árbol - 11" se muestra como "Árbol 11". */
function nombreCorto(completo: string, palabra: RegExp, respaldo: string) {
  const inicio = completo.search(palabra);
  if (inicio < 0) return completo || respaldo;
  return completo.slice(inicio).replace(/\s*-\s*/g, " ").trim();
}

export function construirFinca(
  arboles: Arbol[],
  cultivos: FeatureCollection | null,
  lotes: FeatureCollection | null
): FincaVista {
  const base = (lotes?.features ?? []).map((f, i) => {
    const p = f.properties ?? {};
    const nombre = texto(p.nombre) || `Lote sin nombre ${i + 1}`;
    return {
      id: texto(p.lote_id) || `lote-${i}`,
      nombre,
      finca: texto(p.finca) || "Finca",
      feature: f,
    };
  });

  const loteDe = (nombre: string, loteId: string, punto: Punto | null) =>
    base.find((l) => loteId && l.id === loteId) ??
    base.find((l) => clave(l.nombre) === clave(/lote\s*\d+/i.exec(nombre)?.[0])) ??
    (punto ? base.find((l) => contiene(l.feature.geometry, punto)) : undefined);

  const cultivosPorId = new Map(
    (cultivos?.features ?? []).map((c) => {
      const nombre = texto(c.properties?.nombre);
      const lote = loteDe(nombre, texto(c.properties?.lote_id), centro(c.geometry));
      return [texto(c.properties?.cultivo_id), { nombre, lote }] as const;
    })
  );

  const vistas = arboles.map<ArbolVista>((a) => {
    const completo = texto(a.nombre);
    const xy = a.ubicacion?.coordinates;
    const punto: Punto | null = xy && Number.isFinite(xy[0]) && Number.isFinite(xy[1]) ? [xy[0], xy[1]] : null;
    const cultivo = cultivosPorId.get(a.cultivo_id);
    const lote = cultivo?.lote ?? loteDe(completo, "", punto);
    const frutos = (a.frutos ?? []).map((f) => ({
      id: f.fruto_id,
      especie: texto(f.especie) || "Sin especie",
      estado: leerEstado(f.estado_fruto),
    }));
    const conteo = contar(frutos);
    return {
      id: a.arbol_id,
      nombre: nombreCorto(completo, /[áa]rbol/i, "Árbol sin nombre"),
      cultivo: cultivo ? nombreCorto(cultivo.nombre, /cultivo/i, "Cultivo sin nombre") : "Sin cultivo",
      loteId: lote?.id ?? null,
      lote: lote?.nombre ?? "Sin lote",
      posicion: punto ? [punto[1], punto[0]] : null,
      frutos,
      conteo,
      estado: estadoPrincipal(conteo),
    };
  });

  vistas.sort(porNombre);

  const armar = (l: Pick<LoteVista, "id" | "nombre" | "finca" | "feature">, suyos: ArbolVista[]): LoteVista => {
    const conteo = sumar(suyos.map((a) => a.conteo));
    return {
      ...l,
      // La zona administrativa no tiene cultivos; en los datos de muestra es el Lote 1.
      administrativo: suyos.length === 0 && /^(administrativ|lote 1$)/.test(clave(l.nombre)),
      arboles: suyos,
      conteo,
      total: totalDe(conteo),
    };
  };

  const listaLotes = base.map((l) => armar(l, vistas.filter((a) => a.loteId === l.id)));
  listaLotes.sort(porNombre);

  const sueltos = vistas.filter((a) => a.loteId === null);
  if (sueltos.length) {
    listaLotes.push(armar({ id: "sin-lote", nombre: "Sin lote", finca: "Sin finca", feature: null }, sueltos));
  }

  const conteo = sumar(vistas.map((a) => a.conteo));
  const nombres = [...new Set(base.map((l) => l.finca))];
  return {
    nombre: nombres.length === 1 ? nombres[0] : nombres.length ? `${nombres.length} fincas` : "",
    lotes: listaLotes,
    arboles: vistas,
    conteo,
    total: totalDe(conteo),
  };
}
