import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The app has a single login: one username + password.
 *
 * - Offline mode: the username and a salted PBKDF2 hash of the password are kept in
 *   this browser's localStorage. This keeps casual visitors out, but anyone with access
 *   to the device's browser storage could get around it — use Supabase for real security.
 * - Supabase mode: the one account has a real email address (Supabase requires a deliverable
 *   address); the username is stored in its metadata and looked up with `resolveLoginEmail`.
 *   Supabase checks the password.
 */

export const USERNAME_RULE = /^[a-z0-9][a-z0-9._-]{2,31}$/;
export const MIN_PASSWORD = 8;

export function normalizeUsername(u: string) {
  return u.trim().toLowerCase();
}

/** Returns an error message, or undefined when valid. */
export function validateUsername(u: string) {
  const n = normalizeUsername(u);
  if (!n) return "Enter a username.";
  if (!USERNAME_RULE.test(n)) return "Use 3–32 letters, numbers, dots, dashes or underscores.";
}

export function validatePassword(p: string) {
  if (p.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
}

export function validateEmail(e: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())) return "Enter a valid email address you can receive mail at.";
}

/**
 * Finds the account email for what was typed in the "Username" box.
 * An email typed directly is used as-is. Returns null for an unknown username.
 */
export async function resolveLoginEmail(db: SupabaseClient, input: string): Promise<string | null> {
  const v = input.trim();
  if (v.includes("@")) return v.toLowerCase();
  const { data, error } = await db.rpc("login_email", { p_username: normalizeUsername(v) });
  if (error) throw new Error(`Couldn’t check the username (${error.message}). Has the database setup been run?`);
  return (data as string | null) ?? null;
}

// ---------------------------------------------------------------- offline store

const ACCOUNT_KEY = "twky.auth.account.v1";
const SESSION_KEY = "twky.auth.session.v1";
const ITERATIONS = 210_000;

interface StoredAccount {
  username: string;
  salt: string;
  hash: string;
  iterations: number;
}

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return toB64(bits);
}

function readAccount(): StoredAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as StoredAccount) : null;
  } catch {
    return null;
  }
}

async function writeAccount(username: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const account: StoredAccount = {
    username: normalizeUsername(username),
    salt: toB64(salt),
    hash: await derive(password, salt, ITERATIONS),
    iterations: ITERATIONS,
  };
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  return account;
}

async function checkPassword(account: StoredAccount, password: string) {
  return (await derive(password, fromB64(account.salt), account.iterations)) === account.hash;
}

export const localCredentials = {
  hasAccount: () => readAccount() !== null,
  /** Username of the signed-in session, if any. */
  currentSession(): string | null {
    const acc = readAccount();
    const s = localStorage.getItem(SESSION_KEY);
    return acc && s === acc.username ? acc.username : null;
  },
  async create(username: string, password: string) {
    if (readAccount()) throw new Error("A login already exists.");
    const acc = await writeAccount(username, password);
    localStorage.setItem(SESSION_KEY, acc.username);
    return acc.username;
  },
  async signIn(username: string, password: string) {
    const acc = readAccount();
    if (!acc || acc.username !== normalizeUsername(username) || !(await checkPassword(acc, password))) {
      throw new Error("Incorrect username or password.");
    }
    localStorage.setItem(SESSION_KEY, acc.username);
    return acc.username;
  },
  signOut() {
    localStorage.removeItem(SESSION_KEY);
  },
  async change(currentPassword: string, username: string, newPassword?: string) {
    const acc = readAccount();
    if (!acc || !(await checkPassword(acc, currentPassword))) throw new Error("Current password is incorrect.");
    const next = await writeAccount(username, newPassword || currentPassword);
    localStorage.setItem(SESSION_KEY, next.username);
    return next.username;
  },
};
