import { useState, type FormEvent } from "react";
import { AlertCircle, Lock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Input, Label } from "@/components/ui/input";
import { Logo } from "@/components/layout/Sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { localCredentials, usernameToEmail, validatePassword, validateUsername } from "@/lib/credentials";
import { supabase } from "@/lib/supabase";

/**
 * Single-account sign-in. In offline mode with no login saved yet, it asks to
 * create the username and password first.
 */
export function LoginPage({ onLocalSignIn }: { onLocalSignIn: (username: string) => void }) {
  const [setup] = useState(() => !supabase && !localCredentials.hasAccount());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (setup) {
      const problem = validateUsername(username) ?? validatePassword(password) ?? (password !== confirm ? "Passwords don’t match." : undefined);
      if (problem) return setError(problem);
    }
    setBusy(true);
    try {
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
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
          <h1 className="text-2xl font-bold tracking-tight text-ink">{setup ? "Create your login" : "Sign in"}</h1>
          <p className="mt-1 text-sm text-muted">
            {setup
              ? "Choose the username and password for TWKY Finance. You can change them later in Settings."
              : "Enter your TWKY Finance username and password."}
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
        </div>
      </div>
    </div>
  );
}
