import { useState, type FormEvent } from "react";
import { KeyRound, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/input";
import { normalizeUsername, validatePassword, validateUsername } from "@/lib/credentials";
import { cn } from "@/lib/utils";
import { useAuth } from "@/store/AuthContext";
import { useTheme, type ThemePreference } from "@/store/ThemeContext";
import { useUI } from "@/store/UIContext";

export function AppearanceCard() {
  const { preference, setPreference } = useTheme();
  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>“System” follows your device’s light or dark setting.</CardDescription>
        </div>
      </CardHeader>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 px-5 pb-5">
        {options.map(({ value, label, icon: Icon }) => {
          const active = preference === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPreference(value)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-sm font-semibold transition-colors",
                active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-slate-600 hover:bg-slate-50",
              )}
            >
              <Icon className="size-5" />
              {label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

export function LoginSettingsCard() {
  const { user, changeCredentials } = useAuth();
  const { toast } = useUI();
  const [username, setUsername] = useState(user.name);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const changed = normalizeUsername(username) !== user.name || next.length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string | undefined> = {
      username: validateUsername(username),
      current: current ? undefined : "Enter your current password.",
      next: next ? validatePassword(next) : undefined,
      confirm: next && next !== confirm ? "Passwords don’t match." : undefined,
    };
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setBusy(true);
    try {
      await changeCredentials({ currentPassword: current, username, newPassword: next || undefined });
      setCurrent("");
      setNext("");
      setConfirm("");
      setUsername(normalizeUsername(username));
      toast("Login details updated");
    } catch (err) {
      const msg = (err as Error).message;
      if (/current password/i.test(msg)) setErrors({ current: msg });
      else toast(msg, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Login</CardTitle>
          <CardDescription>The username and password used to sign in to TWKY Finance.</CardDescription>
        </div>
        <KeyRound className="hidden size-5 text-muted sm:block" />
      </CardHeader>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <Label htmlFor="acc-username">Username</Label>
          <Input id="acc-username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
          <FieldError>{errors.username}</FieldError>
        </div>
        <div>
          <Label htmlFor="acc-new">New password</Label>
          <PasswordInput id="acc-new" autoComplete="new-password" placeholder="Leave blank to keep" value={next} onChange={(e) => setNext(e.target.value)} />
          <FieldError>{errors.next}</FieldError>
        </div>
        <div>
          <Label htmlFor="acc-confirm">Confirm new password</Label>
          <PasswordInput id="acc-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={!next} />
          <FieldError>{errors.confirm}</FieldError>
        </div>
        <div>
          <Label htmlFor="acc-current">Current password</Label>
          <PasswordInput id="acc-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <FieldError>{errors.current}</FieldError>
        </div>
        <div className="flex items-end sm:justify-end">
          <Button type="submit" className="w-full sm:w-auto" disabled={busy || !changed}>
            {busy ? "Saving…" : "Update Login"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
