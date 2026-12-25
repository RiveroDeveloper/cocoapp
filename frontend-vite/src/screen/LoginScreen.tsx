import { useState } from "react";
import type { FormEvent } from "react";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAuth } from "../hooks/useAuth";

const LoginScreen = ({ onSwitchToRegister }: { onSwitchToRegister: () => void }) => {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fallo = await signIn(email.trim(), password);
    setLoading(false);
    setError(fallo);
  };

  return (
    <section className="acceso vidrio" aria-labelledby="acceso-titulo">
      <h1 id="acceso-titulo">CocoaApp</h1>
      <p className="suave">El estado de tu cacao, árbol por árbol.</p>
      <form onSubmit={(e) => void handleSubmit(e)}>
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
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p className="campo__error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="boton--ancho" loading={loading}>
          {loading ? "Entrando" : "Entrar"}
        </Button>
      </form>
      <p>
        ¿No tienes cuenta?{" "}
        <button type="button" className="enlace" onClick={onSwitchToRegister}>
          Crear cuenta
        </button>
      </p>
    </section>
  );
};

export default LoginScreen;
