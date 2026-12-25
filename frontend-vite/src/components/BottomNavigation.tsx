import { tabs, type TabId } from "../config/tabs";
import BottomNavItem from "./BottomNavItem";
import "../styles/BottomNavigation.css";

const BottomNavigation = ({ activeTab }: { activeTab: TabId }) => (
  <nav className="dock vidrio" aria-label="Principal">
    {tabs.map((tab) => (
      <BottomNavItem key={tab.id} id={tab.id} icon={tab.icon} label={tab.label} active={tab.id === activeTab} />
    ))}
  </nav>
);

export default BottomNavigation;
