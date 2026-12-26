import { useCallback, useState } from "react";
import { Toaster } from "sonner";
import BottomNavigation from "./components/BottomNavigation";
import EstadoCarga from "./components/EstadoCarga";
import FiltroEstados from "./components/FiltroEstados";
import type { Seleccion } from "./components/Map";
import NotificationBell from "./components/NotificationBell";
import VistaFinca from "./components/VistaFinca";
import { useAuth } from "./hooks/useAuth";
import { useGeoData } from "./hooks/useGeoData";
import { useNotifications } from "./hooks/useNotifications";
import { irA, useRuta } from "./hooks/useRuta";
import { useSettings } from "./hooks/useSettings";
import LoginScreen from "./screen/LoginScreen";
import ProfileScreen from "./screen/ProfileScreen";
import RegisterScreen from "./screen/RegisterScreen";
import StatsScreen from "./screen/StatsScreen";
import ZonesScreen from "./screen/ZonesScreen";
import type { Estado } from "./types/domain";
import { USA_MUESTRA } from "./utils/api";
import { esMovil } from "./utils/mapView";
import type { Aviso } from "./utils/notifications";

function App() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { settings } = useSettings();
  const { tab, vista } = useRuta();
  const [authView, setAuthView] = useState<"login" | "register">("login");
  const [filtro, setFiltro] = useState<Estado | null>(null);
  const [loteActivo, setLoteActivo] = useState<string | null>(null);
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);

  const minutos = settings.autoRefresh ? settings.refreshMinutes : null;
  const geo = useGeoData(isAuthenticated, minutos);
  const { finca } = geo;
  const avisos = useNotifications(finca, geo.listo, isAuthenticated && settings.notifications, minutos);

  const elegir = useCallback(
    (arbolId: string | null, modo: Seleccion["modo"]) =>
      setSeleccion((s) => (arbolId ? { arbolId, modo, vez: (s?.vez ?? 0) + 1 } : null)),
    []
  );
  const tocarArbol = useCallback(
    (id: string | null) => {
      if (id && esMovil()) irA("map");
      elegir(id, "tocar");
    },
    [elegir]
  );

  // En móvil el panel taparía el árbol: se cierra para dejar ver el mapa.
  const irAlArbol = useCallback(
    (id: string) => {
      if (esMovil()) irA("map");
      elegir(id, "volar");
    },
    [elegir]
  );

  const verLote = useCallback((id: string | null) => {
    setSeleccion(null);
    setLoteActivo(id);
  }, []);
  const abrirLote = useCallback(
    (id: string) => {
      verLote(id);
      irA("zones");
    },
    [verLote]
  );

  const abrirAviso = (a: Aviso) => {
    if (a.arbolId) irAlArbol(a.arbolId);
    else if (a.loteId) abrirLote(a.loteId);
  };

  return (
    <div className="app">
      {isAuthenticated ? (
        <>
          <header className="barra">
            <p className="marca vidrio">
              <strong>CocoaApp</strong>
              {finca.nombre && <span className="marca__finca">{finca.nombre}</span>}
              {USA_MUESTRA && <span className="marca__muestra">Datos de muestra</span>}
            </p>
            <FiltroEstados conteo={finca.conteo} listo={geo.listo} filtro={filtro} onChange={setFiltro} />
            <NotificationBell
              avisos={avisos}
              listo={geo.listo}
              desactivados={!settings.notifications}
              onAbrir={abrirAviso}
            />
          </header>
          {tab === "zones" && (
            <ZonesScreen
              geo={geo}
              loteActivo={loteActivo}
              arbolActivo={seleccion?.arbolId ?? null}
              onLote={verLote}
              onArbol={irAlArbol}
            />
          )}
          {tab === "stats" && (
            <StatsScreen geo={geo} loteActivo={loteActivo} onLote={verLote} onArbol={irAlArbol} />
          )}
          {tab === "profile" && <ProfileScreen geo={geo} vista={vista} />}
          <EstadoCarga
            geo={geo}
            onReintentar={() => {
              void geo.recargar();
              if (settings.notifications) void avisos.recargar();
            }}
          />
          <BottomNavigation activeTab={tab} />
        </>
      ) : (
        !authLoading &&
        (authView === "login" ? (
          <LoginScreen onSwitchToRegister={() => setAuthView("register")} />
        ) : (
          <RegisterScreen onSwitchToLogin={() => setAuthView("login")} />
        ))
      )}
      <main aria-label="Mapa de la finca">
        <VistaFinca
          finca={finca}
          cultivos={geo.cultivos}
          completo={geo.completo}
          bloqueado={!isAuthenticated}
          tab={tab}
          filtro={filtro}
          loteActivo={tab === "zones" || tab === "stats" ? loteActivo : null}
          seleccion={tab !== "map" && esMovil() ? null : seleccion}
          onSelectArbol={tocarArbol}
          onSelectLote={abrirLote}
        />
      </main>
      <Toaster position="top-center" theme={settings.theme} closeButton offset={76} mobileOffset={{ top: 128 }} />
    </div>
  );
}

export default App;
