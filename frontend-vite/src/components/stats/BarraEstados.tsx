import type { Conteo } from "../../types/domain";
import { NOMBRE_ESTADO, contarEstado, estadosPresentes } from "../../utils/estados";
import { COLORS } from "./constants";

/** Barra proporcional. `decorativa` cuando las cifras ya están escritas al lado. */
const BarraEstados = ({ conteo, decorativa = false }: { conteo: Conteo; decorativa?: boolean }) => {
  const partes = estadosPresentes(conteo).filter((e) => conteo[e] > 0);
  const accesible = decorativa
    ? { "aria-hidden": true }
    : { role: "img", "aria-label": partes.map((e) => contarEstado(conteo[e], e)).join(", ") || "Sin frutos" };
  return (
    <span className="barra-estados" {...accesible}>
      {partes.map((e) => (
        <span
          key={e}
          title={`${NOMBRE_ESTADO[e]}: ${conteo[e]}`}
          style={{ flexGrow: conteo[e], backgroundColor: COLORS[e] }}
        />
      ))}
    </span>
  );
};

export default BarraEstados;
