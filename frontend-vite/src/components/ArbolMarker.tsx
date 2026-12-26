import { memo, useEffect, useRef } from "react";
import type { LeafletKeyboardEvent, Marker as LMarker } from "leaflet";
import { Marker } from "react-leaflet";
import type { ArbolVista } from "../types/domain";
import { iconoArbol } from "../utils/mapIcons";
import { resumenFrutos } from "../utils/estados";

interface Props {
  arbol: ArbolVista;
  selected: boolean;
  dimmed: boolean;
  onSelect: (id: string) => void;
}

const ArbolMarker = ({ arbol, selected, dimmed, onSelect }: Props) => {
  const ref = useRef<LMarker>(null);
  const etiqueta = `${arbol.nombre}, ${arbol.lote}. ${resumenFrutos(arbol) || "Sin frutos"}`;

  // Clases en vez de un ícono nuevo: cambiar el ícono recrea el nodo y pierde el foco del teclado.
  useEffect(() => {
    const nodo = ref.current?.getElement();
    if (!nodo) return;
    nodo.classList.toggle("arbol--activo", selected);
    nodo.classList.toggle("arbol--tenue", dimmed);
    nodo.setAttribute("aria-label", etiqueta);
    nodo.dataset.arbol = arbol.id;
  }, [selected, dimmed, etiqueta, arbol.id, arbol.estado]);

  if (!arbol.posicion) return null;
  return (
    <Marker
      ref={ref}
      position={arbol.posicion}
      icon={iconoArbol(arbol.estado)}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{
        click: () => onSelect(arbol.id),
        // Leaflet solo abre con Enter los popups enlazados al marcador, y este es compartido.
        keydown: (e: LeafletKeyboardEvent) => {
          if (e.originalEvent.key !== "Enter" && e.originalEvent.key !== " ") return;
          e.originalEvent.preventDefault();
          onSelect(arbol.id);
        },
      }}
    />
  );
};

export default memo(ArbolMarker);
