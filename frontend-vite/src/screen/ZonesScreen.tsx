import { useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";
import Mazorca from "../components/Mazorca";
import Panel from "../components/Panel";
import BarraEstados from "../components/stats/BarraEstados";
import type { GeoData } from "../hooks/useGeoData";
import type { LoteVista } from "../types/domain";
import { plural, resumenFrutos } from "../utils/estados";
import { sinMovimiento } from "../utils/mapView";

interface ZonesScreenProps {
  geo: GeoData;
  loteActivo: string | null;
  arbolActivo: string | null;
  onLote: (id: string | null) => void;
  onArbol: (id: string) => void;
}

const ZonesScreen = ({ geo, loteActivo, arbolActivo, onLote, onArbol }: ZonesScreenProps) => {
  const { finca, listo, cargando } = geo;
  const lista = useRef<HTMLDivElement>(null);

  // Al tocar un lote en el mapa, su fila queda a la vista.
  useEffect(() => {
    lista.current
      ?.querySelector(".lote--abierto")
      ?.scrollIntoView({ block: "nearest", behavior: sinMovimiento() ? "auto" : "smooth" });
  }, [loteActivo]);

  const fila = (lote: LoteVista) => {
    const abierto = lote.id === loteActivo;
    const vacio = lote.arboles.length === 0;
    const cabeza = (
      <>
        <span className="lote__nombre">{lote.nombre}</span>
        <span className="suave">
          {lote.administrativo
            ? "Zona administrativa"
            : vacio
              ? "Sin árboles"
              : `${plural(lote.arboles.length, "árbol", "árboles")}, ${plural(lote.total, "fruto", "frutos")}`}
        </span>
      </>
    );
    if (vacio) {
      return (
        <li key={lote.id} className="lote">
          <div className="lote__cabeza">{cabeza}</div>
        </li>
      );
    }
    return (
      <li key={lote.id} className={abierto ? "lote lote--abierto" : "lote"}>
        <button
          type="button"
          className="lote__cabeza"
          aria-expanded={abierto}
          onClick={() => onLote(abierto ? null : lote.id)}
        >
          {cabeza}
          <ChevronRight size={16} className="lote__flecha" aria-hidden="true" />
          <BarraEstados conteo={lote.conteo} />
        </button>
        {abierto && (
          <ul className="arboles">
            {lote.arboles.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-current={a.id === arbolActivo ? "true" : undefined}
                  disabled={!a.posicion}
                  onClick={() => onArbol(a.id)}
                >
                  <Mazorca estado={a.estado} size={20} />
                  <span>
                    {a.nombre}
                    <span className="suave">
                      {resumenFrutos(a) || "Sin frutos"}
                      {!a.posicion && ". Sin ubicación"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  const fincas = [...new Set(finca.lotes.map((l) => l.finca))];

  return (
    <Panel title="Zonas">
      <div ref={lista}>
        {finca.lotes.length === 0 ? (
          <p className="suave panel__vacio">
            {cargando ? "Cargando lotes" : listo ? "No hay lotes registrados." : "No se pudieron cargar los lotes."}
          </p>
        ) : (
          fincas.map((nombre) => (
            <section key={nombre} aria-label={nombre}>
              {fincas.length > 1 && <h2 className="panel__grupo">{nombre}</h2>}
              <ul className="lotes">{finca.lotes.filter((l) => l.finca === nombre).map(fila)}</ul>
            </section>
          ))
        )}
      </div>
    </Panel>
  );
};

export default ZonesScreen;
