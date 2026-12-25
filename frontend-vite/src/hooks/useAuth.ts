import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { AUTH_DISABLED } from "../utils/api";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatar?: string;
}

interface AuthContexto {
  authUser: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  /** Demo pública: se entra sin cuenta y nada se escribe en el servidor. */
  demo: boolean;
  /** Devuelven null si todo salió bien, o el mensaje de error para mostrar. */
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, name: string) => Promise<string | null>;
  signOut: () => Promise<string | null>;
  refreshUser: () => Promise<void>;
}

const DEMO_USER: AuthUser = { id: "demo-user", email: "", name: "Visitante" };

export const cargarSupabase = async (): Promise<SupabaseClient> =>
  (await import("../utils/SupabaseClient")).getSupabase();

const aUsuario = (u: User): AuthUser => {
  const meta = u.user_metadata as { name?: string; avatar_url?: string | null };
  return {
    id: u.id,
    email: u.email ?? "",
    name: meta.name || u.email?.split("@")[0] || "Usuario",
    avatar: meta.avatar_url ?? undefined,
  };
};

export function mensajeError(err: unknown): string {
  const { code = "", message = "" } = (err ?? {}) as { code?: string; message?: string };
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message))
    return "El correo o la contraseña no coinciden.";
  if (code === "email_not_confirmed" || /not confirmed/i.test(message))
    return "Confirma tu correo con el enlace que te enviamos antes de entrar.";
  if (code === "user_already_exists" || /already registered/i.test(message))
    return "Ya existe una cuenta con ese correo.";
  if (/rate_limit/.test(code) || /rate limit/i.test(message))
    return "Demasiados intentos seguidos. Espera unos minutos.";
  if (/password/i.test(code + message)) return "La contraseña no cumple los requisitos. Usa al menos 6 caracteres.";
  if (/fetch|network/i.test(message)) return "No hay conexión con el servidor. Inténtalo de nuevo.";
  if (/VITE_/.test(message)) return "El inicio de sesión no está configurado en este servidor.";
  return "Algo falló. Inténtalo de nuevo en un momento.";
}

const Contexto = createContext<AuthContexto | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(AUTH_DISABLED ? DEMO_USER : null);
  const [loading, setLoading] = useState(!AUTH_DISABLED);

  useEffect(() => {
    if (AUTH_DISABLED) return;
    let vivo = true;
    let cancelar = () => {};
    cargarSupabase()
      .then((supabase) => {
        if (!vivo) return;
        // Emite la sesión guardada al suscribirse y luego cada cambio.
        const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => {
          setAuthUser(sesion?.user ? aUsuario(sesion.user) : null);
          setLoading(false);
        });
        cancelar = () => data.subscription.unsubscribe();
      })
      .catch(() => {
        // Sin configuración se muestra el acceso; el error aparece al intentar entrar.
        if (vivo) setLoading(false);
      });
    return () => {
      vivo = false;
      cancelar();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { error } = await (await cargarSupabase()).auth.signInWithPassword({ email, password });
      return error ? mensajeError(error) : null;
    } catch (err) {
      return mensajeError(err);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    try {
      const { error } = await (await cargarSupabase()).auth.signUp({ email, password, options: { data: { name } } });
      return error ? mensajeError(error) : null;
    } catch (err) {
      return mensajeError(err);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { error } = await (await cargarSupabase()).auth.signOut();
      return error ? mensajeError(error) : null;
    } catch (err) {
      return mensajeError(err);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await (await cargarSupabase()).auth.getUser();
    if (data.user) setAuthUser(aUsuario(data.user));
  }, []);

  const valor = useMemo(
    () => ({
      authUser,
      loading,
      isAuthenticated: authUser !== null,
      demo: AUTH_DISABLED,
      signIn,
      signUp,
      signOut,
      refreshUser,
    }),
    [authUser, loading, signIn, signUp, signOut, refreshUser]
  );

  return createElement(Contexto.Provider, { value: valor }, children);
}

export function useAuth() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useAuth necesita estar dentro de AuthProvider");
  return valor;
}
