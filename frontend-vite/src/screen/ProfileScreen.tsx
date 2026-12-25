import { CircleHelp, Download, LogOut, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import Panel from "../components/Panel";
import ProfileHeader from "../components/profile/ProfileHeader";
import ProfileMenu from "../components/profile/ProfileMenu";
import ProfileStats from "../components/profile/ProfileStats";
import { useAuth } from "../hooks/useAuth";
import { useAvatar } from "../hooks/useAvatar";
import type { GeoData } from "../hooks/useGeoData";
import { useProfileStats } from "../hooks/useProfileStats";
import { irA } from "../hooks/useRuta";
import { USA_MUESTRA } from "../utils/api";
import { descargarReporte } from "../utils/reporte";
import HelpScreen from "./HelpScreen";
import SettingsScreen from "./SettingsScreen";

const ProfileScreen = ({ geo, vista }: { geo: GeoData; vista: string }) => {
  const { authUser, demo, signOut, refreshUser } = useAuth();
  const { uploadAvatar, uploading } = useAvatar();
  const stats = useProfileStats(geo.finca);

  if (vista === "ajustes") return <SettingsScreen />;
  if (vista === "ayuda") return <HelpScreen />;
  if (!authUser) return null;

  const cambiarFoto = async (file: File) => {
    if (await uploadAvatar(authUser.id, file)) await refreshUser();
  };
  const salir = async () => {
    const error = await signOut();
    if (error) toast.error(error);
    else irA("map");
  };

  return (
    <Panel title="Perfil">
      <ProfileHeader
        name={authUser.name}
        detail={demo ? "Demo abierta, sin cuenta" : authUser.email}
        avatar={authUser.avatar}
        uploading={uploading}
        onAvatarChange={demo ? undefined : (f) => void cambiarFoto(f)}
      />
      {geo.listo && <ProfileStats stats={stats} />}
      <ProfileMenu
        items={[
          {
            icon: Download,
            title: "Descargar reporte",
            subtitle: geo.finca.total ? "CSV con el estado de cada fruto" : "Disponible cuando haya frutos",
            disabled: geo.finca.total === 0,
            onClick: () => descargarReporte(geo.finca, USA_MUESTRA),
          },
          { icon: SlidersHorizontal, title: "Ajustes", onClick: () => irA("profile", "ajustes") },
          { icon: CircleHelp, title: "Ayuda", onClick: () => irA("profile", "ayuda") },
          ...(demo ? [] : [{ icon: LogOut, title: "Cerrar sesión", onClick: () => void salir() }]),
        ]}
      />
    </Panel>
  );
};

export default ProfileScreen;
