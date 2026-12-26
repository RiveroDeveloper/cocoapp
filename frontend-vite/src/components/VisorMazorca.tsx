import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import gsap from "gsap";
import type { Estado } from "../types/domain";
import type { Estudio, Vista } from "../three/estudio";
import { POSE, crearVista, pedirEstudio } from "../three/mazorcas";
import { imagenMazorca } from "../utils/mapIcons";
import { sinMovimiento } from "../utils/mapView";

const LADO = 124;

/** Mazorca que se gira arrastrando. Es un adorno: la ficha dice lo mismo con texto. */
const VisorMazorca = ({ estado }: { estado: Estado }) => {
  const caja = useRef<HTMLDivElement>(null);
  const taller = useRef<{ estudio: Estudio; vista: Vista } | null>(null);
  const gesto = useRef({ x: 0, y: 0, impulso: 0, activo: false });

  useEffect(() => {
    let vivo = true;
    const nodo = caja.current;
    const vista = crearVista(estado, LADO);
    void pedirEstudio().then((estudio) => {
      if (!vivo || !nodo || !estudio) return;
      taller.current = { estudio, vista };
      estudio.ahora([vista]);
      nodo.append(vista.lienzo);
      nodo.classList.add("visor--listo");
      if (!sinMovimiento()) {
        gsap.from(vista, {
          giro: POSE.giro - Math.PI * 1.6,
          duration: 1.5,
          ease: "power3.out",
          onUpdate: () => estudio.pedir(vista),
        });
      }
    });
    return () => {
      vivo = false;
      gsap.killTweensOf(vista);
      taller.current?.estudio.olvidar(vista);
      taller.current = null;
      vista.lienzo.remove();
      nodo?.classList.remove("visor--listo");
    };
  }, [estado]);

  const agarrar = (e: PointerEvent<HTMLDivElement>) => {
    if (!taller.current) return;
    gsap.killTweensOf(taller.current.vista);
    e.currentTarget.setPointerCapture(e.pointerId);
    gesto.current = { x: e.clientX, y: e.clientY, impulso: 0, activo: true };
  };

  const girar = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesto.current;
    if (!g.activo || !taller.current) return;
    const { estudio, vista } = taller.current;
    const dx = e.clientX - g.x;
    vista.giro += dx * 0.016;
    vista.cabeceo = gsap.utils.clamp(-0.7, 1, vista.cabeceo + (e.clientY - g.y) * 0.01);
    g.impulso = g.impulso * 0.6 + dx * 0.4;
    g.x = e.clientX;
    g.y = e.clientY;
    estudio.pedir(vista);
  };

  const soltar = () => {
    const g = gesto.current;
    if (!g.activo) return;
    g.activo = false;
    if (!taller.current || sinMovimiento()) return;
    const { estudio, vista } = taller.current;
    gsap.to(vista, {
      giro: vista.giro + gsap.utils.clamp(-4, 4, g.impulso * 0.16),
      cabeceo: POSE.cabeceo,
      duration: 1.1,
      ease: "power3.out",
      onUpdate: () => estudio.pedir(vista),
    });
  };

  return (
    <div
      ref={caja}
      className="visor"
      aria-hidden="true"
      onPointerDown={agarrar}
      onPointerMove={girar}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      <img src={imagenMazorca(estado)} alt="" draggable={false} />
    </div>
  );
};

export default VisorMazorca;
