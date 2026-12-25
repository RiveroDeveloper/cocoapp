import { useSyncExternalStore } from "react";

export const INTERVALOS = [1, 5, 15, 30] as const;

export interface AppSettings {
  theme: "light" | "dark";
  notifications: boolean;
  autoRefresh: boolean;
  /** Minutos entre recargas automáticas. */
  refreshMinutes: number;
}

const CLAVE = "cocoaApp_settings";

const porDefecto = (): AppSettings => ({
  theme: window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  notifications: true,
  autoRefresh: true,
  refreshMinutes: 5,
});

function leer(): AppSettings {
  const base = porDefecto();
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Partial<AppSettings>;
    return {
      theme: g.theme === "light" || g.theme === "dark" ? g.theme : base.theme,
      notifications: typeof g.notifications === "boolean" ? g.notifications : base.notifications,
      autoRefresh: typeof g.autoRefresh === "boolean" ? g.autoRefresh : base.autoRefresh,
      refreshMinutes: (INTERVALOS as readonly unknown[]).includes(g.refreshMinutes)
        ? g.refreshMinutes!
        : base.refreshMinutes,
    };
  } catch {
    return base;
  }
}

// Un solo estado compartido: antes cada pantalla tenía su copia y los cambios no llegaban a las demás.
let actual = leer();
const oyentes = new Set<() => void>();

const aplicarTema = () => {
  document.documentElement.dataset.theme = actual.theme;
};
aplicarTema();

function guardar(nuevo: AppSettings, persistir: boolean) {
  actual = nuevo;
  aplicarTema();
  try {
    if (persistir) localStorage.setItem(CLAVE, JSON.stringify(nuevo));
    else localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento (modo privado) los ajustes duran lo que dure la pestaña.
  }
  oyentes.forEach((f) => f());
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
  guardar({ ...actual, [key]: value }, true);

const resetSettings = () => guardar(porDefecto(), false);

export function useSettings() {
  const settings = useSyncExternalStore(suscribir, () => actual);
  return { settings, updateSetting, resetSettings };
}
