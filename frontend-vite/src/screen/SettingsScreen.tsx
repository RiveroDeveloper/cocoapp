import { toast } from "sonner";
import Panel from "../components/Panel";
import Button from "../components/ui/Button";
import ToggleSwitch from "../components/ui/ToggleSwitch";
import { irA } from "../hooks/useRuta";
import { INTERVALOS, useSettings } from "../hooks/useSettings";
import { plural } from "../utils/estados";

const TEMAS = [
  { valor: "light", nombre: "Claro" },
  { valor: "dark", nombre: "Oscuro" },
] as const;

const SettingsScreen = () => {
  const { settings, updateSetting, resetSettings } = useSettings();
  return (
    <Panel title="Ajustes" onBack={() => irA("profile")}>
      <div className="ajuste">
        <span id="aj-tema">Tema</span>
        <div className="segmentos" role="group" aria-labelledby="aj-tema">
          {TEMAS.map((t) => (
            <button
              key={t.valor}
              type="button"
              aria-pressed={settings.theme === t.valor}
              onClick={() => updateSetting("theme", t.valor)}
            >
              {t.nombre}
            </button>
          ))}
        </div>
      </div>

      <div className="ajuste">
        <span id="aj-avisos">
          Avisos
          <span className="suave">Frutos enfermos y maduros</span>
        </span>
        <ToggleSwitch
          labelledBy="aj-avisos"
          checked={settings.notifications}
          onChange={(v) => updateSetting("notifications", v)}
        />
      </div>

      <div className="ajuste">
        <span id="aj-recarga">
          Actualizar solo
          <span className="suave">Vuelve a pedir los datos del campo</span>
        </span>
        <ToggleSwitch
          labelledBy="aj-recarga"
          checked={settings.autoRefresh}
          onChange={(v) => updateSetting("autoRefresh", v)}
        />
      </div>

      {settings.autoRefresh && (
        <label className="ajuste">
          <span>Cada cuánto</span>
          <select
            value={settings.refreshMinutes}
            onChange={(e) => updateSetting("refreshMinutes", Number(e.target.value))}
          >
            {INTERVALOS.map((m) => (
              <option key={m} value={m}>
                {plural(m, "minuto", "minutos")}
              </option>
            ))}
          </select>
        </label>
      )}

      <Button
        variant="quiet"
        className="boton--ancho"
        onClick={() => {
          resetSettings();
          toast.success("Ajustes restaurados.");
        }}
      >
        Restaurar ajustes
      </Button>
    </Panel>
  );
};

export default SettingsScreen;
