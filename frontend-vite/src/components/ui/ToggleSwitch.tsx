interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  labelledBy: string;
}

const ToggleSwitch = ({ checked, onChange, labelledBy }: ToggleSwitchProps) => (
  <button
    type="button"
    role="switch"
    className="interruptor"
    aria-checked={checked}
    aria-labelledby={labelledBy}
    onClick={() => onChange(!checked)}
  >
    <span />
  </button>
);

export default ToggleSwitch;
