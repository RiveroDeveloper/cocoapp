import { useState } from "react";
import type { ArbolVista } from "../types/domain";
import { NOMBRE_ESTADO, resumenFrutos } from "../utils/estados";
import Mazorca from "./Mazorca";
import VisorMazorca from "./VisorMazorca";

interface Props {
  arbol: ArbolVista;
  /** En la vista 3D las mazorcas están en el árbol: la ficha solo dice cuál se mira. */
  fruto?: string | null;
  onFruto?: (id: string | null) => void;
}

const ArbolFicha = ({ arbol, fruto: enArbol, onFruto }: Props) => {
  const [elegido, setElegido] = useState<string | null>(null);
  const especies = [...new Set(arbol.frutos.map((f) => f.especie))].join(", ");
  const fruto = arbol.frutos.find((f) => f.id === elegido) ?? arbol.frutos.find((f) => f.estado === arbol.estado);
  return (
    <div className="ficha">
      <h2>{arbol.nombre}</h2>
      <p className="suave">
        {arbol.lote}, {arbol.cultivo}
      </p>
      {fruto ? (
        <>
          {!onFruto && <VisorMazorca estado={fruto.estado} />}
          <ul className="ficha__frutos" aria-label="Frutos">
            {arbol.frutos.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  title={NOMBRE_ESTADO[f.estado]}
                  aria-label={NOMBRE_ESTADO[f.estado]}
                  aria-pressed={f.id === (onFruto ? enArbol : fruto.id)}
                  onClick={() => (onFruto ? onFruto(f.id === enArbol ? null : f.id) : setElegido(f.id))}
                >
                  <Mazorca estado={f.estado} size={26} />
                </button>
              </li>
            ))}
          </ul>
          <p className="ficha__resumen">{resumenFrutos(arbol)}</p>
          <p className="suave">Variedad {especies}</p>
        </>
      ) : (
        <p className="ficha__resumen">Este árbol todavía no tiene frutos registrados.</p>
      )}
    </div>
  );
};

export default ArbolFicha;
