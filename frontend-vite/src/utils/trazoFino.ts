import L from "leaflet";

type Interno = {
  _map: L.Map;
  _projectLatlngs(latlngs: L.LatLng[] | L.LatLng[][], result: L.Point[][], bounds: L.Bounds): void;
};

/**
 * Leaflet redondea cada vértice al píxel entero y las curvas se ven escalonadas.
 * Aquí se conserva la fracción. Usa un método interno de Leaflet 1.9: revisar al actualizarlo.
 */
L.Polygon.include({
  _projectLatlngs(this: Interno, latlngs, result, bounds) {
    if (!(latlngs[0] instanceof L.LatLng)) {
      (latlngs as L.LatLng[][]).forEach((anillo) => this._projectLatlngs(anillo, result, bounds));
      return;
    }
    const origen = this._map.getPixelOrigin();
    const anillo = (latlngs as L.LatLng[]).map((p) => this._map.project(p).subtract(origen));
    anillo.forEach((p) => bounds.extend(p));
    result.push(anillo);
  },
} satisfies Pick<Interno, "_projectLatlngs"> & ThisType<Interno>);
