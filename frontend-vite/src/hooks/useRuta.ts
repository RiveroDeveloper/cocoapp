import { useSyncExternalStore } from "react";
import { tabs, type TabId } from "../config/tabs";

const suscribir = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};

/** La pantalla vive en la URL (#/zonas), así funcionan el botón Atrás y los enlaces. */
export function useRuta() {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash);
  const [, seccion = "", vista = ""] = hash.split("/");
  const tab: TabId = tabs.find((t) => t.ruta !== "" && t.ruta === seccion)?.id ?? "map";
  return { tab, vista };
}

export function irA(tab: TabId, vista = "") {
  const ruta = tabs.find((t) => t.id === tab)?.ruta ?? "";
  window.location.hash = ["", ruta, vista].join("/").replace(/\/$/, "") || "/";
}
