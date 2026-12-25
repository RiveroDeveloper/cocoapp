import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import type { Avisos } from "../hooks/useNotifications";
import { haceCuanto, type Aviso } from "../utils/notifications";
import Mazorca from "./Mazorca";
import "../styles/notification-dropdown.css";

interface NotificationBellProps {
  avisos: Avisos;
  listo: boolean;
  desactivados: boolean;
  onAbrir: (aviso: Aviso) => void;
}

const NotificationBell = ({ avisos, listo, desactivados, onAbrir }: NotificationBellProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const { avisos: lista, sinLeer } = avisos;

  useEffect(() => {
    if (!isOpen) return;
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", fuera, true);
    return () => document.removeEventListener("pointerdown", fuera, true);
  }, [isOpen]);

  const abrir = (a: Aviso) => {
    void avisos.marcarLeido(a.id);
    if (a.arbolId || a.loteId) {
      setIsOpen(false);
      onAbrir(a);
    }
  };

  let vacio = "No hay avisos pendientes.";
  if (desactivados) vacio = "Los avisos están apagados. Puedes activarlos en Perfil, Ajustes.";
  else if (!listo) vacio = "Los avisos aparecen cuando terminan de cargar los datos.";

  return (
    <div
      className="avisos"
      ref={caja}
      onKeyDown={(e) => {
        if (e.key === "Escape" && isOpen) {
          setIsOpen(false);
          boton.current?.focus();
        }
      }}
    >
      <button
        ref={boton}
        type="button"
        className="avisos__campana vidrio"
        aria-label={sinLeer ? `Avisos, ${sinLeer} sin leer` : "Avisos"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Bell size={18} />
        {sinLeer > 0 && <span className="avisos__cuenta">{sinLeer > 99 ? "99+" : sinLeer}</span>}
      </button>

      {isOpen && (
        <div className="avisos__lista vidrio vidrio--denso">
          <header>
            <h2>Avisos</h2>
            {sinLeer > 0 && (
              <button type="button" className="enlace" onClick={() => void avisos.marcarTodos()}>
                Marcar todos como leídos
              </button>
            )}
          </header>
          {lista.length === 0 ? (
            <p className="avisos__vacio suave">{vacio}</p>
          ) : (
            <ul>
              {lista.map((a) => (
                <li key={a.id} className={a.read ? "aviso" : "aviso aviso--nuevo"}>
                  <button type="button" className="aviso__texto" onClick={() => abrir(a)}>
                    {a.arbolId || a.loteId ? (
                      <Mazorca estado={a.arbolId ? "enfermo" : "maduro"} size={20} />
                    ) : (
                      <Bell size={17} aria-hidden="true" />
                    )}
                    <span>
                      <strong>{a.title}</strong>
                      {a.message !== a.title && <span className="suave">{a.message}</span>}
                      {a.timestamp && <time className="suave" dateTime={a.timestamp}>{haceCuanto(a.timestamp)}</time>}
                      {!a.read && <span className="solo-lector">Sin leer</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icono"
                    aria-label={`Descartar: ${a.title}`}
                    title="Descartar"
                    onClick={() => void avisos.borrar(a.id)}
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
