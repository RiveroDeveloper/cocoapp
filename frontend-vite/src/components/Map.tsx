import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type { FeatureCollection } from "geojson";
import { GeoJSON, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import gsap from "gsap";
import { Minus, Plus, Scan } from "lucide-react";
import type { Estado, FincaVista } from "../types/domain";
import type { TabId } from "../config/tabs";
import { contornoStyle, cultivoStyle, loteStyle } from "../utils/mapStyles";
import { iconoEtiqueta } from "../utils/mapIcons";
import { centro, contiene, puntoEtiqueta } from "../utils/modelo";
import { encuadrar, mostrarFicha, sinMovimiento, volarA } from "../utils/mapView";
import "../utils/trazoFino";
import ArbolFicha from "./ArbolFicha";
import ArbolMarker from "./ArbolMarker";
import Mazorcas3D from "./Mazorcas3D";

const CENTRO: L.LatLngTuple = [6.8207, -73.6313];

/** "volar" acerca el mapa al árbol; "tocar" solo abre su ficha. */
export interface Seleccion {
  arbolId: string;
  modo: "volar" | "tocar";
  /** Cambia en cada pedido para poder volver a volar al mismo árbol. */
  vez: number;
}

export interface MapProps {
  finca: FincaVista;
  cultivos: FeatureCollection | null;
  completo: boolean;
  /** Sin sesión, el mapa es solo el fondo del acceso. */
  bloqueado?: boolean;
  tab: TabId;
  filtro: Estado | null;
  loteActivo: string | null;
  seleccion: Seleccion | null;
  onSelectArbol: (id: string | null) => void;
  onSelectLote: (id: string) => void;
}

interface PlanoProps extends MapProps {
  /** Solo se ve mientras carga la vista 3D. */
  dePaso?: boolean;
  onVer3D?: () => void;
}

const Lotes = memo(function Lotes({
  finca,
  loteActivo,
  onSelectLote,
}: Pick<MapProps, "finca" | "loteActivo" | "onSelectLote">) {
  const [encima, setEncima] = useState<string | null>(null);
  const lotes = useMemo(
    () =>
      finca.lotes.flatMap((l) => {
        if (!l.feature) return [];
        const punto = puntoEtiqueta(l);
        return [{ id: l.id, nombre: l.nombre, feature: l.feature, punto, icono: iconoEtiqueta(l.nombre) }];
      }),
    [finca]
  );
  return (
    <>
      {lotes.map((l) => (
        <GeoJSON
          key={l.id}
          data={l.feature}
          style={loteStyle(l.id === loteActivo || l.id === encima)}
          eventHandlers={{
            click: () => onSelectLote(l.id),
            mouseover: () => setEncima(l.id),
            mouseout: () => setEncima(null),
          }}
        />
      ))}
      {lotes.map(
        (l) =>
          (l.id === loteActivo || l.id === encima) && (
            <GeoJSON key={l.id} data={l.feature} style={contornoStyle} interactive={false} />
          )
      )}
      {lotes.map(
        (l) =>
          l.punto && <Marker key={l.id} position={l.punto} icon={l.icono} interactive={false} keyboard={false} />
      )}
    </>
  );
});

/** El área de cada cultivo solo aparece en el lote elegido, para no recargar el mapa. */
const Cultivos = memo(function Cultivos({ finca, cultivos, loteActivo }: Pick<MapProps, "finca" | "cultivos" | "loteActivo">) {
  const lote = finca.lotes.find((l) => l.id === loteActivo)?.feature;
  const suyos = useMemo(
    () =>
      (cultivos?.features ?? []).filter((c) => {
        const punto = centro(c.geometry);
        return punto !== null && contiene(lote?.geometry, punto);
      }),
    [cultivos, lote]
  );
  if (!suyos.length) return null;
  return (
    <GeoJSON
      key={`${loteActivo}-${suyos.length}`}
      data={{ type: "FeatureCollection", features: suyos } as FeatureCollection}
      style={cultivoStyle}
      interactive={false}
    />
  );
});

function Camara({
  finca,
  completo,
  tab,
  loteActivo,
  seleccion,
  onVer3D,
}: Pick<PlanoProps, "finca" | "completo" | "tab" | "loteActivo" | "seleccion" | "onVer3D">) {
  const map = useMap();
  const movido = useRef(false);
  const encuadrado = useRef(false);

  const limites = useCallback(() => {
    const capa = L.featureGroup();
    finca.lotes.forEach((l) => l.feature && capa.addLayer(L.geoJSON(l.feature)));
    finca.arboles.forEach((a) => a.posicion && capa.addLayer(L.marker(a.posicion)));
    const b = capa.getBounds();
    return b.isValid() ? b : null;
  }, [finca]);

  useEffect(() => {
    const marcar = () => {
      movido.current = true;
    };
    const caja = map.getContainer();
    map.on("dragstart", marcar);
    caja.addEventListener("wheel", marcar, { passive: true });
    return () => {
      map.off("dragstart", marcar);
      caja.removeEventListener("wheel", marcar);
    };
  }, [map]);

  // Primer encuadre con los datos completos; después solo al cambiar de pantalla y si nadie movió el mapa.
  useEffect(() => {
    if (!completo || movido.current) return;
    const b = limites();
    if (!b) return;
    encuadrar(map, b, encuadrado.current);
    encuadrado.current = true;
    // `limites` cambia en cada recarga de datos, y eso no debe mover el mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, completo, tab]);

  const anterior = useRef({ lote: loteActivo, tab });
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = { lote: loteActivo, tab };
    // Quitar el lote sin salir de la pantalla devuelve la vista de toda la finca.
    if (!loteActivo && antes.lote && antes.tab === tab && !seleccion) {
      const b = limites();
      if (b) encuadrar(map, b, true);
      return;
    }
    if (loteActivo === antes.lote) return;
    const lote = finca.lotes.find((l) => l.id === loteActivo);
    if (!lote?.feature) return;
    movido.current = true;
    encuadrar(map, L.geoJSON(lote.feature).getBounds(), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, loteActivo, tab]);

  useEffect(() => {
    if (!seleccion) return;
    const arbol = finca.arboles.find((a) => a.id === seleccion.arbolId);
    if (!arbol?.posicion) return;
    movido.current = true;
    if (seleccion.modo === "volar") volarA(map, arbol.posicion, 18.5);
    else {
      // El contenido de la ficha llega un cuadro después de abrirse; antes no se puede medir.
      const espera = window.setTimeout(() => mostrarFicha(map), 50);
      return () => window.clearTimeout(espera);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, seleccion]);

  const zoom = (paso: number) => {
    movido.current = true;
    map.setZoom(map.getZoom() + paso);
  };

  return (
    <div className="controles vidrio" ref={(nodo) => void (nodo && L.DomEvent.disableClickPropagation(nodo))}>
      <button type="button" className="icono" aria-label="Acercar" onClick={() => zoom(1)}>
        <Plus size={18} />
      </button>
      <button type="button" className="icono" aria-label="Alejar" onClick={() => zoom(-1)}>
        <Minus size={18} />
      </button>
      <button
        type="button"
        className="icono"
        aria-label="Ver toda la finca"
        title="Ver toda la finca"
        onClick={() => {
          const b = limites();
          movido.current = false;
          if (b) encuadrar(map, b, true);
        }}
      >
        <Scan size={17} />
      </button>
      {onVer3D && (
        <button type="button" className="icono" aria-label="Ver en 3D" title="Ver en 3D" onClick={onVer3D}>
          <span className="controles__modo">3D</span>
        </button>
      )}
    </div>
  );
}

/**
 * Se traza cada lote y brotan las mazorcas, una sola vez. Va después de las capas
 * porque Leaflet las agrega en sus propios efectos y antes todavía no existen.
 */
function Entrada() {
  const map = useMap();
  useEffect(() => {
    if (sinMovimiento()) return;
    const ctx = gsap.context(() => {
      const trazos = gsap.utils.toArray<SVGPathElement>(".trazo-lote");
      const mazorcas = gsap.utils.toArray<HTMLElement>(".arbol .mazorca");
      const linea = gsap.timeline();
      if (trazos.length) {
        trazos.forEach((t) => t.setAttribute("pathLength", "1"));
        linea.fromTo(
          trazos,
          { strokeDasharray: "1 1", strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 0.9,
            ease: "power2.inOut",
            stagger: 0.05,
            onComplete: () => {
              trazos.forEach((t) => t.removeAttribute("pathLength"));
              gsap.set(trazos, { clearProps: "strokeDasharray,strokeDashoffset" });
            },
          }
        );
      }
      if (mazorcas.length) {
        linea.from(
          mazorcas,
          { scale: 0, transformOrigin: "50% 50%", duration: 0.45, ease: "back.out(1.6)", stagger: 0.025, clearProps: "all" },
          0.35
        );
      }
    }, map.getContainer());
    return () => ctx.revert();
  }, [map]);
  return null;
}

const FincaMap = (props: PlanoProps) => {
  const { finca, cultivos, completo, bloqueado = false, filtro, seleccion, onSelectArbol, onSelectLote } = props;
  const caja = useRef<HTMLDivElement>(null);
  const [sinFoto, setSinFoto] = useState(false);
  const elegido = seleccion ? finca.arboles.find((a) => a.id === seleccion.arbolId) : undefined;

  // El popup anterior avisa que se cerró cuando ya hay otro abierto: solo cuenta si es el actual.
  const actual = useRef<string | null>(null);
  useEffect(() => {
    actual.current = seleccion?.arbolId ?? null;
  }, [seleccion]);

  useEffect(() => {
    if (caja.current) caja.current.inert = bloqueado;
  }, [bloqueado]);

  return (
    <div className="mapa" ref={caja}>
      <MapContainer
        center={CENTRO}
        zoom={17}
        minZoom={14}
        maxZoom={20}
        zoomSnap={0.25}
        zoomControl={false}
        wheelPxPerZoomLevel={90}
        className="mapa__lienzo"
      >
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          maxNativeZoom={18}
          maxZoom={20}
          attribution="Imagen satelital: Esri, Maxar, Earthstar Geographics"
          eventHandlers={{ tileerror: () => setSinFoto(true), tileload: () => setSinFoto(false) }}
        />

        {!bloqueado && (
          <>
            <Lotes finca={finca} loteActivo={props.loteActivo} onSelectLote={onSelectLote} />
            <Cultivos finca={finca} cultivos={cultivos} loteActivo={props.loteActivo} />
            {finca.arboles.map((a) => (
              <ArbolMarker
                key={a.id}
                arbol={a}
                selected={a.id === elegido?.id}
                dimmed={filtro !== null && a.conteo[filtro] === 0}
                onSelect={onSelectArbol}
              />
            ))}
            {elegido?.posicion && (
              <Popup
                key={elegido.id}
                position={elegido.posicion}
                offset={[0, -20]}
                minWidth={196}
                maxWidth={250}
                autoPan={false}
                eventHandlers={{
                  remove: () => {
                    if (actual.current === elegido.id) onSelectArbol(null);
                  },
                }}
              >
                <ArbolFicha arbol={elegido} />
              </Popup>
            )}
            {!props.dePaso && <Mazorcas3D arboles={finca.arboles} />}
            <Camara {...props} />
            {completo && !props.dePaso && <Entrada />}
          </>
        )}
      </MapContainer>
      {sinFoto && !bloqueado && (
        <p className="mapa__sin-foto vidrio" role="status">
          No carga la imagen satelital. Los lotes y árboles siguen disponibles.
        </p>
      )}
    </div>
  );
};

export default memo(FincaMap);
