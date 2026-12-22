import {
  createClient,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import type { Config } from "./types";

// The only file that uses supabase-js: signing in, and keeping and renewing the session.

export interface Session {
  status: "loading" | "signed-in" | "signed-out";
  /** Signed out by something other than the person choosing to, such as a refused token */
  hasEnded: boolean;
}

export type SignInResult = "signed-in" | "refused" | "unreachable";

let session: Session = { status: "loading", hasEnded: false };
let connection: Promise<SupabaseClient> | null = null;
let isLeaving = false;
const listeners = new Set<() => void>();

function setSignedIn(isSignedIn: boolean) {
  const wasSignedIn = session.status === "signed-in";
  if (isSignedIn) session = { status: "signed-in", hasEnded: false };
  else if (wasSignedIn) session = { status: "signed-out", hasEnded: !isLeaving };
  else session = { ...session, status: "signed-out" };
  listeners.forEach((listener) => listener());
}

async function open(): Promise<SupabaseClient> {
  const res = await fetch("/api/config");
  if (!res.ok) throw new Error("The sign-in settings did not load");
  const config = (await res.json()) as Config;
  const client = createClient(config.supabase_url, config.supabase_publishable_key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  client.auth.onAuthStateChange((_event, found) => setSignedIn(found !== null));
  return client;
}

/** Opened once. A failure is forgotten, so the next sign-in tries again. */
function connect(): Promise<SupabaseClient> {
  connection ??= open().catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

const RETRY_AFTER_MS = [500, 1500];

/**
 * Looks for a session kept from an earlier visit. One dropped request shouldn't show the sign-in
 * screen to someone who is signed in, so it tries again before giving up.
 */
export async function startSession(): Promise<void> {
  for (const pause of RETRY_AFTER_MS) {
    try {
      await connect();
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
  await connect().catch(() => setSignedIn(false));
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  try {
    const { auth } = await connect();
    const { error } = await auth.signInWithPassword({ email, password });
    if (!error) return "signed-in";
    return error.status === 400 ? "refused" : "unreachable";
  } catch {
    return "unreachable";
  }
}

/** Ends the session in this browser only. */
export async function signOut(): Promise<void> {
  if (!connection) return;
  isLeaving = true;
  try {
    await (await connection).auth.signOut({ scope: "local" });
  } finally {
    isLeaving = false;
  }
}

/** The token to send with a request, renewed first if it has run out. Null when signed out. */
export async function currentToken(): Promise<string | null> {
  if (!connection) return null;
  const { data, error } = await (await connection).auth.getSession();
  // Offline for a moment: the session is still good, so this must not look like being signed out
  if (error && isAuthRetryableFetchError(error)) throw error;
  return data.session?.access_token ?? null;
}

/** The API refused this token. Ignored if a newer one has replaced it since. */
export async function endSession(refused: string | null): Promise<void> {
  if (!connection || (await currentToken()) !== refused) return;
  await (await connection).auth.signOut({ scope: "local" });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSession = (): Session => useSyncExternalStore(subscribe, () => session);
