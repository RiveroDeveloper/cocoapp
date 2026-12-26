import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { Estado } from "../types/domain";

const COLOR: Record<Estado, [cuerpo: string, puntas: string]> = {
  inmaduro: ["#7a68cc", "#a596e6"],
  transicion: ["#cf7f2e", "#e0a04c"],
  maduro: ["#3fae80", "#7fd0a0"],
  enfermo: ["#b8323f", "#8d2a35"],
  desconocido: ["#a7b1ab", "#c5cdc8"],
};
const TALLO = new THREE.Color("#8c6d58");

export type NombreModelo = "mazorca" | "enferma" | "mazorca-lejos" | "enferma-lejos";

const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const archivos = new Map<NombreModelo, Promise<THREE.Mesh>>();

/** Mazorca de 2 unidades de alto, centrada y con el tallo hacia arriba. */
export function cargarModelo(nombre: NombreModelo): Promise<THREE.Mesh> {
  let archivo = archivos.get(nombre);
  if (!archivo) {
    archivo = cargador.loadAsync(`${import.meta.env.BASE_URL}cacaos/${nombre}.glb`).then(({ scene }) => {
      scene.updateMatrixWorld(true);
      let malla: THREE.Mesh | undefined;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) malla = o;
      });
      if (!malla) throw new Error(`Modelo vacío: ${nombre}`);
      return malla;
    });
    archivo.catch(() => archivos.delete(nombre));
    archivos.set(nombre, archivo);
  }
  return archivo;
}

/** Copia del modelo con el color de su estado, ya en su lugar y sin transformación. */
export function vestir(malla: THREE.Mesh, estado: Estado) {
  const geo = malla.geometry.clone();
  const origen = geo.getAttribute("position");
  const normales = geo.getAttribute("normal");
  const n = origen.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const colores = new Float32Array(n * 3);
  const cuerpo = new THREE.Color(COLOR[estado][0]);
  const puntas = new THREE.Color(COLOR[estado][1]);
  const giro = new THREE.Matrix3().getNormalMatrix(malla.matrixWorld);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(origen, i).applyMatrix4(malla.matrixWorld).toArray(pos, i * 3);
    c.copy(cuerpo).lerp(puntas, THREE.MathUtils.smoothstep(Math.abs(v.y), 0.35, 1) * 0.7);
    if (estado !== "enfermo") c.lerp(TALLO, THREE.MathUtils.smoothstep(v.y, 0.87, 0.92));
    c.toArray(colores, i * 3);
    v.fromBufferAttribute(normales, i).applyMatrix3(giro).normalize().toArray(nor, i * 3);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colores, 3));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  const material = (malla.material as THREE.MeshStandardMaterial).clone();
  material.vertexColors = true;
  material.color.setScalar(material.map ? 1.5 : 0.9); // la textura solo aporta el relieve y oscurece
  material.roughness = estado === "enfermo" ? 0.85 : 0.55;
  material.metalness = 0;
  return new THREE.Mesh(geo, material);
}
