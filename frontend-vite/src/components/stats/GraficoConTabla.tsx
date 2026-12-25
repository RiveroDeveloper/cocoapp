import type { Conteo } from "../../types/domain";
import { NOMBRE_ESTADO, estadosPresentes, porcentajes } from "../../utils/estados";
import Mazorca from "../Mazorca";
import BarraEstados from "./BarraEstados";

const GraficoConTabla = ({ conteo }: { conteo: Conteo }) => {
  const pct = porcentajes(conteo);
  return (
    <div className="distribucion">
      <BarraEstados conteo={conteo} decorativa />
      <table>
        <thead className="solo-lector">
          <tr>
            <th scope="col">Estado</th>
            <th scope="col">Frutos</th>
            <th scope="col">Porcentaje</th>
          </tr>
        </thead>
        <tbody>
          {estadosPresentes(conteo).map((e) => (
            <tr key={e}>
              <th scope="row">
                <Mazorca estado={e} size={18} />
                {NOMBRE_ESTADO[e]}
              </th>
              <td>{conteo[e]}</td>
              <td className="suave">{pct[e]} %</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default GraficoConTabla;
