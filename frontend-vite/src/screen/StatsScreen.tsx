import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Panel from "../components/Panel";
import BarraEstados from "../components/stats/BarraEstados";
import GraficoConTabla from "../components/stats/GraficoConTabla";
import type { GeoData } from "../hooks/useGeoData";
import { plural } from "../utils/estados";
import { sinMovimiento } from "../utils/mapView";
import "../styles/stats-screen.css";

interface StatsScreenProps {
  geo: GeoData;
  loteActivo: string | null;
  onLote: (id: string | null) => void;
  onArbol: (id: string) => void;
}

const StatsScreen = ({ geo, loteActivo, onLote, onArbol }: StatsScreenProps) => {
  const { finca, listo, cargando } = geo;
  const caja = useRef<HTMLDivElement>(null);
  const conArboles = finca.lotes.filter((l) => l.arboles.length > 0);
  const lote = conArboles.find((l) => l.id === loteActivo) ?? null;
  const ambito = lote ?? finca;

  useGSAP(
    () => {
      if (sinMovimiento()) return;
      gsap.from(".barra-estados", {
        scaleX: 0,
        transformOrigin: "0 50%",
        duration: 0.5,
        ease: "power3.out",
        stagger: 0.03,
        clearProps: "all",
      });
    },
    { scope: caja, dependencies: [lote?.id, listo], revertOnUpdate: true }
  );

  if (!listo || finca.arboles.length === 0) {
    return (
      <Panel title="Estadísticas">
        <p className="suave panel__vacio">
          {listo
            ? "Todavía no hay árboles con los que calcular estadísticas."
            : cargando
              ? "Cargando estadísticas"
              : "No se pudieron cargar los datos."}
        </p>
      </Panel>
    );
  }

  const filas = lote
    ? lote.arboles.map((a) => ({
        id: a.id,
        nombre: a.nombre,
        conteo: a.conteo,
        total: a.frutos.length,
        abrir: () => onArbol(a.id),
      }))
    : conArboles.map((l) => ({
        id: l.id,
        nombre: l.nombre,
        conteo: l.conteo,
        total: l.total,
        abrir: () => onLote(l.id),
      }));

  return (
    <Panel title="Estadísticas">
      <div ref={caja}>
        <label className="campo">
          <span className="solo-lector">Mostrar</span>
          <select value={lote?.id ?? ""} onChange={(e) => onLote(e.target.value || null)}>
            <option value="">Toda la finca</option>
            {conArboles.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </select>
        </label>

        <p className="total">
          <strong>{plural(ambito.total, "fruto", "frutos")}</strong> en{" "}
          {plural(ambito.arboles.length, "árbol", "árboles")}
        </p>
        <GraficoConTabla conteo={ambito.conteo} />

        <h2 className="panel__grupo">{lote ? "Por árbol" : "Por lote"}</h2>
        <ul className="comparacion">
          {filas.map((f) => (
            <li key={f.id}>
              <button type="button" onClick={f.abrir}>
                <span>{f.nombre}</span>
                {f.total > 0 ? <BarraEstados conteo={f.conteo} /> : <span className="suave">Sin frutos</span>}
                <span className="comparacion__total">{f.total}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
};

export default StatsScreen;
