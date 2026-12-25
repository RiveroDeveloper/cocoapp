import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowLeft, ChevronDown, ChevronUp, X } from "lucide-react";
import { irA } from "../hooks/useRuta";
import { esMovil, sinMovimiento } from "../utils/mapView";

interface PanelProps {
  title: string;
  onBack?: () => void;
  children: ReactNode;
}

/** Panel lateral en escritorio y hoja inferior en móvil. El mapa sigue vivo detrás. */
const Panel = ({ title, onBack, children }: PanelProps) => {
  const ref = useRef<HTMLElement>(null);
  const [alta, setAlta] = useState(false);

  useGSAP(
    () => {
      if (sinMovimiento()) return;
      const desde = esMovil() ? { y: 28 } : { x: -20 };
      gsap.from(ref.current, { ...desde, autoAlpha: 0, duration: 0.32, ease: "power3.out", clearProps: "all" });
    },
    { scope: ref }
  );

  return (
    <section
      ref={ref}
      className={`panel vidrio${alta ? " panel--alta" : ""}`}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "Escape") irA("map");
      }}
    >
      <header className="panel__cabeza">
        {onBack && (
          <button type="button" className="icono" aria-label="Volver" onClick={onBack}>
            <ArrowLeft size={18} />
          </button>
        )}
        <h1>{title}</h1>
        <button
          type="button"
          className="icono panel__estirar"
          aria-label={alta ? "Reducir panel" : "Ampliar panel"}
          aria-expanded={alta}
          onClick={() => setAlta(!alta)}
        >
          {alta ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
        <button type="button" className="icono" aria-label="Cerrar panel" onClick={() => irA("map")}>
          <X size={18} />
        </button>
      </header>
      <div className="panel__cuerpo">{children}</div>
    </section>
  );
};

export default Panel;
