import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "quiet";
  loading?: boolean;
}

const Button = ({ variant = "primary", loading = false, disabled, className = "", ...props }: ButtonProps) => (
  <button
    type="button"
    className={`boton${variant === "quiet" ? " boton--suave" : ""} ${className}`}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    {...props}
  />
);

export default Button;
