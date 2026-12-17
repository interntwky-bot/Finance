import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { emailToUsername, localCredentials, normalizeUsername, usernameToEmail } from "@/lib/credentials";
import { supabase } from "@/lib/supabase";
import { LoginPage, SetupRequiredPage } from "@/pages/Login";

export interface AppUser {
  /** Login username — also used as the "recorded by" name on new entries. */
  name: string;
  role: string;
}

export interface CredentialChange {
  currentPassword: string;
  username: string;
  /** Leave empty to keep the current password. */
  newPassword?: string;
}

interface AuthContextValue {
  user: AppUser;
  mode: "local" | "supabase";
  signOut(): Promise<void>;
  changeCredentials(c: CredentialChange): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function supabaseUsername(s: Session) {
  const meta = (s.user.user_metadata ?? {}) as { username?: string };
  return meta.username || emailToUsername(s.user.email ?? "") || "admin";
}

/** Offline (browser-only) mode is only for trying the app on your own computer. */
function isLocalDevHost() {
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost");
}

/** Shows the sign-in (or first-time setup) page until the single account is signed in. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [localUser, setLocalUser] = useState<string | null>(() => (supabase ? null : localCredentials.currentSession()));
  const [checking, setChecking] = useState(!!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const changeCredentials = useCallback(
    async ({ currentPassword, username, newPassword }: CredentialChange) => {
      if (!supabase) {
        setLocalUser(await localCredentials.change(currentPassword, username, newPassword));
        return;
      }
      const email = session?.user.email;
      if (!email) throw new Error("Not signed in.");
      // Re-check the current password before changing anything.
      const check = await supabase.auth.signInWithPassword({ email, password: currentPassword });
      if (check.error) throw new Error("Current password is incorrect.");

      const nextEmail = usernameToEmail(username);
      const { data, error } = await supabase.auth.updateUser({
        ...(nextEmail !== email ? { email: nextEmail } : {}),
        ...(newPassword ? { password: newPassword } : {}),
        data: { username: normalizeUsername(username) },
      });
      if (error) throw new Error(error.message);
      if (data.user?.new_email) {
        throw new Error(
          "Supabase is waiting for an email confirmation before the username changes. Turn off “Confirm email” in Supabase Auth settings and try again.",
        );
      }
    },
    [session],
  );

  const value = useMemo<AuthContextValue | null>(() => {
    if (!supabase) {
      if (!localUser) return null;
      return {
        user: { name: localUser, role: "Administrator" },
        mode: "local",
        signOut: async () => {
          localCredentials.signOut();
          setLocalUser(null);
        },
        changeCredentials,
      };
    }
    if (!session) return null;
    return {
      user: { name: supabaseUsername(session), role: "Administrator" },
      mode: "supabase",
      signOut: async () => {
        await supabase!.auth.signOut();
      },
      changeCredentials,
    };
  }, [session, localUser, changeCredentials]);

  if (checking) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas">
        <div className="size-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" aria-label="Loading" />
      </div>
    );
  }
  // A live site without the shared database would let every visitor create their own login.
  if (!supabase && !isLocalDevHost()) return <SetupRequiredPage />;
  if (!value) return <LoginPage onLocalSignIn={setLocalUser} />;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
