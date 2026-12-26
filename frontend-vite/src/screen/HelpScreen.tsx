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
        La mazorca que flota sobre cada árbol muestra el estado más frecuente entre sus frutos; si tiene alguno
        enfermo, se muestra como enfermo.
      </p>
      <p>
        Toca un árbol para verlo de frente, con sus mazorcas en el tronco y las ramas, y toca una mazorca para acercarte.
        Toca un lote para ver sus árboles.
      </p>
      <p>El relieve es real, pero está exagerado, y los árboles se ven más grandes de lo que son.</p>
      <p>Los estados de arriba resaltan en el mapa los árboles que tienen frutos así.</p>
      {USA_MUESTRA && (
        <p>
          Estás viendo datos de muestra: una copia exportada de la finca. Los límites de los lotes son aproximados.
        </p>
      )}
      <p className="suave">
        Las mazorcas parten de escaneos 3D de{" "}
        <a href="https://sketchfab.com/3d-models/cacao-mazorca-agua-perlachiapas-5dd79a0d14364f35a253104a716a4336" target="_blank" rel="noreferrer">
          Skarmuse
        </a>{" "}
        y{" "}
        <a href="https://sketchfab.com/3d-models/cacao-fruit-b178389293c54245bdff3315435c8eb8" target="_blank" rel="noreferrer">
          Skyler Young
        </a>
        , con licencia{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        . Se aligeraron y se cambió su color.
      </p>
    </div>
  </Panel>
);

export default HelpScreen;
