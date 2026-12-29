import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { mockRequest } from "@/lib/mockApi";

/*
  Who's signed in and which workspace they're in. Mock only: everything is saved in localStorage and every call waits
  on mockRequest (set sessionStorage "anx-fail-next" = "1" to see an error state). One workspace per sign-up.

  The prototype opens signed in as the demo user, so the app works straight away; signing out (profile menu) or
  "Restart onboarding" (Preferences › Developer) shows the real start of the journey.
*/

export interface SessionUser {
  firstName: string;
  lastName: string;
  email: string;
}

export interface Workspace {
  name: string;
  timezone: string;
  currency: string;
}

/** The mock verification code, shown in a dev hint on the verify screen. */
export const MOCK_CODE = "246810";

interface Session {
  user: SessionUser | null;
  /** Signed up but the email isn't verified yet. */
  pending: SessionUser | null;
  workspace: Workspace | null;
}

interface SessionContextType extends Session {
  signedIn: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  /** Prototype shortcut (the login screen's "Skip onboarding"): signs in as the demo user with the demo workspace. */
  signInDemo: () => void;
  signUp: (user: SessionUser, password: string) => Promise<void>;
  verify: (code: string) => Promise<void>;
  resend: () => Promise<void>;
  requestReset: (email: string) => Promise<void>;
  resetPassword: (password: string) => Promise<void>;
  signOut: () => void;
  setWorkspace: (w: Workspace) => void;
}

const KEY = "anarix_session";
const DEMO: Session = {
  user: { firstName: "John", lastName: "Doe", email: "john@demobrand.com" },
  pending: null,
  workspace: { name: "Demo Brand", timezone: "America/New_York", currency: "USD" },
};

function read(): Session {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : DEMO;
  } catch {
    return DEMO;
  }
}

export const SessionContext = createContext<SessionContextType | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}

/** First name from an email ("maya.patel@brand.com" → "Maya"), for signing in without a stored profile. */
function nameFrom(email: string) {
  const w = email.split("@")[0].split(/[._-]/)[0] || "there";
  return w.charAt(0).toUpperCase() + w.slice(1);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(read);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(session));
  }, [session]);

  const signIn = useCallback(async (email: string, password: string) => {
    await mockRequest(undefined, 900);
    if (password.length < 6) throw new Error("That email and password don't match. Try again or reset your password.");
    setSession((s) => ({
      ...s,
      pending: null,
      user: s.user && s.user.email === email ? s.user : { firstName: nameFrom(email), lastName: "", email },
    }));
  }, []);

  const signUp = useCallback(async (user: SessionUser) => {
    await mockRequest(undefined, 900);
    setSession({ user: null, pending: user, workspace: null });
  }, []);

  const verify = useCallback(async (code: string) => {
    await mockRequest(undefined, 700);
    if (code !== MOCK_CODE) throw new Error("That code doesn't match. Check the latest email, or send a new code.");
    setSession((s) => ({ ...s, user: s.pending, pending: null }));
  }, []);

  const resend = useCallback(async () => {
    await mockRequest(undefined, 600);
  }, []);

  const requestReset = useCallback(async () => {
    await mockRequest(undefined, 800);
  }, []);

  const resetPassword = useCallback(async () => {
    await mockRequest(undefined, 800);
  }, []);

  const signInDemo = useCallback(() => setSession((s) => ({ ...DEMO, workspace: s.workspace ?? DEMO.workspace })), []);
  const signOut = useCallback(() => setSession((s) => ({ ...s, user: null, pending: null })), []);
  const setWorkspace = useCallback((workspace: Workspace) => setSession((s) => ({ ...s, workspace })), []);

  return (
    <SessionContext.Provider
      value={{ ...session, signedIn: !!session.user, signIn, signInDemo, signUp, verify, resend, requestReset, resetPassword, signOut, setWorkspace }}
    >
      {children}
    </SessionContext.Provider>
  );
}

/** Wipes the session back to "never signed up" (Preferences › Developer › Restart onboarding). */
export function resetSessionStorage() {
  localStorage.setItem(KEY, JSON.stringify({ user: null, pending: null, workspace: null } satisfies Session));
}
