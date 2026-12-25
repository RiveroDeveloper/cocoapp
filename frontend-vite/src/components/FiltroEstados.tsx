import type { Conteo, Estado } from "../types/domain";
import { NOMBRE_ESTADO, estadosPresentes } from "../utils/estados";
import Mazorca from "./Mazorca";

interface Props {
  conteo: Conteo;
  listo: boolean;
  filtro: Estado | null;
  onChange: (estado: Estado | null) => void;
}

/** Leyenda del mapa que también filtra: atenúa los árboles sin frutos en ese estado. */
const FiltroEstados = ({ conteo, listo, filtro, onChange }: Props) => (
  <div className="filtro vidrio" role="group" aria-label="Resaltar árboles por estado del fruto">
    {estadosPresentes(conteo).map((e) => (
      <button
        key={e}
        type="button"
        className="filtro__opcion"
        aria-pressed={filtro === e}
        disabled={!listo || conteo[e] === 0}
        onClick={() => onChange(filtro === e ? null : e)}
      >
        <Mazorca estado={e} size={18} />
        <span className="filtro__nombre">{NOMBRE_ESTADO[e]}</span>
        <span className="filtro__cifra">{listo ? conteo[e] : "–"}</span>
      </button>
    ))}
  </div>
);

export default FiltroEstados;
