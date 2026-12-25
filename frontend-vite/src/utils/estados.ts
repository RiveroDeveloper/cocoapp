import type { ArbolVista, Conteo, Estado, FrutoVista } from "../types/domain";

/** Orden fijo en toda la app: leyenda, barras y tablas. */
export const ESTADOS: Estado[] = ["inmaduro", "transicion", "maduro", "enfermo"];

export const NOMBRE_ESTADO: Record<Estado, string> = {
  inmaduro: "Inmaduro",
  transicion: "En transición",
  maduro: "Maduro",
  enfermo: "Enfermo",
  desconocido: "Sin clasificar",
};

const PLURAL: Record<Estado, [string, string]> = {
  inmaduro: ["inmaduro", "inmaduros"],
  transicion: ["en transición", "en transición"],
  maduro: ["maduro", "maduros"],
  enfermo: ["enfermo", "enfermos"],
  desconocido: ["sin clasificar", "sin clasificar"],
};

export const contarEstado = (n: number, estado: Estado) => `${n} ${PLURAL[estado][n === 1 ? 0 : 1]}`;

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function leerEstado(valor: unknown): Estado {
  if (typeof valor !== "string") return "desconocido";
  const limpio = valor.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
  return (ESTADOS as string[]).includes(limpio) ? (limpio as Estado) : "desconocido";
}

export function contar(frutos: FrutoVista[]): Conteo {
  const conteo: Conteo = { inmaduro: 0, transicion: 0, maduro: 0, enfermo: 0, desconocido: 0 };
  for (const f of frutos) conteo[f.estado] += 1;
  return conteo;
}

export function sumar(conteos: Conteo[]): Conteo {
  const total = contar([]);
  for (const c of conteos) for (const e of Object.keys(total) as Estado[]) total[e] += c[e];
  return total;
}

export const totalDe = (c: Conteo) => Object.values(c).reduce((a, b) => a + b, 0);

/** Un solo fruto enfermo manda; si no hay, gana el estado más frecuente. */
export function estadoPrincipal(conteo: Conteo): Estado | null {
  if (totalDe(conteo) === 0) return null;
  if (conteo.enfermo > 0) return "enfermo";
  const orden: Estado[] = ["maduro", "transicion", "inmaduro", "desconocido"];
  return orden.reduce((mejor, e) => (conteo[e] > conteo[mejor] ? e : mejor), orden[0]);
}

/** Estados con frutos, incluido "sin clasificar" solo cuando existe. */
export const estadosPresentes = (c: Conteo): Estado[] =>
  c.desconocido > 0 ? [...ESTADOS, "desconocido"] : ESTADOS;

/** Porcentajes enteros que siempre suman 100. */
export function porcentajes(conteo: Conteo): Conteo {
  const total = totalDe(conteo);
  const salida = contar([]);
  if (total === 0) return salida;
  const estados = Object.keys(conteo) as Estado[];
  const exactos = estados.map((e) => ({ e, v: (conteo[e] / total) * 100 }));
  for (const { e, v } of exactos) salida[e] = Math.floor(v);
  let faltan = 100 - totalDe(salida);
  for (const { e } of exactos.sort((a, b) => (b.v % 1) - (a.v % 1))) {
    if (faltan-- <= 0) break;
    salida[e] += 1;
  }
  return salida;
}

export const resumenFrutos = (arbol: ArbolVista) =>
  estadosPresentes(arbol.conteo)
    .filter((e) => arbol.conteo[e] > 0)
    .map((e) => contarEstado(arbol.conteo[e], e))
    .join(", ");
