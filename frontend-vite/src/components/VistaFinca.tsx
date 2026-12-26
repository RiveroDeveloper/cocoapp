import { useCallback, useState } from "react";
import Finca3D from "./Finca3D";
import FincaMap, { type MapProps } from "./Map";

const CLAVE = "cocoaapp-vista";

/**
 * La finca se ve en 3D. El mapa plano aparece mientras el 3D carga, cuando alguien
 * lo prefiere y en los equipos que no pueden con el 3D.
 */
const VistaFinca = (props: MapProps) => {
  const [plano, setPlano] = useState(() => localStorage.getItem(CLAVE) === "2d");
  const [estado, setEstado] = useState<"cargando" | "lista" | "fallo">("cargando");

  const cambiar = useCallback((aPlano: boolean) => {
    localStorage.setItem(CLAVE, aPlano ? "2d" : "3d");
    setPlano(aPlano);
    setEstado("cargando");
  }, []);

  const en3D = !plano && estado !== "fallo" && !props.bloqueado;
  return (
    <>
      {!(en3D && estado === "lista") && (
        <FincaMap
          {...props}
          seleccion={en3D ? null : props.seleccion}
          dePaso={en3D}
          onVer3D={estado === "fallo" ? undefined : () => cambiar(false)}
        />
      )}
      {en3D && props.completo && props.finca.arboles.length > 0 && (
        <Finca3D
          {...props}
          // El mapa plano se retira cuando el 3D ya lo cubre.
          onLista={() => window.setTimeout(() => setEstado((e) => (e === "cargando" ? "lista" : e)), 500)}
          onFallo={() => setEstado("fallo")}
          onVer2D={() => cambiar(true)}
        />
      )}
    </>
  );
};

export default VistaFinca;
