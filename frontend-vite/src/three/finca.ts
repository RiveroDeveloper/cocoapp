import * as THREE from "three";
import gsap from "gsap";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import type { ArbolVista, Estado, FincaVista } from "../types/domain";
import { anillos, contiene, puntoEtiqueta } from "../utils/modelo";
import { ALTO_ARBOL, crearArbol, geometriaHoja, texturaCorteza, texturaGrano, texturaHoja, type FormaArbol } from "./arbol";
import { cargarModelo, vestir } from "./modelos";
import { Proyeccion, mallaTerreno, type Caja } from "./terreno";

/** Parte de la pantalla libre de paneles, en píxeles desde cada borde. */
export interface Margenes {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface OpcionesFinca {
  lienzo: HTMLCanvasElement;
  finca: FincaVista;
  oscuro: boolean;
  quieto: boolean;
  onLote: (id: string) => void;
  onVacio: () => void;
}

const FORMAS = 3;
/** Lo que sobresale cada lote del campo vecino y cuánto más sube al elegirlo, en metros. */
const RESALTE = 8;
const SUBIDA = 12;
/** Ancho de la orilla de cada lote donde va el sendero, en metros. */
const ORILLA = 3.4;
const FOV = 32;
const FONDO = { claro: "#d5e0d8", oscuro: "#13201a" };
const NULA = new THREE.Matrix4().makeScale(0, 0, 0);

interface Lote3D {
  id: string;
  grupo: THREE.Group;
  uBrillo: { value: number };
  linea: LineMaterial[];
  alza: number;
  contorno: THREE.Vector3[];
  etiqueta: THREE.Vector3 | null;
}

interface Arbol3D {
  vista: ArbolVista;
  base: THREE.Vector3;
  lote: Lote3D | undefined;
  forma: number;
  /** Puesto dentro de las mallas instanciadas. */
  i: number;
  tam: number;
  /** 1 a la vista; 0 si estorba delante del árbol elegido. */
  presencia: number;
  marca: number;
  tenue: number;
  frutos: { id: string; estado: Estado; i: number; local: THREE.Matrix4; punto: THREE.Vector3 }[];
  iMarca: number;
}

interface Toma {
  x: number;
  y: number;
  z: number;
  /** Rumbo desde el sur, inclinación desde el cenit y distancia. */
  rumbo: number;
  caida: number;
  radio: number;
  dx: number;
  dy: number;
}

/** Punto de pantalla para los elementos HTML que acompañan la escena. */
export interface Ancla {
  x: number;
  y: number;
  alto: number;
  visible: boolean;
}

export async function crearFinca3D({ lienzo, finca, oscuro, quieto, onLote, onVacio }: OpcionesFinca) {
  // --- Datos en metros
  const puntos: [number, number][] = [
    ...finca.lotes.flatMap((l) => anillos(l.feature?.geometry).flat().map(([lng, lat]) => [lat, lng] as [number, number])),
    ...finca.arboles.flatMap((a) => (a.posicion ? [a.posicion] : [])),
  ];
  if (!puntos.length) throw new Error("La finca no tiene ubicación");
  const lats = puntos.map((p) => p[0]);
  const lngs = puntos.map((p) => p[1]);
  const medio = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  const pro = new Proyeccion(medio(lats), medio(lngs));
  const enMetros = puntos.map(([la, ln]) => pro.aMetros(la, ln));
  const semi = Math.max(60, ...enMetros.map(([x, z]) => Math.max(Math.abs(x), Math.abs(z))));
  const cuadro = (r: number): Caja => ({ x0: -r, x1: r, z0: -r, z1: r });
  const cerca = cuadro(semi + 12);
  const lejos = cuadro(semi * 3.4);

  const [altura, fotoCerca, fotoLejos, sana, enferma, sanaLejos, enfermaLejos] = await Promise.all([
    pro.relieve(lejos),
    pro.foto(cerca, 1600),
    pro.foto(lejos, 1400),
    cargarModelo("mazorca"),
    cargarModelo("enferma"),
    cargarModelo("mazorca-lejos"),
    cargarModelo("enferma-lejos"),
  ]);

  // --- Motor
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const escena = new THREE.Scene();
  const fondo = new THREE.Color(oscuro ? FONDO.oscuro : FONDO.claro);
  escena.background = fondo;
  const niebla = new THREE.Fog(fondo, 4000, 8000);
  escena.fog = niebla;
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.35;
  pmrem.dispose();
  escena.add(new THREE.HemisphereLight("#d6e9ff", "#5b4c36", oscuro ? 0.9 : 1.25));
  const sol = new THREE.DirectionalLight("#fff0d8", oscuro ? 2.7 : 3.1);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  escena.add(sol, sol.target);
  const alumbrar = (x: number, y: number, z: number, r: number) => {
    sol.target.position.set(x, y, z);
    sol.position.set(x - r * 1.1, y + r * 1.7, z + r * 1.25);
    const c = sol.shadow.camera;
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 5 });
    c.updateProjectionMatrix();
    sol.shadow.bias = -0.0008;
    sol.shadow.normalBias = r / 900;
    renderer.shadowMap.needsUpdate = true;
  };
  alumbrar(0, 0, 0, semi * 1.5);

  const camara = new THREE.PerspectiveCamera(FOV, 1, 1, 12000);
  const control = new OrbitControls(camara, lienzo);
  control.enableDamping = false;
  control.zoomSpeed = 0.9;
  control.rotateSpeed = 0.6;
  control.screenSpacePanning = false;
  control.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  control.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

  // --- Terreno
  // Al pie del árbol elegido la foto satelital se ve borrosa: ahí el suelo se dibuja.
  const uPie = { value: new THREE.Vector4(0, 0, 1, 0) };
  const uGrano = { value: texturaGrano() };
  const asentar = (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.uniforms.uPie = uPie;
    s.uniforms.uGrano = uGrano;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPiso;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPiso = position.xz;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vPiso;
        uniform vec4 uPie;
        uniform sampler2D uGrano;`
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // La foto trae el verde muy cargado: se le quita saturación y se aclara.
        float gris = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = pow(mix(vec3(gris), diffuseColor.rgb, 0.66), vec3(0.8)) * 1.12;
        if (uPie.w > 0.0) {
          vec2 q = (vPiso - uPie.xy) / uPie.z;
          float d = length(q);
          float fino = texture2D(uGrano, q * 0.9).r * 0.5 + texture2D(uGrano, q * 2.7 + 0.3).r * 0.5;
          float manchas = texture2D(uGrano, q * 0.075 + 0.6).g;
          vec3 tierraP = mix(vec3(0.075, 0.05, 0.03), vec3(0.24, 0.165, 0.095), fino);
          vec3 pasto = mix(vec3(0.03, 0.055, 0.022), vec3(0.115, 0.165, 0.065), fino);
          vec3 pisoP = mix(tierraP, pasto, smoothstep(0.36, 0.7, manchas + d * 0.12 - 0.12));
          diffuseColor.rgb = mix(diffuseColor.rgb, pisoP, uPie.w * (1.0 - smoothstep(2.2, 5.0, d)));
        }`
      );
  };
  const uFondo = { value: new THREE.Vector3(...new THREE.Color(fondo).convertLinearToSRGB().toArray()) };
  const suelo = new THREE.MeshLambertMaterial({ map: fotoLejos, color: oscuro ? "#8b958f" : "#e2e8e3" });
  suelo.onBeforeCompile = (s) => {
    asentar(s);
    s.uniforms.uFondo = uFondo;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uFondo;")
      // El campo vecino se desvanece en el fondo: lo que importa es la finca.
      .replace(
        "#include <dithering_fragment>",
        "gl_FragColor.rgb = mix(gl_FragColor.rgb, uFondo, smoothstep(0.17, 0.46, length(vMapUv - 0.5)));"
      );
  };
  const campo = new THREE.Mesh(mallaTerreno(lejos, 150, altura), suelo);
  campo.receiveShadow = true;
  escena.add(campo);

  // Desde la cámara, un árbol tapa lo que queda detrás, hacia el norte: unos metros en grados.
  const copa = pro.aGrados(0, -semi * 0.2)[0] - pro.aGrados(0, 0)[0];

  // --- Lotes: cada uno es un pedazo de terreno que puede levantarse
  const tierra = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const lineas: LineMaterial[] = [];
  const lotes: Lote3D[] = finca.lotes.flatMap((l) => {
    const bordes = anillos(l.feature?.geometry).map((a) => a.map(([lng, lat]) => pro.aMetros(lat, lng)));
    if (!bordes.length) return [];
    const xs = bordes.flat().map((p) => p[0]);
    const zs = bordes.flat().map((p) => p[1]);
    const caja = { x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
    const grupo = new THREE.Group();

    // El borde exacto lo recorta una máscara; así la cuadrícula puede ser simple.
    const mascara = document.createElement("canvas");
    mascara.width = mascara.height = 1024;
    const ctx = mascara.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    bordes.forEach((b) => {
      b.forEach(([x, z], i) => {
        const px = ((x - caja.x0) / (caja.x1 - caja.x0)) * 1024;
        const pz = ((z - caja.z0) / (caja.z1 - caja.z0)) * 1024;
        if (i) ctx.lineTo(px, pz);
        else ctx.moveTo(px, pz);
      });
      ctx.closePath();
    });
    ctx.fill("evenodd");
    // En el rojo, qué tan cerca está el borde: trazos cada vez más finos y claros, solo hacia adentro.
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.lineJoin = "round";
    const PASOS = 14;
    for (let i = 1; i <= PASOS; i++) {
      const v = Math.round((i / PASOS) * 255);
      const metros = ORILLA * 2 * (1 - (i - 1) / PASOS);
      ctx.strokeStyle = `rgb(${v} ${v} ${v})`;
      // La máscara estira cada eje distinto: el trazo se hace en metros.
      ctx.save();
      ctx.scale(1024 / (caja.x1 - caja.x0), 1024 / (caja.z1 - caja.z0));
      ctx.lineWidth = metros;
      ctx.beginPath();
      bordes.forEach((b) => {
        b.forEach(([x, z], k) => (k ? ctx.lineTo(x - caja.x0, z - caja.z0) : ctx.moveTo(x - caja.x0, z - caja.z0)));
        ctx.closePath();
      });
      ctx.stroke();
      ctx.restore();
    }
    const tMascara = new THREE.CanvasTexture(mascara);

    const uBrillo = { value: 0 };
    const material = new THREE.MeshLambertMaterial({ map: fotoCerca, alphaMap: tMascara, alphaTest: 0.5, color: oscuro ? "#d5ddd6" : "#ffffff" });
    material.onBeforeCompile = (s) => {
      asentar(s);
      s.uniforms.uBrillo = uBrillo;
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uBrillo;")
        .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * (1.0 + 0.45 * uBrillo) + vec3(0.02, 0.028, 0.02) * uBrillo;")
        // La máscara trae la forma en la transparencia, no en el verde que usa three.
        .replace("#include <alphamap_fragment>", `vec4 orilla = texture2D(alphaMap, vAlphaMapUv);
        diffuseColor.a *= orilla.a;
        // Sendero de tierra que separa los lotes, con el borde comido por el pasto.
        float grano = texture2D(uGrano, vPiso * 0.035).r;
        float motas = texture2D(uGrano, vPiso * 0.012).g;
        // De lejos el grano no cabe en un píxel y punteaba el sendero: se apaga y el borde se suaviza.
        float lejos = clamp(fwidth(orilla.r) * 2.5, 0.0, 1.0);
        float cerca = orilla.r + ((grano - 0.5) * 0.28 + (motas - 0.5) * 0.22) * (1.0 - lejos);
        float hombro = smoothstep(0.12, 0.5, cerca);
        float senda = smoothstep(0.46 - 0.3 * lejos, 0.66 + 0.2 * lejos, cerca);
        diffuseColor.rgb *= 1.0 - 0.38 * hombro;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.33, 0.25, 0.165), vec3(0.62, 0.51, 0.37), grano), senda * 0.9);`);
    };
    const lado = Math.max(caja.x1 - caja.x0, caja.z1 - caja.z0);
    const geo = mallaTerreno(caja, Math.min(90, Math.max(16, Math.round(lado / 4))), altura);
    const pos = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");
    geo.setAttribute("uv1", uv.clone());
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - cerca.x0) / (cerca.x1 - cerca.x0), 1 - (pos.getZ(i) - cerca.z0) / (cerca.z1 - cerca.z0));
    }
    tMascara.channel = 1;
    const tapa = new THREE.Mesh(geo, material);
    tapa.receiveShadow = true;
    grupo.add(tapa);

    const linea: LineMaterial[] = [];
    bordes.forEach((b) => {
      // Tramos cortos para que el borde siga el relieve.
      const fino: [number, number][] = [];
      b.forEach((p, i) => {
        const q = b[(i + 1) % b.length];
        const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5));
        for (let k = 0; k < n; k++) fino.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
      });
      fino.push(fino[0]);
      const vp: number[] = [];
      const vc: number[] = [];
      const idx: number[] = [];
      const capas: [number, THREE.Color][] = [
        [0, new THREE.Color("#5f7a45")],
        [-0.9, new THREE.Color("#54443a")],
        [-6, new THREE.Color("#5f4c3e")],
        [-RESALTE - SUBIDA - 4, new THREE.Color("#3a2f28")],
      ];
      fino.forEach(([x, z], i) => {
        const y = altura(x, z);
        capas.forEach(([dy, c]) => {
          vp.push(x, y + dy, z);
          vc.push(c.r, c.g, c.b);
        });
        if (!i) return;
        for (let k = 0; k < 3; k++) {
          const a = i * 4 + k;
          idx.push(a - 4, a, a - 3, a - 3, a, a + 1);
        }
      });
      const muro = new THREE.BufferGeometry();
      muro.setAttribute("position", new THREE.Float32BufferAttribute(vp, 3));
      muro.setAttribute("color", new THREE.Float32BufferAttribute(vc, 3));
      muro.setIndex(idx);
      muro.computeVertexNormals();
      const pared = new THREE.Mesh(muro, tierra);
      pared.castShadow = true;
      grupo.add(pared);

      const m = new LineMaterial({ color: "#ffffff", linewidth: 2.4, transparent: true, opacity: 0, fog: true });
      const g = new LineGeometry();
      g.setPositions(fino.flatMap(([x, z]) => [x, altura(x, z) + 0.35, z]));
      linea.push(m);
      lineas.push(m);
      grupo.add(new Line2(g, m));
    });

    escena.add(grupo);
    const pe = puntoEtiqueta(l, copa);
    const [ex, ez] = pe ? pro.aMetros(pe[0], pe[1]) : [0, 0];
    return [
      {
        id: l.id,
        grupo,
        uBrillo,
        linea,
        alza: quieto ? RESALTE : 0,
        contorno: bordes.flat().map(([x, z]) => new THREE.Vector3(x, altura(x, z) + RESALTE, z)),
        etiqueta: pe ? new THREE.Vector3(ex, altura(ex, ez) + 1, ez) : null,
      },
    ];
  });

  // --- Árboles
  const conSitio = finca.arboles.filter((a) => a.posicion);
  // Más grandes que en la realidad para verse con toda la finca, sin pasarse si están muy juntos.
  const sitios = conSitio.map((a) => pro.aMetros(...a.posicion!));
  const vecino = sitios.map(([x, z], i) =>
    Math.min(Infinity, ...sitios.map(([a, b], j) => (i === j ? Infinity : Math.hypot(a - x, b - z))))
  );
  const orden = [...vecino].sort((a, b) => a - b);
  const separacion = orden[Math.floor(orden.length / 2)] ?? Infinity;
  const TAM = THREE.MathUtils.clamp(Math.min(separacion / 4.8, semi / 27), 0.8, 8);

  const formas: FormaArbol[] = Array.from({ length: FORMAS }, (_, i) => crearArbol(i + 1));
  const uViento = { value: 0 };
  const uTiempo = { value: 0 };
  const corteza = texturaCorteza();
  const mMadera = new THREE.MeshLambertMaterial({ map: corteza, bumpMap: corteza, bumpScale: 1.5 });
  const mHojas = new THREE.MeshLambertMaterial({ map: texturaHoja(), vertexColors: true, side: THREE.DoubleSide });
  mHojas.onBeforeCompile = (s) => {
    s.uniforms.uTiempo = uTiempo;
    s.uniforms.uViento = uViento;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTiempo;\nuniform float uViento;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float ola = sin(uTiempo * 1.3 + position.x * 1.7 + position.z * 1.1);
        transformed.x += uViento * 0.03 * ola * uv.y;
        transformed.y += uViento * 0.05 * uv.y * sin(uTiempo * 2.1 + position.x * 5.0 + position.y * 7.0);`
      );
  };

  const arboles: Arbol3D[] = conSitio.map((vista, k) => {
    const [x, z] = sitios[k];
    return {
      vista,
      base: new THREE.Vector3(x, altura(x, z), z),
      lote: lotes.find((l) => l.id === vista.loteId),
      forma: k % FORMAS,
      i: Math.floor(k / FORMAS),
      tam: quieto ? 1 : 0,
      presencia: 1,
      marca: 1,
      tenue: 0,
      frutos: [],
      iMarca: -1,
    };
  });

  const instanciada = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
    const malla = new THREE.InstancedMesh(g, m, Math.max(1, n));
    malla.count = n;
    malla.castShadow = malla.receiveShadow = true;
    malla.frustumCulled = false;
    escena.add(malla);
    return malla;
  };
  const maderas = formas.map((f, i) => instanciada(f.madera, mMadera, arboles.filter((a) => a.forma === i).length));
  const hojas = formas.map((f, i) => instanciada(f.hojasLejos, mHojas, arboles.filter((a) => a.forma === i).length));

  // Frutos pegados al tronco y una mazorca flotante que resume el estado del árbol.
  const cuentaFrutos = new Map<Estado, number>();
  const cuentaMarcas = new Map<Estado, number>();
  const sumar = (m: Map<Estado, number>, e: Estado) => {
    const n = m.get(e) ?? 0;
    m.set(e, n + 1);
    return n;
  };
  const obj = new THREE.Object3D();
  arboles.forEach((a) => {
    const { brotes } = formas[a.forma];
    if (a.vista.estado) a.iMarca = sumar(cuentaMarcas, a.vista.estado);
    a.frutos = a.vista.frutos.slice(0, brotes.length).map((f, k) => {
      const { punto, fuera } = brotes[k];
      const t = 0.185 + ((k * 7) % 5) * 0.008;
      obj.position.copy(punto).addScaledVector(fuera, 0.09).add(new THREE.Vector3(0, -t * 0.8, 0));
      obj.rotation.set(fuera.z * -0.16, k * 2.1, fuera.x * 0.2, "ZXY");
      obj.scale.setScalar(t);
      obj.updateMatrix();
      return { id: f.id, estado: f.estado, i: sumar(cuentaFrutos, f.estado), local: obj.matrix.clone(), punto: obj.position.clone() };
    });
  });
  const malla = (e: Estado, cercana: boolean) =>
    vestir(e === "enfermo" ? (cercana ? enferma : enfermaLejos) : cercana ? sana : sanaLejos, e);
  const mFrutos = new Map<Estado, THREE.InstancedMesh>();
  const mMarcas = new Map<Estado, THREE.InstancedMesh>();
  for (const [mapa, cuenta] of [[mFrutos, cuentaFrutos], [mMarcas, cuentaMarcas]] as const) {
    for (const [e, n] of cuenta) {
      const v = malla(e, false);
      mapa.set(e, instanciada(v.geometry, v.material as THREE.Material, n));
    }
  }
  mMarcas.forEach((m) => (m.castShadow = m.receiveShadow = false));

  // El árbol elegido lleva las mazorcas con todo el detalle y hojarasca al pie.
  const detalle = new THREE.Group();
  const deCerca = new Map<Estado, THREE.Mesh>();
  const cercana = (e: Estado) => {
    let m = deCerca.get(e);
    if (!m) {
      m = malla(e, true);
      deCerca.set(e, m);
    }
    return m;
  };
  const hojarasca = new THREE.InstancedMesh(
    geometriaHoja(),
    new THREE.MeshLambertMaterial({ map: mHojas.map, side: THREE.DoubleSide }),
    260
  );
  hojarasca.receiveShadow = true;
  hojarasca.frustumCulled = false;
  hojarasca.visible = false;
  escena.add(detalle, hojarasca);

  // Se compila todo ahora; si no, el primer acercamiento a un árbol daría un tirón.
  detalle.add(new THREE.Mesh(formas[0].madera, mMadera), new THREE.Mesh(formas[0].hojas, mHojas));
  for (const e of cuentaFrutos.keys()) detalle.add(cercana(e));
  for (const m of deCerca.values()) {
    const { map, normalMap } = m.material as THREE.MeshStandardMaterial;
    for (const t of [map, normalMap]) if (t) renderer.initTexture(t);
  }
  hojarasca.visible = true;
  await renderer.compileAsync(escena, new THREE.PerspectiveCamera());
  hojarasca.visible = false;
  detalle.clear();

  // --- Estado y dibujo
  let elegido: Arbol3D | null = null;
  let frutoElegido: string | null = null;
  let filtro: Estado | null = null;
  let ancho = 1;
  let alto = 1;
  let vivo = true;
  let pedido = 0;
  let volando = false;
  let sombras = true;
  let matrices = true;
  let alCuadro: () => void = () => {};
  let ultimo = 0;
  let nitidez = 1;
  let lentos = 0;
  const toma: Toma = { x: 0, y: 0, z: 0, rumbo: 0, caida: 0.02, radio: semi * 4, dx: 0, dy: 0 };

  const matrizArbol = (a: Arbol3D) => {
    const t = Math.max(0.0001, TAM * a.tam * a.presencia);
    return new THREE.Matrix4()
      .makeScale(t, t, t)
      .setPosition(a.base.x, a.base.y + (a.lote?.alza ?? 0), a.base.z);
  };
  const cima = (a: Arbol3D) => a.base.y + (a.lote?.alza ?? 0) + ALTO_ARBOL * TAM * a.tam;

  const blanco = new THREE.Color(1, 1, 1);
  const apagado = new THREE.Color(0.24, 0.27, 0.26);
  const color = new THREE.Color();
  const colocar = () => {
    lotes.forEach((l) => (l.grupo.position.y = l.alza));
    arboles.forEach((a) => {
      const m = matrizArbol(a);
      color.copy(blanco).lerp(apagado, a.tenue);
      for (const g of [maderas[a.forma], hojas[a.forma]]) {
        g.setMatrixAt(a.i, a === elegido ? NULA : m);
        g.setColorAt(a.i, color);
      }
      a.frutos.forEach((f) => {
        const g = mFrutos.get(f.estado)!;
        g.setMatrixAt(f.i, a === elegido ? NULA : m.clone().multiply(f.local));
        g.setColorAt(f.i, color);
      });
      if (a.vista.estado) {
        const g = mMarcas.get(a.vista.estado)!;
        const t = Math.max(0.0001, TAM * 0.74 * a.marca * a.tam * a.presencia * (1 - a.tenue * 0.45));
        obj.position.set(a.base.x, cima(a) + TAM * 0.7, a.base.z);
        obj.rotation.set(0.2, a.i * 2.4 + a.forma, -0.42);
        obj.scale.setScalar(t);
        obj.updateMatrix();
        g.setMatrixAt(a.iMarca, obj.matrix);
        g.setColorAt(a.iMarca, color);
      }
    });
    if (elegido) {
      matrizArbol(elegido).decompose(detalle.position, detalle.quaternion, detalle.scale);
      detalle.updateMatrixWorld(true);
    }
    for (const g of [...maderas, ...hojas, ...mFrutos.values(), ...mMarcas.values()]) {
      g.instanceMatrix.needsUpdate = true;
      if (g.instanceColor) g.instanceColor.needsUpdate = true;
    }
  };

  const aplicarToma = () => {
    const s = Math.sin(toma.caida);
    control.target.set(toma.x, toma.y, toma.z);
    camara.position.set(
      toma.x + toma.radio * s * Math.sin(toma.rumbo),
      toma.y + toma.radio * Math.cos(toma.caida),
      toma.z + toma.radio * s * Math.cos(toma.rumbo)
    );
    camara.near = Math.max(0.5, toma.radio / 60);
    camara.updateProjectionMatrix();
    camara.lookAt(control.target);
  };
  /** El centro de la vista se corre para que los paneles no tapen lo importante. */
  const correr = () => camara.setViewOffset(ancho, alto, -toma.dx, -toma.dy, ancho, alto);
  const leerToma = () => {
    const d = camara.position.clone().sub(control.target);
    toma.radio = d.length();
    toma.caida = Math.acos(THREE.MathUtils.clamp(d.y / toma.radio, -1, 1));
    toma.rumbo = Math.atan2(d.x, d.z);
    toma.x = control.target.x;
    toma.y = control.target.y;
    toma.z = control.target.z;
  };

  const ajustarNitidez = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75) * nitidez);
    renderer.setSize(ancho, alto, false);
  };
  const animando = () => uViento.value > 0;
  const dibujar = () => {
    pedido = 0;
    if (!vivo) return;
    if (matrices) colocar();
    matrices = false;
    if (volando) aplicarToma();
    correr();
    const ahora = performance.now();
    if (animando()) uTiempo.value += Math.min(0.05, (ahora - ultimo) / 1000);
    // Si el equipo no llega a unos 50 cuadros por segundo, se baja un poco la nitidez.
    const paso = ahora - ultimo;
    if (animando() && !volando && paso < 200) lentos = Math.max(0, lentos + (paso > 21 ? 1 : -0.6));
    if (lentos > 14 && nitidez > 0.7) {
      nitidez -= 0.12;
      lentos = 0;
      ajustarNitidez();
    }
    ultimo = ahora;
    if (sombras) renderer.shadowMap.needsUpdate = true;
    sombras = false;
    camara.updateMatrixWorld();
    renderer.render(escena, camara);
    alCuadro();
    if (animando() && !document.hidden) pedir();
  };
  const pedir = () => {
    pedido ||= requestAnimationFrame(dibujar);
  };
  const mover = () => {
    matrices = sombras = true;
    pedir();
  };

  // --- Cámara
  /** Encuadra los puntos dentro del espacio libre probando distancias. */
  const encuadre = (pts: THREE.Vector3[], rumbo: number, caida: number, m: Margenes): Toma => {
    const caja = new THREE.Box3().setFromPoints(pts);
    const c = caja.getCenter(new THREE.Vector3());
    const libreX = Math.max(80, ancho - m.left - m.right);
    const libreY = Math.max(80, alto - m.top - m.bottom);
    const dir = new THREE.Vector3(Math.sin(caida) * Math.sin(rumbo), Math.cos(caida), Math.sin(caida) * Math.cos(rumbo));
    const cam = new THREE.PerspectiveCamera(FOV, ancho / alto, 0.1, 1e5);
    const v = new THREE.Vector3();
    const medir = (r: number) => {
      cam.position.copy(c).addScaledVector(dir, r);
      cam.lookAt(c);
      cam.updateMatrixWorld();
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of pts) {
        v.copy(p).project(cam);
        if (v.z > 1) return null;
        const x = (v.x * ancho) / 2;
        const y = (-v.y * alto) / 2;
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      }
      return { x0, x1, y0, y1 };
    };
    let [a, b] = [1, semi * 40];
    for (let i = 0; i < 26; i++) {
      const r = (a + b) / 2;
      const q = medir(r);
      if (q && q.x1 - q.x0 <= libreX && q.y1 - q.y0 <= libreY) b = r;
      else a = r;
    }
    const q = medir(b)!;
    return {
      x: c.x,
      y: c.y,
      z: c.z,
      rumbo,
      caida,
      radio: b,
      dx: (m.left + ancho - m.right) / 2 - ancho / 2 - (q.x0 + q.x1) / 2,
      dy: (m.top + alto - m.bottom) / 2 - alto / 2 - (q.y0 + q.y1) / 2,
    };
  };

  const volar = (meta: Toma, dura: number, ease = "power3.inOut") => {
    if (!volando) leerToma();
    // Por el camino corto: sin dar la vuelta entera.
    toma.rumbo = meta.rumbo + (((toma.rumbo - meta.rumbo + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    gsap.killTweensOf(toma);
    volando = true;
    control.enabled = false;
    const listo = () => {
      aplicarToma();
      volando = false;
      control.enabled = true;
      control.update();
      pedir();
    };
    if (quieto || dura === 0) {
      Object.assign(toma, meta);
      listo();
      return;
    }
    gsap.to(toma, { ...meta, duration: dura, ease, onUpdate: pedir, onComplete: listo });
  };

  const animar = (blancoAnim: object | object[], vars: gsap.TweenVars) => {
    if (quieto) {
      gsap.killTweensOf(blancoAnim);
      gsap.set(blancoAnim, { ...vars, duration: 0, delay: 0, stagger: 0, ease: "none" });
      mover();
      return;
    }
    gsap.to(blancoAnim, { overwrite: "auto", onUpdate: mover, ...vars });
  };

  const puntosFinca = () =>
    lotes.length
      ? [...lotes.flatMap((l) => l.contorno), ...arboles.map((a) => new THREE.Vector3(a.base.x, a.base.y + (ALTO_ARBOL + 1.2) * TAM, a.base.z))]
      : arboles.flatMap((a) => [a.base, new THREE.Vector3(a.base.x, a.base.y + (ALTO_ARBOL + 1.2) * TAM, a.base.z)]);

  // En vertical se mira más desde arriba para aprovechar el alto de la pantalla.
  const vistaGeneral = (m: Margenes) =>
    ancho < alto ? encuadre(puntosFinca(), -0.12, 0.6, m) : encuadre(puntosFinca(), -0.32, 0.86, m);

  const libres = () => {
    control.minPolarAngle = 0.02;
    control.maxPolarAngle = 1.32;
    control.minDistance = TAM * 7;
    control.maxDistance = semi * 9;
    control.enablePan = true;
    control.mouseButtons.LEFT = THREE.MOUSE.PAN;
    control.touches.ONE = THREE.TOUCH.PAN;
  };
  libres();

  const limitar = () => {
    if (volando) return;
    if (!elegido) {
      const t = control.target;
      const [x, z] = [THREE.MathUtils.clamp(t.x, -semi, semi), THREE.MathUtils.clamp(t.z, -semi, semi)];
      camara.position.x += x - t.x;
      camara.position.z += z - t.z;
      t.x = x;
      t.z = z;
    }
    const piso = altura(camara.position.x, camara.position.z) + RESALTE + TAM * 0.35;
    if (camara.position.y < piso) camara.position.y = piso;
    pedir();
  };
  control.addEventListener("change", limitar);

  /** Al centro de la pantalla si la ficha deja lugar a ambos lados; si no, al centro de lo libre. */
  const centrado = (m: Margenes): Margenes => {
    const lado = Math.max(m.left, m.right);
    return ancho - lado * 2 > 280 ? { ...m, left: lado, right: lado } : m;
  };

  const mirarArbol = (a: Arbol3D, m: Margenes): Toma => {
    const y = a.base.y + (a.lote ? RESALTE : 0);
    const r = 2.25 * TAM;
    const pts = [-r, r].flatMap((x) => [
      new THREE.Vector3(a.base.x + x, y - 0.1 * TAM, a.base.z),
      new THREE.Vector3(a.base.x + x, y + ALTO_ARBOL * TAM, a.base.z),
    ]);
    return encuadre(pts, 0, 1.47, centrado(m));
  };

  const soltarArbol = () => {
    detalle.clear();
    hojarasca.visible = false;
    if (elegido) animar(uPie.value, { w: 0, duration: 0.8 });
    elegido = null;
    frutoElegido = null;
    uViento.value = 0;
  };

  // --- Puntero: distingue un toque de un arrastre y busca el lote debajo
  const rayo = new THREE.Raycaster();
  const loteEn = (e: PointerEvent): string | null => {
    const r = lienzo.getBoundingClientRect();
    rayo.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camara);
    const { origin: o, direction: d } = rayo.ray;
    if (d.y >= 0) return null;
    // Avanza hasta cruzar el relieve; basta con acercarse unas pocas veces.
    let t = (altura(0, 0) + RESALTE - o.y) / d.y;
    for (let i = 0; i < 12; i++) t += (altura(o.x + d.x * t, o.z + d.z * t) + RESALTE - (o.y + d.y * t)) / d.y;
    const [lat, lng] = pro.aGrados(o.x + d.x * t, o.z + d.z * t);
    return finca.lotes.find((l) => contiene(l.feature?.geometry, [lng, lat]))?.id ?? null;
  };
  let activo: string | null = null;
  let encima: string | null = null;
  let origen: { x: number; y: number } | null = null;
  const resaltar = () => {
    lotes.forEach((l) => {
      const v = l.id === activo ? 1 : l.id === encima ? 0.45 : 0;
      l.linea.forEach((m) => animar(m, { opacity: v ? 0.45 + v * 0.5 : 0, duration: 0.3 }));
      animar(l.uBrillo, { value: v, duration: 0.3 });
    });
  };
  const alBajar = (e: PointerEvent) => {
    origen = { x: e.clientX, y: e.clientY };
  };
  const alSubir = (e: PointerEvent) => {
    const quietos = origen && Math.hypot(e.clientX - origen.x, e.clientY - origen.y) < 6;
    origen = null;
    if (!quietos || volando || e.button !== 0) return;
    if (elegido) {
      onVacio();
      return;
    }
    const id = loteEn(e);
    if (id) onLote(id);
  };
  const alMover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.buttons || volando) return;
    const id = elegido ? null : loteEn(e);
    if (id === encima) return;
    encima = id;
    lienzo.style.cursor = id ? "pointer" : "";
    resaltar();
  };
  const alSalir = () => {
    encima = null;
    resaltar();
  };
  const alVolver = () => {
    if (!document.hidden) pedir();
  };
  const alPerder = (e: Event) => e.preventDefault();
  lienzo.addEventListener("pointerdown", alBajar);
  lienzo.addEventListener("pointerup", alSubir);
  lienzo.addEventListener("pointermove", alMover);
  lienzo.addEventListener("pointerleave", alSalir);
  lienzo.addEventListener("webglcontextlost", alPerder);
  lienzo.addEventListener("webglcontextrestored", mover);
  document.addEventListener("visibilitychange", alVolver);

  const v = new THREE.Vector3();
  const aPantalla = (x: number, y: number, z: number): Ancla => {
    v.set(x, y, z).project(camara);
    return { x: ((v.x + 1) / 2) * ancho, y: ((1 - v.y) / 2) * alto, alto: 0, visible: v.z < 1 };
  };

  return {
    alDibujar(f: () => void) {
      alCuadro = f;
    },
    medir(w: number, h: number) {
      ancho = Math.max(1, w);
      alto = Math.max(1, h);
      ajustarNitidez();
      camara.aspect = ancho / alto;
      camara.updateProjectionMatrix();
      lineas.forEach((l) => l.resolution.set(ancho, alto));
      pedir();
    },
    /** Empieza viendo desde arriba, como el mapa plano, y baja mientras brotan los árboles. */
    entrar(m: Margenes) {
      const plano = encuadre(puntosFinca(), 0, 0.02, m);
      Object.assign(toma, plano);
      aplicarToma();
      volar(vistaGeneral(m), 2.1, "power2.inOut");
      animar(lotes, { alza: RESALTE, duration: 1.2, ease: "power2.out", stagger: 0.06, delay: 0.5 });
      animar(arboles, { tam: 1, duration: 0.9, ease: "back.out(1.5)", stagger: 0.04, delay: 0.7 });
      mover();
    },
    general(m: Margenes, dura = 1.3) {
      soltarArbol();
      activo = null;
      libres();
      resaltar();
      alumbrar(0, 0, 0, semi * 1.5);
      niebla.near = 4000;
      niebla.far = 8000;
      animar(lotes, { alza: RESALTE, duration: 0.8, ease: "power3.out" });
      animar(arboles, { tam: 1, presencia: 1, marca: 1, duration: 0.7, ease: "power3.out" });
      volar(vistaGeneral(m), dura);
    },
    lote(id: string, m: Margenes) {
      const l = lotes.find((x) => x.id === id);
      if (!l) return;
      soltarArbol();
      activo = id;
      libres();
      resaltar();
      alumbrar(0, 0, 0, semi * 1.5);
      niebla.near = 4000;
      niebla.far = 8000;
      lotes.forEach((x) => animar(x, { alza: x === l ? RESALTE + SUBIDA : RESALTE, duration: 0.9, ease: x === l ? "back.out(1.4)" : "power3.out" }));
      animar(arboles, { tam: 1, presencia: 1, marca: 1, duration: 0.7, ease: "power3.out" });
      const copas = arboles.filter((a) => a.lote === l).map((a) => new THREE.Vector3(a.base.x, a.base.y + SUBIDA + (ALTO_ARBOL + 1.2) * TAM, a.base.z));
      volar(encuadre([...l.contorno.map((p) => p.clone().setY(p.y + SUBIDA)), ...copas], -0.25, 0.95, m), 1.2);
    },
    /** Vista de frente, a la altura de los ojos. */
    arbol(id: string, m: Margenes) {
      const a = arboles.find((x) => x.vista.id === id);
      if (!a) return false;
      const mismo = elegido === a;
      if (!mismo) soltarArbol();
      elegido = a;
      frutoElegido = null;
      activo = null;
      encima = null;
      resaltar();
      const meta = mirarArbol(a, m);
      if (!mismo) {
        for (const [g, mat] of [[formas[a.forma].madera, mMadera], [formas[a.forma].hojas, mHojas]] as const) {
          const parte = new THREE.Mesh(g, mat);
          parte.castShadow = parte.receiveShadow = true;
          detalle.add(parte);
        }
        a.frutos.forEach((f) => {
          const c = cercana(f.estado);
          const g = new THREE.Mesh(c.geometry, c.material);
          g.castShadow = g.receiveShadow = true;
          f.local.decompose(g.position, g.quaternion, g.scale);
          g.name = f.id;
          detalle.add(g);
        });
        const y0 = a.base.y + (a.lote ? RESALTE : 0);
        for (let i = 0; i < hojarasca.count; i++) {
          const ang = i * 2.39996;
          const r = Math.sqrt((i + 6) / hojarasca.count) * 4.4 * TAM;
          const [x, z] = [a.base.x + Math.cos(ang) * r, a.base.z + Math.sin(ang) * r];
          obj.position.set(x, y0 - a.base.y + altura(x, z) + TAM * 0.05, z);
          obj.rotation.set(((i * 37) % 10) / 22, i * 1.7, ((i * 53) % 10) / 18 - 0.27);
          obj.scale.setScalar(TAM * (0.34 + ((i * 29) % 10) / 45));
          obj.updateMatrix();
          hojarasca.setMatrixAt(i, obj.matrix);
          hojarasca.setColorAt(i, color.set(["#7a5230", "#94683c", "#5d4128", "#a57c48", "#6d6a35"][i % 5]));
        }
        hojarasca.instanceMatrix.needsUpdate = true;
        if (hojarasca.instanceColor) hojarasca.instanceColor.needsUpdate = true;
        hojarasca.visible = true;
        uPie.value.set(a.base.x, a.base.z, TAM * 2.6, uPie.value.w);
        animar(uPie.value, { w: 1, duration: 1.1 });
        alumbrar(a.base.x, y0 + 2 * TAM, a.base.z, 6.5 * TAM);
      }
      control.enablePan = false;
      control.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      control.touches.ONE = THREE.TOUCH.ROTATE;
      control.minPolarAngle = 0.5;
      control.maxPolarAngle = 1.53;
      control.minDistance = TAM * 2;
      control.maxDistance = meta.radio * 1.7;
      // Lo de atrás se pierde en la bruma y no compite con el árbol.
      gsap.to(niebla, { near: meta.radio * 1.15, far: meta.radio * 5.5, duration: quieto ? 0 : 1.4, onUpdate: pedir });
      animar(lotes, { alza: RESALTE, duration: 0.8, ease: "power3.out" });
      arboles.forEach((x) => {
        const delante = x !== a && x.base.z > a.base.z - TAM && Math.abs(x.base.x - a.base.x) < meta.radio * 0.6;
        animar(x, { tam: 1, presencia: delante ? 0 : 1, marca: 0, duration: 0.6, ease: "power2.inOut" });
      });
      volar(meta, 1.7);
      if (!quieto) uViento.value = 1;
      return true;
    },
    /** Acerca la cámara a una mazorca del árbol elegido; sin id vuelve al árbol completo. */
    fruto(id: string | null, m: Margenes) {
      if (!elegido || frutoElegido === id) return;
      frutoElegido = id;
      const f = elegido.frutos.find((x) => x.id === id);
      if (!f) {
        volar(mirarArbol(elegido, m), 0.9);
        return;
      }
      const c = f.punto.clone().multiplyScalar(TAM).add(elegido.base);
      c.y += elegido.lote?.alza ?? 0;
      const r = 0.62 * TAM;
      const pts = [-r, r].flatMap((d) => [c.clone().add(new THREE.Vector3(d * 0.6, d, 0)), c.clone().add(new THREE.Vector3(-d * 0.6, d, 0))]);
      volar(encuadre(pts, THREE.MathUtils.clamp(f.punto.x * 0.9, -0.7, 0.7), 1.45, centrado(m)), 1);
      const g = detalle.children.find((o) => o.name === id);
      if (g) animar(g.rotation, { y: `+=${Math.PI * 2}`, duration: 1.6, ease: "power2.out" });
    },
    filtrar(e: Estado | null) {
      if (filtro === e) return;
      filtro = e;
      arboles.forEach((a) => animar(a, { tenue: e && a.vista.conteo[e] === 0 ? 1 : 0, duration: 0.35 }));
    },
    acercar(factor: number) {
      leerToma();
      const radio = THREE.MathUtils.clamp(toma.radio * factor, control.minDistance, control.maxDistance);
      volar({ ...toma, radio }, 0.4, "power2.out");
    },
    anclaArbol(id: string): Ancla | null {
      const a = arboles.find((x) => x.vista.id === id);
      if (!a) return null;
      const abajo = aPantalla(a.base.x, a.base.y + (a.lote?.alza ?? 0), a.base.z);
      const arriba = aPantalla(a.base.x, cima(a) + TAM * 1.2, a.base.z);
      return { x: (abajo.x + arriba.x) / 2, y: (abajo.y + arriba.y) / 2, alto: abajo.y - arriba.y, visible: abajo.visible && !elegido };
    },
    anclaLote(id: string): Ancla | null {
      const l = lotes.find((x) => x.id === id);
      if (!l?.etiqueta) return null;
      const p = aPantalla(l.etiqueta.x, l.etiqueta.y + l.alza, l.etiqueta.z);
      return { ...p, visible: p.visible && !elegido };
    },
    anclaFruto(id: string): Ancla | null {
      const f = elegido?.frutos.find((x) => x.id === id);
      if (!f || !elegido) return null;
      v.copy(f.punto).applyMatrix4(detalle.matrixWorld);
      const [x, y, z] = v.toArray();
      const p = aPantalla(x, y, z);
      return { ...p, alto: aPantalla(x, y - 0.2 * TAM, z).y - aPantalla(x, y + 0.2 * TAM, z).y };
    },
    destruir() {
      vivo = false;
      cancelAnimationFrame(pedido);
      gsap.killTweensOf([toma, niebla, ...lotes, ...lotes.map((l) => l.uBrillo), ...lineas, uPie.value, ...arboles, ...detalle.children.map((c) => c.rotation)]);
      control.dispose();
      lienzo.removeEventListener("pointerdown", alBajar);
      lienzo.removeEventListener("pointerup", alSubir);
      lienzo.removeEventListener("pointermove", alMover);
      lienzo.removeEventListener("pointerleave", alSalir);
      lienzo.removeEventListener("webglcontextlost", alPerder);
      lienzo.removeEventListener("webglcontextrestored", mover);
      document.removeEventListener("visibilitychange", alVolver);
      escena.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        (o.geometry as THREE.BufferGeometry).dispose();
        const m = o.material as THREE.MeshStandardMaterial;
        m.alphaMap?.dispose();
        m.map?.dispose();
        m.dispose();
      });
      uGrano.value.dispose();
      escena.environment?.dispose();
      renderer.dispose();
    },
  };
}

export type Finca3D = Awaited<ReturnType<typeof crearFinca3D>>;
