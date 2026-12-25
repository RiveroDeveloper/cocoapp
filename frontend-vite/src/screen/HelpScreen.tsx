import Mazorca from "../components/Mazorca";
import Panel from "../components/Panel";
import { irA } from "../hooks/useRuta";
import type { Estado } from "../types/domain";
import { USA_MUESTRA } from "../utils/api";
import { ESTADOS, NOMBRE_ESTADO } from "../utils/estados";

const DETALLE: Partial<Record<Estado, string>> = {
  inmaduro: "Todavía en crecimiento.",
  transicion: "Cambiando hacia la madurez.",
  maduro: "Listo para cosechar.",
  enfermo: "Conviene revisarlo en campo.",
};

const HelpScreen = () => (
  <Panel title="Ayuda" onBack={() => irA("profile")}>
    <ul className="ayuda">
      {ESTADOS.map((e) => (
        <li key={e}>
          <Mazorca estado={e} size={22} />
          <span>
            {NOMBRE_ESTADO[e]}
            <span className="suave">{DETALLE[e]}</span>
          </span>
        </li>
      ))}
    </ul>
    <div className="prosa">
      <p>
        Cada mazorca del mapa es un árbol. Su color es el estado más frecuente entre sus frutos; si tiene alguno
        enfermo, se muestra como enfermo.
      </p>
      <p>Toca un árbol para ver sus frutos, o un lote para ver sus árboles.</p>
      <p>Los estados de arriba resaltan en el mapa los árboles que tienen frutos así.</p>
      {USA_MUESTRA && (
        <p>
          Estás viendo datos de muestra: una copia exportada de la finca. Los límites de los lotes son aproximados.
        </p>
      )}
    </div>
  </Panel>
);

export default HelpScreen;
