import type { Estado } from "../types/domain";
import { MAZORCA, claseMazorca } from "../utils/mapIcons";

const Mazorca = ({ estado, size = 16 }: { estado: Estado | null; size?: number }) => (
  <svg className={claseMazorca(estado)} viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
    <g transform="rotate(32 16 16)">
      <path className="mazorca__tallo" d={MAZORCA.tallo} />
      <path className="mazorca__cuerpo" d={MAZORCA.cuerpo} />
      <path className="mazorca__surcos" d={MAZORCA.surcos} />
    </g>
  </svg>
);

export default Mazorca;
