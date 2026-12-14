import {
  MapContainer,
  TileLayer,
  GeoJSON,
  useMap,
} from "react-leaflet";
import { useState, useEffect } from "react";
import { useLotes } from "../hooks/useLotes";
import { useCultivos } from "../hooks/useCultivos";
import { useArboles } from "../hooks/useArboles";
import { loteStyle, cultivoStyle } from "../utils/mapStyles";
import NotificationBell from "./NotificationBell";
import ArbolMarker from "./ArbolMarker";
import "../styles/notification-bell.css";
import "../styles/notification-footer.css";
import "../styles/notification-dropdown.css";
import type { FeatureCollection } from "geojson";

interface MapProps {
  geodata: FeatureCollection | null;
  notifications: any[];
  unreadCount: number;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDelete: (id: string) => void;
  focusArbolId?: string | null; // ID del árbol al que hacer zoom
}

const Map: React.FC<MapProps> = ({
  geodata,
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onDelete,
  focusArbolId,
}) => {
  void geodata;
  const { lotesData, loading: lotesLoading } = useLotes();
  const { cultivosData, loading: cultivosLoading } = useCultivos();
  const { arbolesData, loading: arbolesLoading } = useArboles();
  const [selectedArbol, setSelectedArbol] = useState<string | null>(null);
  const [dismissedLoadingBanner, setDismissedLoadingBanner] = useState(false);

  const isLoadingResources = lotesLoading || cultivosLoading || arbolesLoading;

  const fincaUnoPosition: [number, number] = [6.82091, -73.631639];
  
  // Función para obtener el nombre del estado (movida aquí desde el hook)
  const getNombreEstado = (estado?: string) => {
    if (!estado) return "Desconocido";
    return estado.charAt(0).toUpperCase() + estado.slice(1).toLowerCase();
  };

  // Componente interno para manejar el zoom al árbol
  const ZoomToArbol: React.FC<{ arbolId: string | null | undefined }> = ({ arbolId }) => {
    const map = useMap();

    useEffect(() => {
      if (arbolId && arbolesData) {
        const arbol = arbolesData.find((a) => a.arbol_id === arbolId);
        if (arbol && arbol.ubicacion) {
          const coordinates = arbol.ubicacion.coordinates;
          if (coordinates && Array.isArray(coordinates) && coordinates.length === 2) {
            // Leaflet usa [lat, lng], GeoJSON usa [lng, lat]
            const [lng, lat] = coordinates;
            // Hacer zoom animado al árbol con un nivel de zoom alto
            setTimeout(() => {
              map.setView([lat, lng], 20, { 
                animate: true, 
                duration: 1.5,
                easeLinearity: 0.5
              });
            }, 100);
            // Seleccionar el árbol automáticamente
            setSelectedArbol(arbolId);
          }
        }
      }
    }, [arbolId, arbolesData, map]);

    return null;
  };

  return (
    <div style={{ height: "100%", width: "100%", position: "relative" }}>
      <MapContainer
        center={fincaUnoPosition}
        zoom={17}
        style={{ height: "100%", width: "100%" }}
      >
            {/* Componente para hacer zoom al árbol seleccionado */}
            <ZoomToArbol arbolId={focusArbolId} />
            
            <TileLayer
              url="https://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}"
              maxZoom={20}
              subdomains={["mt0", "mt1", "mt2", "mt3"]}
              attribution="© Google"
            />

        {/* Lotes */}
        {lotesData && (
          <GeoJSON
            data={lotesData}
            style={loteStyle}
            onEachFeature={(feature, layer) => {
              const nombre = feature.properties?.nombre || "Lote sin nombre";
              layer.bindPopup(`<b>${nombre}</b>`);
            }}
          />
        )}

        {/* Cultivos */}
        {cultivosData && (
          <GeoJSON
            data={cultivosData}
            style={cultivoStyle}
            onEachFeature={(feature, layer) => {
              layer.bindPopup(feature.properties?.nombre || "Cultivo");
            }}
          />
        )}

        {/* Árboles */}
        {arbolesData &&
          arbolesData.map((a) => (
            <ArbolMarker
              key={a.arbol_id}
              arbol={a}
              selected={selectedArbol}
              onSelect={setSelectedArbol}
              getNombreEstado={getNombreEstado}
            />
          ))}
      </MapContainer>

      {/* Cartel de carga de recursos del backend */}
      {isLoadingResources && !dismissedLoadingBanner && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "absolute",
            top: "16px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "10px 16px",
            borderRadius: "12px",
            backgroundColor: "var(--card-bg, #ffffff)",
            color: "var(--text-primary, #1a1a1a)",
            border: "1px solid var(--border-color, #e5e7eb)",
            boxShadow: "var(--shadow-lg, 0 10px 15px -3px rgba(0,0,0,0.15))",
            maxWidth: "calc(100% - 96px)",
            fontSize: "13.5px",
            lineHeight: 1.4,
          }}
        >
          <span
            style={{
              width: "16px",
              height: "16px",
              borderRadius: "50%",
              border: "2.5px solid var(--primary-green-light, #d1fae5)",
              borderTopColor: "var(--primary-green, #10b981)",
              animation: "logo-spin 0.9s linear infinite",
              flexShrink: 0,
            }}
          />
          <span>
            <strong>Cargando recursos del mapa...</strong> El servidor puede tardar unos segundos en despertar, espera un momento para ver los lotes y árboles.
          </span>
          <button
            type="button"
            onClick={() => setDismissedLoadingBanner(true)}
            aria-label="Cerrar aviso"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-secondary, #6c757d)",
              cursor: "pointer",
              fontSize: "16px",
              lineHeight: 1,
              padding: "2px 4px",
              marginLeft: "4px",
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* Campana */}
      <NotificationBell
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAsRead={onMarkAsRead}
        onMarkAllAsRead={onMarkAllAsRead}
        onDelete={onDelete}
      />
    </div>
  );
};

export default Map;
