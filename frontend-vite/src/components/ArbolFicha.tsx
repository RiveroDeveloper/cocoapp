import type { ArbolVista } from "../types/domain";
import { NOMBRE_ESTADO, resumenFrutos } from "../utils/estados";
import Mazorca from "./Mazorca";

const ArbolFicha = ({ arbol }: { arbol: ArbolVista }) => {
  const especies = [...new Set(arbol.frutos.map((f) => f.especie))].join(", ");
  return (
    <div className="ficha">
      <h2>{arbol.nombre}</h2>
      <p className="suave">
        {arbol.lote}, {arbol.cultivo}
      </p>
      {arbol.frutos.length > 0 ? (
        <>
          <ul className="ficha__frutos" aria-label="Frutos">
            {arbol.frutos.map((f) => (
              <li key={f.id} title={NOMBRE_ESTADO[f.estado]}>
                <Mazorca estado={f.estado} size={22} />
                <span className="solo-lector">{NOMBRE_ESTADO[f.estado]}</span>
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
