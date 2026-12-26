import { useEffect } from "react";
import { useMap } from "react-leaflet";
import gsap from "gsap";
import type { ArbolVista } from "../types/domain";
import type { Vista } from "../three/estudio";
import { POSE, crearVista, pedirEstudio } from "../three/mazorcas";
import { sinMovimiento } from "../utils/mapView";

/** Lado del retrato: cubre los 60 px del marcador en su tamaño más grande. */
const LADO = 96;

interface Pieza {
  vista: Vista;
  nodo: HTMLElement;
  posicion: [number, number];
  /** Giro propio de cada árbol, para que no se vean todas iguales. */
  propio: number;
  vuelta: number;
}

/**
 * Cambia la imagen de cada árbol por su mazorca en 3D. Las mazorcas giran un poco
 * según su lugar en pantalla, así que al mover el mapa se nota el volumen.
 */
const Mazorcas3D = ({ arboles }: { arboles: ArbolVista[] }) => {
  const map = useMap();

  useEffect(() => {
    let vivo = true;
    let limpiar = () => {};

    void pedirEstudio().then((estudio) => {
      if (!vivo || !estudio) return;
      const quieto = sinMovimiento();
      const piezas: Pieza[] = [];
      arboles.forEach((a, i) => {
        const nodo = map.getContainer().querySelector<HTMLElement>(`[data-arbol="${CSS.escape(a.id)}"]`);
        if (!a.estado || !a.posicion || !nodo) return;
        piezas.push({ vista: crearVista(a.estado, LADO), nodo, posicion: a.posicion, propio: (i * 2.4) % 6.28, vuelta: 0 });
      });

      const mirar = (p: Pieza) => {
        const { x, y } = map.latLngToContainerPoint(p.posicion);
        const t = map.getSize();
        p.vista.giro = POSE.giro + p.propio + p.vuelta + (quieto ? 0 : (x / t.x - 0.5) * 2.6);
        p.vista.cabeceo = POSE.cabeceo + (quieto ? 0 : (y / t.y - 0.5) * 0.7);
        return x > -LADO && y > -LADO && x < t.x + LADO && y < t.y + LADO;
      };
      const pintar = (p: Pieza) => {
        if (mirar(p)) estudio.pedir(p.vista);
      };
      const todas = () => piezas.forEach(pintar);
      const girar = (p: Pieza, cuanto: number, duration: number) => {
        if (quieto) return;
        gsap.to(p, { vuelta: `+=${cuanto}`, duration, ease: "power3.out", overwrite: true, onUpdate: () => pintar(p) });
      };

      // Con toda la finca a la vista se achican para no taparse; de cerca crecen.
      const escalar = () => {
        const z = gsap.utils.clamp(0, 1, (map.getZoom() - 16.5) / 2.5);
        map.getContainer().style.setProperty("--escala-arbol", (0.68 + z * 0.52).toFixed(3));
      };
      escalar();
      piezas.forEach(mirar);
      estudio.ahora(piezas.map((p) => p.vista));
      const bajas = piezas.map((p) => {
        p.nodo.querySelector(".mazorca")?.append(p.vista.lienzo);
        p.nodo.classList.add("arbol--3d");
        const asomar = () => girar(p, 1.6, 0.9);
        const elegir = () => girar(p, Math.PI * 2, 1.4);
        p.nodo.addEventListener("pointerenter", asomar);
        p.nodo.addEventListener("click", elegir);
        return () => {
          gsap.killTweensOf(p);
          estudio.olvidar(p.vista);
          p.nodo.removeEventListener("pointerenter", asomar);
          p.nodo.removeEventListener("click", elegir);
          p.nodo.classList.remove("arbol--3d");
          p.vista.lienzo.remove();
        };
      });
      map.on("move zoom resize", todas);
      map.on("zoomend", escalar);
      if (!quieto) {
        gsap.from(piezas, { vuelta: -2.4, duration: 1.5, ease: "power3.out", stagger: 0.03, onUpdate: todas });
      }
      limpiar = () => {
        map.off("move zoom resize", todas);
        map.off("zoomend", escalar);
        bajas.forEach((baja) => baja());
      };
    });

    return () => {
      vivo = false;
      limpiar();
    };
  }, [map, arboles]);

  return null;
};

export default Mazorcas3D;
