"use client";

import type { SseSessionInfo, SseUser } from "@/lib/auth-types";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  type ReactNode,
  useRef,
  useState,
  useEffect,
} from "react";

interface ISessionContext {
  session: SseSessionInfo | null;
  user: SseUser | null;
  socketToken: string | null;
  isLoading: boolean;
  signIn: (returnTo?: string) => void;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<ISessionContext | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<SseUser | null>(null);
  const [session, setSession] = useState<SseSessionInfo | null>(null);
  const [socketToken, setSocketToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const inflightRef = useRef<Promise<void> | null>(null);

  const refreshSession = useCallback(async () => {
    if (inflightRef.current) {
      return inflightRef.current;
    }

    const promise = (async () => {
      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "include",
        });
        if (!res.ok) {
          setUser(null);
          setSession(null);
          setSocketToken(null);
          return;
        }
        const data = (await res.json()) as {
          user?: SseUser | null;
          session?: SseSessionInfo | null;
          socketToken?: string | null;
        };
        setUser(data.user ?? null);
        setSession(data.session ?? null);
        setSocketToken(data.socketToken ?? null);
      } catch {
        setUser(null);
        setSession(null);
        setSocketToken(null);
      } finally {
        setIsLoading(false);
        inflightRef.current = null;
      }
    })();

    inflightRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const signIn = useCallback(
    (returnTo?: string) => {
      const target = returnTo || pathname || "/";
      window.location.href = `/api/auth/login?returnTo=${encodeURIComponent(
        target
      )}`;
    },
    [pathname]
  );

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUser(null);
      setSession(null);
      setSocketToken(null);
      window.location.href = "/";
    }
  }, []);

  return (
    <SessionContext.Provider
      value={{
        session,
        user,
        socketToken,
        isLoading,
        signIn,
        signOut,
        refreshSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function getUserSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("getUserSession must be used within a SessionProvider");
  }
  return ctx;
}
