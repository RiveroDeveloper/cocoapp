import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, Scan, X } from "lucide-react";
import type { ArbolVista } from "../types/domain";
import type { Ancla, Finca3D as Escena } from "../three/finca";
import { useSettings } from "../hooks/useSettings";
import { resumenFrutos } from "../utils/estados";
import { esMovil, margenes, sinMovimiento } from "../utils/mapView";
import ArbolFicha from "./ArbolFicha";
import type { MapProps } from "./Map";

interface Props extends MapProps {
  onLista: () => void;
  onFallo: () => void;
  onVer2D: () => void;
}

const poner = (nodo: HTMLElement | null, a: Ancla | null, escalar = false) => {
  if (!nodo) return;
  nodo.style.visibility = a?.visible ? "visible" : "hidden";
  if (!a?.visible) return;
  const s = escalar ? ` scale(${Math.max(0.8, a.alto / 60).toFixed(3)})` : "";
  nodo.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%)${s}`;
};

/** Ficha lateral; en móvil, hoja inferior. La cámara deja el árbol en el espacio libre. */
const Tarjeta = ({
  arbol,
  fruto,
  onFruto,
  onCerrar,
}: {
  arbol: ArbolVista;
  fruto: string | null;
  onFruto: (id: string | null) => void;
  onCerrar: () => void;
}) => {
  const cerrar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cerrar.current?.focus({ preventScroll: true });
  }, [arbol.id]);
  return (
    <aside className="tarjeta vidrio" aria-label={arbol.nombre}>
      <button ref={cerrar} type="button" className="icono tarjeta__cerrar" aria-label="Volver a la finca" onClick={onCerrar}>
        <X size={18} />
      </button>
      <ArbolFicha arbol={arbol} fruto={fruto} onFruto={onFruto} />
    </aside>
  );
};

const Finca3D = (props: Props) => {
  const { finca, tab, filtro, loteActivo, seleccion, onSelectArbol, onSelectLote, onLista, onFallo, onVer2D } = props;
  const { settings } = useSettings();
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const nodos = useRef(new Map<string, HTMLElement>());
  const [escena, setEscena] = useState<Escena | null>(null);
  const [fruto, setFruto] = useState<string | null>(null);
  const elegido = finca.arboles.find((a) => a.id === seleccion?.arbolId && a.posicion) ?? null;

  // La recarga automática trae objetos nuevos con los mismos datos: eso no debe rehacer la escena.
  const huella = useMemo(
    () =>
      JSON.stringify([
        finca.lotes.map((l) => [l.id, l.feature?.geometry]),
        finca.arboles.map((a) => [a.id, a.posicion, a.loteId, a.frutos.map((f) => f.id + f.estado)]),
      ]),
    [finca]
  );

  const avisos = useRef({ onLista, onFallo, onSelectArbol, onSelectLote });
  useEffect(() => {
    avisos.current = { onLista, onFallo, onSelectArbol, onSelectLote };
  });

  const yaEntro = useRef(false);
  useEffect(() => {
    let vivo = true;
    let hecha: Escena | null = null;
    const nodo = caja.current;
    if (!nodo) return;
    // Un lienzo nuevo por escena: un contexto WebGL liberado no se puede volver a usar.
    const tela = document.createElement("canvas");
    tela.className = "finca3d__lienzo";
    nodo.prepend(tela);
    lienzo.current = tela;
    import("../three/finca")
      .then((m) =>
        m.crearFinca3D({
          lienzo: tela,
          finca,
          oscuro: settings.theme === "dark",
          quieto: sinMovimiento(),
          onLote: (id) => avisos.current.onSelectLote(id),
          onVacio: () => avisos.current.onSelectArbol(null),
        })
      )
      .then((e) => {
        if (!vivo) {
          e.destruir();
          return;
        }
        hecha = e;
        e.medir(nodo.clientWidth, nodo.clientHeight);
        setEscena(e);
      })
      .catch((error: unknown) => {
        if (!vivo) return;
        console.warn("La vista 3D no está disponible:", error);
        avisos.current.onFallo();
      });
    return () => {
      vivo = false;
      setEscena(null);
      hecha?.destruir();
      tela.remove();
    };
    // `huella` resume lo que la escena usa de `finca`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [huella, settings.theme]);

  const ancla = (clave: string) => (n: HTMLElement | null) => {
    if (n) nodos.current.set(clave, n);
    else nodos.current.delete(clave);
  };

  useLayoutEffect(() => {
    if (!escena) return;
    escena.alDibujar(() => {
      nodos.current.forEach((n, clave) => {
        const [tipo, id] = [clave[0], clave.slice(1)];
        if (tipo === "a") poner(n, escena.anclaArbol(id), true);
        else if (tipo === "l") poner(n, escena.anclaLote(id));
        else poner(n, escena.anclaFruto(id));
      });
    });
  }, [escena]);

  // Un solo lugar decide a dónde mira la cámara.
  const mirar = useCallback(() => {
    if (!escena) return;
    const m = margenes();
    if (elegido && escena.arbol(elegido.id, m)) return;
    if (loteActivo) escena.lote(loteActivo, m);
    else escena.general(m);
  }, [escena, elegido, loteActivo]);

  const vez = seleccion?.vez;
  useEffect(() => {
    if (!escena) return;
    if (!yaEntro.current && !elegido && !loteActivo) escena.entrar(margenes());
    else mirar();
    if (!yaEntro.current) avisos.current.onLista();
    yaEntro.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escena, elegido?.id, vez, loteActivo, tab]);

  useEffect(() => {
    escena?.filtrar(filtro);
  }, [escena, filtro]);

  useEffect(() => setFruto(null), [elegido?.id, vez]);
  const elegirFruto = (id: string | null) => {
    setFruto(id);
    escena?.fruto(id, margenes());
  };

  const mirarRef = useRef(mirar);
  useEffect(() => {
    mirarRef.current = mirar;
  }, [mirar]);
  useEffect(() => {
    const nodo = caja.current;
    if (!escena || !nodo) return;
    let espera = 0;
    let medidas = `${nodo.clientWidth}x${nodo.clientHeight}`;
    const ojo = new ResizeObserver(() => {
      const nuevas = `${nodo.clientWidth}x${nodo.clientHeight}`;
      if (nuevas === medidas) return;
      medidas = nuevas;
      escena.medir(nodo.clientWidth, nodo.clientHeight);
      window.clearTimeout(espera);
      espera = window.setTimeout(() => mirarRef.current(), 180);
    });
    ojo.observe(nodo);
    return () => {
      ojo.disconnect();
      window.clearTimeout(espera);
    };
  }, [escena]);

  const cerrar = useCallback(() => {
    const id = elegido?.id;
    onSelectArbol(null);
    // El foco vuelve al árbol de donde salió, cuando su botón ya es visible.
    window.setTimeout(() => nodos.current.get(`a${id}`)?.focus({ preventScroll: true }), 900);
  }, [elegido?.id, onSelectArbol]);

  useEffect(() => {
    if (!elegido) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [elegido, cerrar]);

  return (
    <div className={`finca3d${escena ? " finca3d--lista" : ""}`} ref={caja}>
      <div className="finca3d__capa">
        {finca.lotes.map(
          (l) =>
            l.feature && (
              <span key={l.id} ref={ancla(`l${l.id}`)} className="etiqueta-lote">
                {l.nombre}
              </span>
            )
        )}
        {finca.arboles.map(
          (a) =>
            a.posicion && (
              <button
                key={a.id}
                ref={ancla(`a${a.id}`)}
                type="button"
                className="toque-arbol"
                aria-label={`${a.nombre}, ${a.lote}. ${resumenFrutos(a) || "Sin frutos"}`}
                onClick={() => onSelectArbol(a.id)}
              />
            )
        )}
        {/* La tarjeta ya lista los frutos para el teclado y los lectores de pantalla. */}
        {elegido?.frutos.map((f) => (
          <button
            key={f.id}
            ref={ancla(`f${f.id}`)}
            type="button"
            className="toque-fruto"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => elegirFruto(f.id === fruto ? null : f.id)}
          />
        ))}
      </div>
      {escena && (
        <>
          <div className="controles vidrio">
            <button type="button" className="icono" aria-label="Acercar" onClick={() => escena.acercar(0.72)}>
              <Plus size={18} />
            </button>
            <button type="button" className="icono" aria-label="Alejar" onClick={() => escena.acercar(1.38)}>
              <Minus size={18} />
            </button>
            <button
              type="button"
              className="icono"
              aria-label="Ver toda la finca"
              title="Ver toda la finca"
              onClick={() => (elegido ? cerrar() : escena.general(margenes()))}
            >
              <Scan size={17} />
            </button>
            <button type="button" className="icono" aria-label="Ver mapa plano" title="Ver mapa plano" onClick={onVer2D}>
              <span className="controles__modo">2D</span>
            </button>
          </div>
          {!(esMovil() && elegido) && (
            <p className="finca3d__fuentes">Imagen satelital: Esri, Maxar, Earthstar Geographics. Relieve: Terrain Tiles, Mapzen</p>
          )}
        </>
      )}
      {escena && elegido && <Tarjeta arbol={elegido} fruto={fruto} onFruto={elegirFruto} onCerrar={cerrar} />}
    </div>
  );
};

export default memo(Finca3D);
