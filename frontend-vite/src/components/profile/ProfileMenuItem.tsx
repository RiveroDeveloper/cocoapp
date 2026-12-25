import type { LucideIcon } from "lucide-react";

export interface ProfileMenuItemProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  disabled?: boolean;
  onClick: () => void;
}

const ProfileMenuItem = ({ icon: Icon, title, subtitle, disabled, onClick }: ProfileMenuItemProps) => (
  <li>
    <button type="button" disabled={disabled} onClick={onClick}>
      <Icon size={18} aria-hidden="true" />
      <span>
        {title}
        {subtitle && <span className="suave">{subtitle}</span>}
      </span>
    </button>
  </li>
);

export default ProfileMenuItem;
