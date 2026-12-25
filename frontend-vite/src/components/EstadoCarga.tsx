import { useEffect, useState } from "react";
import type { GeoData } from "../hooks/useGeoData";

const unir = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`);

/** Aviso flotante de carga, error o finca vacía. No aparece si todo va bien. */
const EstadoCarga = ({ geo, onReintentar }: { geo: GeoData; onReintentar: () => void }) => {
  const [lento, setLento] = useState(false);
  const cargando = geo.cargando && !geo.completo;

  useEffect(() => {
    if (!cargando) return;
    const id = setTimeout(() => setLento(true), 5000);
    return () => {
      clearTimeout(id);
      setLento(false);
    };
  }, [cargando]);

  if (cargando) {
    return (
      <div className="estado vidrio" role="status">
        <span className="estado__pulso" aria-hidden="true" />
        <p>{lento ? "El servidor está despertando. Puede tardar cerca de un minuto." : "Cargando lotes y árboles"}</p>
      </div>
    );
  }
  if (geo.fallas.length > 0) {
    return (
      <div className="estado vidrio" role="alert">
        <p>
          <strong>
            {geo.completo ? `No se pudieron actualizar ${unir(geo.fallas)}` : `No se pudieron cargar ${unir(geo.fallas)}`}
          </strong>
          {geo.completo ? "Ves los últimos datos recibidos. " : ""}
          {geo.error}
        </p>
        <button type="button" className="boton" onClick={onReintentar}>
          Reintentar
        </button>
      </div>
    );
  }
  if (geo.finca.arboles.length === 0) {
    return (
      <div className="estado vidrio" role="status">
        <p>
          <strong>Aún no hay árboles registrados</strong>
          Aparecerán en el mapa cuando se carguen lecturas del campo.
        </p>
      </div>
    );
  }
  return null;
};

export default EstadoCarga;
