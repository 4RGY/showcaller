"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DemoPersonaKey, MemberRole, WorkspaceSnapshot } from "@/lib/types";

export type AppMode = "live" | "demo";

interface DemoContextValue {
  mode: AppMode;
  basePath: "/workspace" | "/demo";
  apiHeaders: Record<string, string>;
  persona: DemoPersonaKey;
  isAuthenticated: boolean;
  actorName: string;
  actorRoles: MemberRole[];
  snapshot: WorkspaceSnapshot | null;
  loading: boolean;
  error: string | null;
  setPersona: (next: DemoPersonaKey) => void;
  setSnapshot: (next: WorkspaceSnapshot) => void;
  refreshState: (targetPersona?: DemoPersonaKey | null) => Promise<void>;
  resetDemo: () => Promise<void>;
  logout: () => Promise<void>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({
  mode = "live",
  children,
}: {
  mode?: AppMode;
  children: React.ReactNode;
}) {
  const [persona, setPersonaState] = useState<DemoPersonaKey>("MARKETER");
  const personaRef = useRef<DemoPersonaKey>("MARKETER");
  const abortRef = useRef<AbortController | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [actorName, setActorName] = useState("Nadia (Marketer)");
  const [actorRoles, setActorRoles] = useState<MemberRole[]>(["MARKETER"]);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const basePath = mode === "demo" ? "/demo" : "/workspace";
  const apiHeaders = useMemo<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    if (mode === "demo") {
      out["x-showcaller-mode"] = "demo";
    }
    return out;
  }, [mode]);

  const refreshState = useCallback(
    async (targetPersona?: DemoPersonaKey | null) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const activePersona = targetPersona ?? personaRef.current;
        const url =
          mode === "demo"
            ? `/api/demo/state?mode=demo&role=${activePersona}`
            : "/api/demo/state";
        const res = await fetch(url, {
          cache: "no-store",
          headers: mode === "demo" ? { "x-showcaller-mode": "demo" } : undefined,
          signal: controller.signal,
        });
        const json = await res.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!res.ok || !json?.snapshot) {
          setError(json?.error ?? "Gagal memuat data workspace dari server.");
          return;
        }
        personaRef.current = json.persona;
        setPersonaState(json.persona);
        setIsAuthenticated(Boolean(json.isAuthenticated));
        setActorName(json.actorName);
        setActorRoles(json.actorRoles);
        setSnapshot(json.snapshot);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
        setError("Tidak dapat terhubung ke server workspace. Periksa koneksi lalu coba lagi.");
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [mode]
  );

  useEffect(() => {
    void refreshState(null);
    return () => {
      abortRef.current?.abort();
    };
  }, [refreshState]);

  const setPersona = useCallback(
    (next: DemoPersonaKey) => {
      if (mode !== "demo") return;
      personaRef.current = next;
      setPersonaState(next);
      void refreshState(next);
    },
    [mode, refreshState]
  );

  const resetDemo = useCallback(async () => {
    if (mode !== "demo") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/demo/state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-showcaller-mode": "demo",
        },
        body: JSON.stringify({ action: "reset", role: personaRef.current }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.snapshot) {
        setError(json?.error ?? "Gagal mereset data demo sandbox.");
        return;
      }
      setActorName(json.actorName);
      setActorRoles(json.actorRoles);
      setSnapshot(json.snapshot);
    } catch {
      setError("Gagal mereset data demo karena koneksi terputus.");
    } finally {
      setLoading(false);
    }
  }, [mode]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }, []);

  const contextValue = useMemo<DemoContextValue>(
    () => ({
      mode,
      basePath,
      apiHeaders,
      persona,
      isAuthenticated,
      actorName,
      actorRoles,
      snapshot,
      loading,
      error,
      setPersona,
      setSnapshot,
      refreshState,
      resetDemo,
      logout,
    }),
    [
      mode,
      basePath,
      apiHeaders,
      persona,
      isAuthenticated,
      actorName,
      actorRoles,
      snapshot,
      loading,
      error,
      setPersona,
      refreshState,
      resetDemo,
      logout,
    ]
  );

  return <DemoContext.Provider value={contextValue}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error("useDemo harus digunakan di dalam DemoProvider.");
  }
  return ctx;
}
