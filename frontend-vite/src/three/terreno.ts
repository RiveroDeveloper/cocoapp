import * as THREE from "three";

/*
 * Pasa la finca de grados a metros y descarga su foto satelital y su relieve real.
 * Origen en el centro de la finca: +x es el este y +z el sur.
 */
const FOTO = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
const RELIEVE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
/** El desnivel real es suave; se exagera para que se lea a esta escala. */
const EXAGERAR = 3.6;

export interface Caja {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const mx = (lng: number) => (lng + 180) / 360;
const my = (lat: number) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;

function imagen(url: string) {
  return new Promise<HTMLImageElement>((ok, mal) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = () => mal(new Error("Sin imagen"));
    i.src = url;
  });
}

export class Proyeccion {
  private cx: number;
  private cy: number;
  private metros: number;

  constructor(lat: number, lng: number) {
    this.cx = mx(lng);
    this.cy = my(lat);
    this.metros = 40075016.686 * Math.cos((lat * Math.PI) / 180);
  }

  aMetros = (lat: number, lng: number): [number, number] => [
    (mx(lng) - this.cx) * this.metros,
    (my(lat) - this.cy) * this.metros,
  ];

  aGrados = (x: number, z: number): [number, number] => {
    const y = this.cy + z / this.metros;
    return [(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI, (this.cx + x / this.metros) * 360 - 180];
  };

  /** Une en un lienzo las teselas que cubren la caja, recortadas justo a su borde. */
  async mosaico(caja: Caja, px: number, zoomMax: number, url: (z: number, x: number, y: number) => string) {
    const ancho = (caja.x1 - caja.x0) / this.metros;
    const alto = (caja.z1 - caja.z0) / this.metros;
    const z = Math.max(1, Math.min(zoomMax, Math.round(Math.log2(px / 256 / Math.max(ancho, alto)))));
    const n = 2 ** z;
    const izq = (this.cx + caja.x0 / this.metros) * n;
    const arr = (this.cy + caja.z0 / this.metros) * n;
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(ancho * n * 256);
    lienzo.height = Math.round(alto * n * 256);
    const ctx = lienzo.getContext("2d", { willReadFrequently: true })!;
    const trabajos: Promise<boolean>[] = [];
    for (let y = Math.floor(arr); y < arr + alto * n; y++) {
      for (let x = Math.floor(izq); x < izq + ancho * n; x++) {
        trabajos.push(
          imagen(url(z, x, y)).then(
            (i) => {
              ctx.drawImage(i, Math.round((x - izq) * 256), Math.round((y - arr) * 256));
              return true;
            },
            () => false
          )
        );
      }
    }
    const listas = await Promise.all(trabajos);
    return { lienzo, ctx, completo: listas.every(Boolean) };
  }

  async foto(caja: Caja, px: number) {
    const { lienzo } = await this.mosaico(caja, px, 18, (z, x, y) => `${FOTO}/${z}/${y}/${x}`);
    const t = new THREE.CanvasTexture(lienzo);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  /** Altura del terreno en metros sobre su punto más bajo. Sin datos, queda plano. */
  async relieve(caja: Caja): Promise<(x: number, z: number) => number> {
    const { lienzo, ctx, completo } = await this.mosaico(caja, 420, 15, (z, x, y) => `${RELIEVE}/${z}/${x}/${y}.png`);
    if (!completo) return () => 0;
    const N = 72;
    const { width: w, height: h } = lienzo;
    const d = ctx.getImageData(0, 0, w, h).data;
    let malla = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = (Math.round((j / (N - 1)) * (h - 1)) * w + Math.round((i / (N - 1)) * (w - 1))) * 4;
        malla[j * N + i] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768;
      }
    }
    // El dato tiene una muestra cada 30 m: se suaviza para quitar los escalones.
    for (let paso = 0; paso < 5; paso++) {
      const suave = new Float32Array(N * N);
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          let s = 0;
          for (let b = -1; b <= 1; b++) {
            for (let a = -1; a <= 1; a++) {
              const jj = Math.min(N - 1, Math.max(0, j + b));
              const ii = Math.min(N - 1, Math.max(0, i + a));
              s += malla[jj * N + ii];
            }
          }
          suave[j * N + i] = s / 9;
        }
      }
      malla = suave;
    }
    const base = malla.reduce((a, b) => Math.min(a, b), Infinity);
    return (x, z) => {
      const u = THREE.MathUtils.clamp((x - caja.x0) / (caja.x1 - caja.x0), 0, 1) * (N - 1);
      const v = THREE.MathUtils.clamp((z - caja.z0) / (caja.z1 - caja.z0), 0, 1) * (N - 1);
      const i = Math.min(N - 2, Math.floor(u));
      const j = Math.min(N - 2, Math.floor(v));
      const [a, b] = [u - i, v - j];
      const k = j * N + i;
      const y =
        (malla[k] * (1 - a) + malla[k + 1] * a) * (1 - b) + (malla[k + N] * (1 - a) + malla[k + N + 1] * a) * b;
      return (y - base) * EXAGERAR;
    };
  }
}

/** Cuadrícula que sigue el relieve, con uv sobre la caja. */
export function mallaTerreno(caja: Caja, n: number, altura: (x: number, z: number) => number) {
  const geo = new THREE.PlaneGeometry(1, 1, n, n);
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const x = caja.x0 + uv.getX(i) * (caja.x1 - caja.x0);
    const z = caja.z0 + (1 - uv.getY(i)) * (caja.z1 - caja.z0);
    pos.setXYZ(i, x, altura(x, z), z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
