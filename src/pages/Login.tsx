import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Lock, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Input, Label } from "@/components/ui/input";
import { Logo } from "@/components/layout/Sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { localCredentials, normalizeUsername, resolveLoginEmail, validateEmail, validatePassword, validateUsername } from "@/lib/credentials";
import { supabase } from "@/lib/supabase";

/** Asks the shared database whether the one login has been created yet. */
async function remoteHasAccount() {
  const { data, error } = await supabase!.rpc("app_has_account");
  // If the check is unavailable (migration not run yet), assume a login exists: sign-in is the safe default.
  return error ? true : data === true;
}

/**
 * Single-account sign-in. The very first visitor creates the username and
 * password; after that everyone must sign in with them.
 */
export function LoginPage({ onLocalSignIn }: { onLocalSignIn: (username: string) => void }) {
  const [setup, setSetup] = useState<boolean | null>(() => (supabase ? null : !localCredentials.hasAccount()));

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    remoteHasAccount().then((has) => !cancelled && setSetup(!has));
    return () => {
      cancelled = true;
    };
  }, []);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** Shared-database setup also needs a real email address (Supabase requires one). */
  const needsEmail = !!supabase && setup === true;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (setup) {
      const problem =
        validateUsername(username) ??
        (needsEmail ? validateEmail(email) : undefined) ??
        validatePassword(password) ??
        (password !== confirm ? "Passwords don’t match." : undefined);
      if (problem) return setError(problem);
    }
    setBusy(true);
    try {
      if (supabase && setup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { username: normalizeUsername(username) } },
        });
        if (error) {
          // The database refuses a second account: someone already created the login.
          if (/already has a login|database error saving new user|already registered/i.test(error.message)) {
            setSetup(false);
            setConfirm("");
            throw new Error("A login has already been created for TWKY Finance. Sign in with that username and password.");
          }
          throw new Error(error.message);
        }
        if (!data.session) {
          throw new Error("The login was created, but Supabase is waiting for an email confirmation. Turn off “Confirm email” in Supabase Auth settings, then sign in.");
        }
      } else if (supabase) {
        const loginEmail = await resolveLoginEmail(supabase, username);
        if (!loginEmail) throw new Error("Incorrect username or password.");
        const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Incorrect username or password." : error.message);
      } else if (setup) {
        onLocalSignIn(await localCredentials.create(username, password));
      } else {
        onLocalSignIn(await localCredentials.signIn(username, password));
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[440px_1fr]">
      <div className="hidden flex-col justify-between bg-navy-900 p-10 lg:flex">
        <Logo />
        <div>
          <img src="/logo.png" alt="" width={176} height={176} className="mb-8 size-44 rounded-3xl ring-1 ring-snow/10" />
          <p className="text-2xl leading-snug font-bold text-snow">Keep track of your finances, stay on budget.</p>
          <p className="mt-3 text-sm text-snow/50">Log expenses in seconds, chase pending payments, and see where the money goes.</p>
        </div>
        <p className="text-xs text-snow/35">TWKY Finance</p>
      </div>

      <div className="relative flex items-center justify-center px-4 py-10">
        <ThemeToggle className="absolute top-4 right-4" />
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <div className="inline-flex rounded-2xl bg-navy-900 p-3">
              <Logo />
            </div>
          </div>
          {setup === null ? (
            <div className="flex items-center gap-2 py-16 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" /> Checking login…
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-ink">{setup ? "Create your login" : "Sign in"}</h1>
              <p className="mt-1 text-sm text-muted">
                {setup
                  ? "You’re the first to open TWKY Finance. Choose the username and password everyone will use to sign in. You can change them later in Settings."
                  : "Enter the TWKY Finance username and password."}
              </p>

              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <div>
                  <Label htmlFor="login-username">Username</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
                    <Input
                      id="login-username"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="pl-10"
                      autoFocus
                    />
                  </div>
                </div>
                {needsEmail && (
                  <div>
                    <Label htmlFor="login-email">Email</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
                      <Input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-muted">A real address you own. It’s only used to recover the password — you’ll sign in with the username.</p>
                  </div>
                )}
                <div>
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute z-10 top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
                    <PasswordInput
                      id="login-password"
                      autoComplete={setup ? "new-password" : "current-password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                {setup && (
                  <div>
                    <Label htmlFor="login-confirm">Confirm password</Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute z-10 top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
                      <PasswordInput
                        id="login-confirm"
                        autoComplete="new-password"
                        required
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
                    <AlertCircle className="mt-px size-3.5 shrink-0" /> {error}
                  </p>
                )}

                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy ? (setup ? "Creating…" : "Signing in…") : setup ? "Create login" : "Sign in"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Shown on a deployed site that has no shared database: logins would only be per-browser there. */
export function SetupRequiredPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 text-center shadow-card">
        <img src="/logo.png" alt="" width={64} height={64} className="mx-auto mb-4 size-16 rounded-2xl" />
        <h1 className="text-lg font-bold text-ink">TWKY Finance isn’t connected yet</h1>
        <p className="mt-2 text-sm text-muted">
          This site needs its shared database (Supabase) before anyone can sign in. Without it, each visitor could create their own login.
        </p>
        <p className="mt-3 text-xs text-muted">
          Administrator: add <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_URL</code> and{" "}
          <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_ANON_KEY</code> to the hosting settings and redeploy. See the README.
        </p>
      </div>
    </div>
  );
}
