import { useId } from "react";
import type { InputHTMLAttributes } from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

const Field = ({ label, hint, error, ...props }: FieldProps) => {
  const id = useId();
  const nota = error ?? hint;
  return (
    <div className="campo">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={nota ? `${id}-nota` : undefined} {...props} />
      {nota && (
        <p id={`${id}-nota`} className={error ? "campo__error" : "suave"}>
          {nota}
        </p>
      )}
    </div>
  );
};

export default Field;
