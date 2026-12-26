import type { Estudio, Vista } from "./estudio";

/** three.js se descarga aparte. Si falla o no hay WebGL, quedan las imágenes. */
let abierto: Promise<Estudio | null> | undefined;
export const pedirEstudio = () =>
  (abierto ??= import("./estudio").then((m) => m.abrirEstudio()).catch(() => null));

export const POSE = { giro: 0.5, cabeceo: 0.22, ladeo: -0.5 };

export function crearVista(estado: Vista["estado"], lado: number): Vista {
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = Math.round(lado * Math.min(window.devicePixelRatio || 1, 2));
  return { lienzo, estado, ...POSE };
}
