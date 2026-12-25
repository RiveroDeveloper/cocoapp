import { ChartNoAxesColumn, Map as MapIcon, Trees, User } from "lucide-react";

export const tabs = [
  { id: "map", ruta: "", icon: MapIcon, label: "Mapa" },
  { id: "zones", ruta: "zonas", icon: Trees, label: "Zonas" },
  { id: "stats", ruta: "estadisticas", icon: ChartNoAxesColumn, label: "Estadísticas" },
  { id: "profile", ruta: "perfil", icon: User, label: "Perfil" },
] as const;

export type TabId = (typeof tabs)[number]["id"];
