import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Estado } from "../types/domain";
import { cargarModelo, vestir } from "./modelos";

/*
 * Un solo contexto WebGL retrata todas las mazorcas y copia cada retrato a su
 * propio lienzo 2D. Solo trabaja cuando algo cambia: en reposo no dibuja nada.
 */
export interface Vista {
  lienzo: HTMLCanvasElement;
  estado: Estado;
  /** Giro sobre su propio eje, en radianes. */
  giro: number;
  /** Inclinación hacia quien mira. */
  cabeceo: number;
  /** Caída hacia un lado. */
  ladeo: number;
}

const LADO = 1024;
/** Retratos por cuadro. Con más árboles se turnan, y mover el mapa sigue fluido. */
const POR_CUADRO = 10;
async function crear() {
  const [sana, enferma] = await Promise.all([cargarModelo("mazorca"), cargarModelo("enferma")]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(1);
  renderer.setSize(LADO, LADO, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setScissorTest(true);

  const escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.6;
  pmrem.dispose();
  const sol = new THREE.DirectionalLight(0xfff4e6, 2.4);
  sol.position.set(-3, 4, 5);
  const contraluz = new THREE.DirectionalLight(0xdff2ff, 1.6);
  contraluz.position.set(4, 2, -4);
  escena.add(sol, contraluz);

  const camara = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  camara.position.z = 5.6;

  const eje = new THREE.Group(); // ladeo y cabeceo; la malla gira dentro sobre su eje
  eje.rotation.order = "ZXY";
  escena.add(eje);
  const mallas = new Map<Estado, THREE.Group>();
  const mallaDe = (estado: Estado) => {
    let g = mallas.get(estado);
    if (!g) {
      g = new THREE.Group().add(vestir(estado === "enfermo" ? enferma : sana, estado));
      g.visible = false;
      eje.add(g);
      mallas.set(estado, g);
    }
    return g;
  };

  const pendientes = new Set<Vista>();
  let cuadro = 0;

  const pintar = (tope: number) => {
    cuadro = 0;
    if (renderer.getContext().isContextLost()) return;
    const cola = [...pendientes].slice(0, tope);
    cola.forEach((v) => pendientes.delete(v));
    if (pendientes.size) cuadro = requestAnimationFrame(porCuadro);
    while (cola.length) {
      // Varios retratos por pasada, en filas, y luego se copian todos juntos.
      const tanda: { v: Vista; x: number; y: number; n: number }[] = [];
      let x = 0;
      let y = 0;
      let alto = 0;
      while (cola.length) {
        const n = Math.min(cola[0].lienzo.width, LADO);
        if (x + n > LADO) {
          x = 0;
          y += alto;
          alto = 0;
        }
        if (y + n > LADO) break;
        tanda.push({ v: cola.shift()!, x, y, n });
        x += n;
        alto = Math.max(alto, n);
      }
      for (const { v, x, y, n } of tanda) {
        const g = mallaDe(v.estado);
        g.visible = true;
        g.rotation.y = v.giro;
        eje.rotation.set(v.cabeceo, 0, v.ladeo);
        renderer.setViewport(x, LADO - y - n, n, n);
        renderer.setScissor(x, LADO - y - n, n, n);
        renderer.render(escena, camara);
        g.visible = false;
      }
      for (const { v, x, y, n } of tanda) {
        const ctx = v.lienzo.getContext("2d");
        if (!ctx) continue;
        ctx.clearRect(0, 0, n, n);
        ctx.drawImage(renderer.domElement, x, y, n, n, 0, 0, n, n);
      }
    }
  };

  const porCuadro = () => pintar(POR_CUADRO);

  return {
    pedir(v: Vista) {
      pendientes.add(v);
      cuadro ||= requestAnimationFrame(porCuadro);
    },
    olvidar: (v: Vista) => void pendientes.delete(v),
    /** Dibuja ya mismo, para mostrar el lienzo cuando tenga contenido. */
    ahora(vistas: Vista[]) {
      vistas.forEach((v) => pendientes.add(v));
      cancelAnimationFrame(cuadro);
      pintar(Infinity);
    },
  };
}

export type Estudio = Awaited<ReturnType<typeof crear>>;

let estudio: Promise<Estudio> | undefined;
export const abrirEstudio = () => (estudio ??= crear());
