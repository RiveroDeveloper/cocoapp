import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * Árbol de cacao con su forma real: tronco corto que se abre en una corona de
 * cuatro o cinco ramas (la horqueta), hojas largas que cuelgan y las mazorcas
 * pegadas al tronco y a las ramas gruesas. Medidas en metros; el frente es +z.
 */
export const ALTO_ARBOL = 4.6;

export interface Brote {
  /** Punto de la corteza donde nace la mazorca. */
  punto: THREE.Vector3;
  /** Hacia dónde sale. */
  fuera: THREE.Vector3;
}

export interface FormaArbol {
  madera: THREE.BufferGeometry;
  hojas: THREE.BufferGeometry;
  /** Menos hojas y más grandes, para los árboles que se ven de lejos. */
  hojasLejos: THREE.BufferGeometry;
  brotes: Brote[];
}

function azar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function rama(curva: THREE.Curve<THREE.Vector3>, radio: (t: number) => number, pasos: number, lados: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const marcos = curva.computeFrenetFrames(pasos, false);
  const largo = curva.getLength();
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    const c = curva.getPointAt(t);
    const r = radio(t);
    for (let k = 0; k <= lados; k++) {
      const a = (k / lados) * Math.PI * 2;
      const n = marcos.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(marcos.binormals[i], Math.sin(a));
      const bulto = 1 + 0.07 * Math.sin(a * 3 + t * 9) + 0.05 * Math.sin(a * 5 - t * 17);
      pos.push(c.x + n.x * r * bulto, c.y + n.y * r * bulto, c.z + n.z * r * bulto);
      nor.push(n.x, n.y, n.z);
      uv.push((k / lados) * Math.max(1, Math.round(r * 14)), t * largo * 0.8);
    }
  }
  for (let i = 0; i < pasos; i++) {
    for (let k = 0; k < lados; k++) {
      const a = i * (lados + 1) + k;
      const b = a + lados + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Perfil de la hoja de cacao: ancha hacia el medio y con la punta larga. */
const PERFIL: [t: number, ancho: number][] = [
  [0, 0.02],
  [0.18, 0.1],
  [0.45, 0.14],
  [0.72, 0.1],
  [0.9, 0.03],
  [1, 0.003],
];

export function geometriaHoja(perfil = PERFIL) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  perfil.forEach(([t, a], i) => {
    // Nace hacia +z y se dobla hacia abajo.
    const y = 0.1 * Math.sin(t * 2.4) - 0.42 * t * t;
    const z = t * (1 - 0.13 * t);
    for (const l of [-1, 0, 1]) {
      pos.push(l * a, y + Math.abs(l) * a * 0.34, z);
      uv.push(0.5 + l * a * 3.4, t);
    }
    if (i) {
      const b = i * 3;
      const p = b - 3;
      idx.push(p, b, p + 1, p + 1, b, b + 1, p + 1, b + 1, p + 2, p + 2, b + 1, b + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const VERDES = ["#5a8a3e", "#6b9a45", "#4a7a38", "#7da64c", "#608c3c"].map((c) => new THREE.Color(c));
const TIERNAS = ["#a8643c", "#b9874a"].map((c) => new THREE.Color(c)); // los rebrotes del cacao son rojizos

export function crearArbol(semilla: number): FormaArbol {
  const r = azar(semilla * 7919 + 13);
  const entre = (a: number, b: number) => a + r() * (b - a);
  const madera: THREE.BufferGeometry[] = [];

  const horqueta = V(entre(-0.1, 0.1), entre(1.65, 1.8), entre(-0.08, 0.04));
  const tronco = new THREE.CatmullRomCurve3([
    V(0, -0.25, 0),
    V(entre(-0.04, 0.04), 0.45, 0),
    V(entre(-0.12, 0.12), 1.05, entre(-0.04, 0.04)),
    horqueta,
  ]);
  const grosor = (t: number) => 0.15 - 0.035 * t + 0.13 * Math.max(0, 1 - t * 5) ** 2 + 0.03 * Math.max(0, t * 4 - 3);
  madera.push(rama(tronco, grosor, 18, 12));

  const brotes: Brote[] = [];
  const puntas: { p: THREE.Vector3; d: THREE.Vector3; joven: boolean }[] = [];
  const cuantas = 5;
  const inicio = entre(0, 0.5);
  const principales: THREE.CatmullRomCurve3[] = [];
  // Las dos últimas suben por el centro y cierran la copa.
  for (let i = 0; i < cuantas + 2; i++) {
    const centro = i >= cuantas;
    const a = inicio + (i / cuantas) * Math.PI * 2 + entre(-0.18, 0.18) + (centro ? (i - cuantas) * 2.6 : 0);
    const d = V(Math.cos(a), 0, Math.sin(a));
    const largo = centro ? entre(0.45, 0.7) : entre(1.35, 1.7);
    const alza = centro ? entre(2.1, 2.4) : entre(1.4, 1.8);
    const curva = new THREE.CatmullRomCurve3([
      horqueta.clone().add(V(0, -0.09, 0)),
      horqueta
        .clone()
        .addScaledVector(d, largo * 0.3)
        .add(V(0, alza * 0.3, 0)),
      horqueta
        .clone()
        .addScaledVector(d, largo * 0.65)
        .add(V(entre(-0.1, 0.1), alza * 0.7, entre(-0.1, 0.1))),
      horqueta
        .clone()
        .addScaledVector(d, largo)
        .add(V(0, alza * 0.92, 0)),
    ]);
    if (!centro) principales.push(curva);
    madera.push(rama(curva, (t) => (centro ? 0.062 : 0.088) * (1 - t) ** 0.8 + 0.014, 12, 8));

    for (let k = 0; k < 8; k++) {
      const t = 0.3 + (k / 8) * 0.7;
      const base = curva.getPointAt(t);
      const lado = a + (k % 2 ? 1 : -1) * entre(0.6, 1.35);
      const dir = V(Math.cos(lado), entre(0.1, 0.75), Math.sin(lado)).normalize();
      const l = entre(0.65, 1.05) * (1.15 - t * 0.35);
      const fin = base
        .clone()
        .addScaledVector(dir, l)
        .add(V(0, -0.14, 0));
      const ramita = new THREE.CatmullRomCurve3([
        base,
        base
          .clone()
          .addScaledVector(dir, l * 0.55)
          .add(V(0, 0.07, 0)),
        fin,
      ]);
      madera.push(rama(ramita, (u) => 0.027 * (1 - u) + 0.007, 4, 5));
      for (let h = 0; h < 14; h++) {
        const u = 0.18 + (h / 13) * 0.82;
        const p = ramita.getPointAt(Math.min(1, u));
        // Adelante y abajo quedan claras: ahí van las mazorcas.
        if (p.z > 0.1 && p.y < 2.45 && Math.abs(p.x) < 1.1) continue;
        const giro = lado + (h % 2 ? 1 : -1) * entre(0.5, 1.25) * (h === 13 ? 0.2 : 1);
        puntas.push({
          p,
          d: V(Math.cos(giro), entre(-0.4, 0.25), Math.sin(giro)).normalize(),
          joven: h === 13 && r() < 0.3,
        });
      }
    }
  }

  // Hojas: una sola malla, con normales infladas hacia afuera para que la copa se lea como volumen.
  const follaje = (hoja: THREE.BufferGeometry, ramas: typeof puntas, crece: number) => {
    const hp = hoja.getAttribute("position");
    const hn = hoja.getAttribute("normal");
    const hu = hoja.getAttribute("uv");
    const hi = hoja.getIndex()!;
    const n = ramas.length;
    const pos = new Float32Array(n * hp.count * 3);
    const nor = new Float32Array(n * hp.count * 3);
    const col = new Float32Array(n * hp.count * 3);
    const uv = new Float32Array(n * hp.count * 2);
    const idx = new Uint32Array(n * hi.count);
    const nucleo = V(horqueta.x, 2.8, horqueta.z);
    const m = new THREE.Matrix4();
    const v = V(0, 0, 0);
    const w = V(0, 0, 0);
    const c = new THREE.Color();
    ramas.forEach(({ p, d, joven }, i) => {
      const e = crece * (joven ? 0.42 : 0.66) * entre(0.8, 1.2);
      const x = V(0, 1, 0).cross(d).normalize();
      const y = d.clone().cross(x).normalize();
      m.makeBasis(x, y, d)
        .scale(V(e, e, e))
        .setPosition(p);
      const hondo = THREE.MathUtils.smoothstep(p.distanceTo(nucleo), 0.5, 2.1);
      c.copy((joven ? TIERNAS : VERDES)[Math.floor(r() * (joven ? 2 : 5))]).multiplyScalar(
        entre(0.85, 1.15) * (0.6 + hondo * 0.5),
      );
      for (let k = 0; k < hp.count; k++) {
        const o = i * hp.count + k;
        v.fromBufferAttribute(hp, k)
          .applyMatrix4(m)
          .toArray(pos, o * 3);
        w.copy(v).sub(nucleo).normalize();
        v.fromBufferAttribute(hn, k)
          .transformDirection(m)
          .lerp(w, 0.5)
          .normalize()
          .toArray(nor, o * 3);
        c.toArray(col, o * 3);
        uv[o * 2] = hu.getX(k);
        uv[o * 2 + 1] = hu.getY(k);
      }
      for (let k = 0; k < hi.count; k++) idx[i * hi.count + k] = hi.getX(k) + i * hp.count;
    });
    const hojas = new THREE.BufferGeometry();
    hojas.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    hojas.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    hojas.setAttribute("color", new THREE.BufferAttribute(col, 3));
    hojas.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    hojas.setIndex(new THREE.BufferAttribute(idx, 1));
    return hojas;
  };
  const hojas = follaje(geometriaHoja(), puntas, 1);
  const simple = geometriaHoja([PERFIL[0], PERFIL[2], PERFIL[5]]);
  const hojasLejos = follaje(
    simple,
    puntas.filter((_, i) => i % 5 < 3),
    1.25,
  );

  // Brotes en el tronco, mirando al frente y alternando lados; después, en las ramas de adelante.
  const giros = [-0.75, 0.6, -0.1, 1.25, -1.2, 0.35, -0.5, 1.1];
  giros.forEach((g, i) => {
    const t = 0.32 + (i / giros.length) * 0.66;
    const cen = tronco.getPointAt(t);
    const fuera = V(Math.sin(g + entre(-0.1, 0.1)), 0, Math.cos(g));
    brotes.push({ punto: cen.addScaledVector(fuera, grosor(t) * 0.92), fuera });
  });
  const alFrente = [...principales].sort((a, b) => b.getPointAt(1).z - a.getPointAt(1).z).slice(0, 4);
  for (const t of [0.26, 0.46, 0.64]) {
    for (const curva of alFrente) {
      const cen = curva.getPointAt(t);
      const fuera = V(cen.x * 0.4, -0.35, 1).normalize();
      brotes.push({ punto: cen.addScaledVector(fuera, 0.06), fuera });
    }
  }
  // Primero los más separados entre sí, para que con pocos frutos no se amontonen.
  const orden = [1, 4, 6, 3, 8, 9, 0, 10, 2, 11, 5, 7];
  const listos = [...orden.map((i) => brotes[i]), ...brotes.slice(orden.length)];

  const union = mergeGeometries(madera);
  return { madera: union, hojas, hojasLejos, brotes: listos };
}

function lienzo(ancho: number, alto: number) {
  const c = document.createElement("canvas");
  c.width = ancho;
  c.height = alto;
  return { c, ctx: c.getContext("2d")! };
}

/** Corteza parda con fibras verticales y las manchas claras de liquen típicas del cacao. */
export function texturaCorteza() {
  const r = azar(41);
  const { c, ctx } = lienzo(256, 512);
  ctx.fillStyle = "#7d6a58";
  ctx.fillRect(0, 0, 256, 512);
  const mancha = (x: number, y: number, rx: number, ry: number, color: string) => {
    // Se repite en los bordes para que la textura no tenga costura.
    for (const dx of [-256, 0, 256]) {
      for (const dy of [-512, 0, 512]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, rx, ry, 0, 0, 7);
        ctx.fill();
      }
    }
  };
  for (let i = 0; i < 900; i++) {
    const oscuro = r() < 0.6;
    mancha(
      r() * 256,
      r() * 512,
      0.6 + r() * 2.2,
      8 + r() * 34,
      oscuro ? `rgb(52 40 31 / ${0.08 + r() * 0.2})` : `rgb(176 158 138 / ${0.06 + r() * 0.14})`,
    );
  }
  for (let i = 0; i < 26; i++) {
    const [x, y, t] = [r() * 256, r() * 512, 6 + r() * 20];
    for (let k = 0; k < 16; k++) {
      mancha(
        x + (r() - 0.5) * t * 2,
        y + (r() - 0.5) * t * 2,
        1 + r() * t * 0.4,
        1 + r() * t * 0.4,
        `rgb(186 194 172 / ${0.08 + r() * 0.16})`,
      );
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Nervaduras en gris claro: el color de cada hoja va por vértice. */
export function texturaHoja() {
  const { c, ctx } = lienzo(128, 256);
  ctx.fillStyle = "#d2d2d2";
  ctx.fillRect(0, 0, 128, 256);
  ctx.lineCap = "round";
  for (let i = 0; i < 11; i++) {
    const y = 250 - i * 22;
    for (const l of [-1, 1]) {
      for (const [ancho, color, corre] of [
        [7, "rgb(120 120 120 / 0.35)", 5],
        [2, "rgb(255 255 255 / 0.8)", 0],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = ancho;
        ctx.beginPath();
        ctx.moveTo(64, y + corre);
        ctx.quadraticCurveTo(64 + l * 32, y - 14 + corre, 64 + l * 62, y - 40 + corre);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 256);
  ctx.lineTo(64, 0);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Ruido que se repite sin costura: grano fino en el rojo y manchas grandes en el verde. */
export function texturaGrano() {
  const N = 256;
  const r = azar(97);
  const datos = new Uint8Array(N * N * 4);
  const capa = (celdas: number) => {
    const g = Float32Array.from({ length: celdas * celdas }, () => r());
    return (x: number, y: number) => {
      const [u, v] = [(x / N) * celdas, (y / N) * celdas];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
      const en = (p: number, q: number) => g[(q % celdas) * celdas + (p % celdas)];
      return (en(i, j) * (1 - a) + en(i + 1, j) * a) * (1 - b) + (en(i, j + 1) * (1 - a) + en(i + 1, j + 1) * a) * b;
    };
  };
  const finas = [capa(32), capa(64), capa(128)];
  const anchas = [capa(20), capa(48)];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4;
      datos[k] = (finas[0](x, y) * 0.4 + finas[1](x, y) * 0.35 + finas[2](x, y) * 0.25) * 255;
      datos[k + 1] = (anchas[0](x, y) * 0.65 + anchas[1](x, y) * 0.35) * 255;
      datos[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(datos, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
