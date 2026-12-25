import type { LucideIcon } from "lucide-react";
import type { TabId } from "../config/tabs";
import { irA } from "../hooks/useRuta";

interface BottomNavItemProps {
  id: TabId;
  icon: LucideIcon;
  label: string;
  active: boolean;
}

const BottomNavItem = ({ id, icon: Icon, label, active }: BottomNavItemProps) => (
  <button type="button" className="dock__item" aria-current={active ? "page" : undefined} onClick={() => irA(id)}>
    <Icon size={18} strokeWidth={active ? 2.25 : 1.9} aria-hidden="true" />
    <span>{label}</span>
  </button>
);

export default BottomNavItem;
