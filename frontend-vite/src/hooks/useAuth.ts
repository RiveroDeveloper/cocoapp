import { useState, useEffect } from "react";
import { supabase } from "../utils/SupabaseClient";
import type { User, Session } from "@supabase/supabase-js";

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
}

// When auth is disabled (demo mode), visitors are treated as a logged-in demo
// user so every feature works without signing in. Set VITE_AUTH_DISABLED to
// false (or remove it) to restore the normal login flow.
const AUTH_DISABLED = (import.meta.env.VITE_AUTH_DISABLED ?? 'false') === 'true';

const DEMO_USER: AuthUser = {
  id: "demo-user",
  email: "demo@cocoa.local",
  name: "Demo User",
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(AUTH_DISABLED ? ({} as User) : null);
  const [session, setSession] = useState<Session | null>(AUTH_DISABLED ? ({} as Session) : null);
  const [loading, setLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(AUTH_DISABLED ? DEMO_USER : null);

  useEffect(() => {
    if (AUTH_DISABLED) {
      setLoading(false);
      return;
    }

    // Verificar sesión actual
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      
      if (session?.user) {
        setAuthUser({
          id: session.user.id,
          email: session.user.email || "",
          name: session.user.user_metadata?.name || session.user.email?.split("@")[0] || "Usuario",
          avatar: session.user.user_metadata?.avatar_url,
        });
      }
    });

    // Escuchar cambios en la autenticación
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        setAuthUser({
          id: session.user.id,
          email: session.user.email || "",
          name: session.user.user_metadata?.name || session.user.email?.split("@")[0] || "Usuario",
          avatar: session.user.user_metadata?.avatar_url,
        });
      } else {
        setAuthUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) throw error;
      return { data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  };

  const signUp = async (email: string, password: string, name?: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name || email.split("@")[0],
          },
        },
      });
      
      if (error) throw error;
      return { data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  };

  const refreshUser = async () => {
    try {
      const { data: { user: updatedUser } } = await supabase.auth.getUser();
      if (updatedUser) {
        setUser(updatedUser);
        setAuthUser({
          id: updatedUser.id,
          email: updatedUser.email || "",
          name: updatedUser.user_metadata?.name || updatedUser.email?.split("@")[0] || "Usuario",
          avatar: updatedUser.user_metadata?.avatar_url,
        });
      }
    } catch (error) {
      console.error("Error refreshing user:", error);
    }
  };

  return {
    user,
    session,
    authUser,
    loading,
    signIn,
    signUp,
    signOut,
    refreshUser,
    isAuthenticated: !!user,
  };
}

