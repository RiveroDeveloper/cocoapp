import type { Estado } from "../types/domain";
import { MAZORCA, imagenMazorca } from "../utils/mapIcons";

const Mazorca = ({ estado, size = 16 }: { estado: Estado | null; size?: number }) => {
  if (estado) {
    return <img className="mazorca" src={imagenMazorca(estado)} width={size} height={size} alt="" draggable={false} />;
  }
  return (
    <svg className="mazorca" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <g transform="rotate(32 16 16)">
        <path className="mazorca__tallo" d={MAZORCA.tallo} />
        <path className="mazorca__cuerpo" d={MAZORCA.cuerpo} />
        <path className="mazorca__surcos" d={MAZORCA.surcos} />
      </g>
    </svg>
  );
};

export default Mazorca;
