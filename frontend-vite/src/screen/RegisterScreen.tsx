import { useState } from "react";
import type { FormEvent } from "react";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAuth } from "../hooks/useAuth";

const RegisterScreen = ({ onSwitchToLogin }: { onSwitchToLogin: () => void }) => {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const distintas = confirmPassword !== "" && password !== confirmPassword;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) return;
    setError(null);
    setLoading(true);
    const fallo = await signUp(email.trim(), password, name.trim());
    setLoading(false);
    if (fallo) setError(fallo);
    else setEnviado(true);
  };

  if (enviado) {
    return (
      <section className="acceso vidrio" aria-labelledby="acceso-titulo">
        <h1 id="acceso-titulo">Revisa tu correo</h1>
        <p role="status">Enviamos un enlace a {email.trim()}. Ábrelo para confirmar la cuenta y después entra.</p>
        <Button className="boton--ancho" onClick={onSwitchToLogin}>
          Ir a entrar
        </Button>
      </section>
    );
  }

  return (
    <section className="acceso vidrio" aria-labelledby="acceso-titulo">
      <h1 id="acceso-titulo">Crear cuenta</h1>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <Field label="Nombre" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Field
          label="Correo"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          hint="Mínimo 6 caracteres."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Field
          label="Repite la contraseña"
          type="password"
          autoComplete="new-password"
          required
          error={distintas ? "Las contraseñas no coinciden." : undefined}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        {error && (
          <p className="campo__error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="boton--ancho" loading={loading}>
          {loading ? "Creando cuenta" : "Crear cuenta"}
        </Button>
      </form>
      <p>
        ¿Ya tienes cuenta?{" "}
        <button type="button" className="enlace" onClick={onSwitchToLogin}>
          Entrar
        </button>
      </p>
    </section>
  );
};

export default RegisterScreen;
