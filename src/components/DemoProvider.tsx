"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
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
      setLoading(true);
      setError(null);
      try {
        const url =
          mode === "demo"
            ? `/api/demo/state?mode=demo&role=${targetPersona ?? persona}`
            : "/api/demo/state";
        const res = await fetch(url, {
          cache: "no-store",
          headers: mode === "demo" ? { "x-showcaller-mode": "demo" } : undefined,
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.snapshot) {
          setError(json?.error ?? "Gagal memuat data workspace dari server.");
          return;
        }
        setPersonaState(json.persona);
        setIsAuthenticated(Boolean(json.isAuthenticated));
        setActorName(json.actorName);
        setActorRoles(json.actorRoles);
        setSnapshot(json.snapshot);
      } catch {
        setError("Tidak dapat terhubung ke server workspace. Periksa koneksi lalu coba lagi.");
      } finally {
        setLoading(false);
      }
    },
    [mode, persona]
  );

  useEffect(() => {
    void refreshState(null);
  }, [refreshState]);

  const setPersona = useCallback(
    (next: DemoPersonaKey) => {
      if (mode !== "demo") return;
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
        body: JSON.stringify({ action: "reset", role: persona }),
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
  }, [mode, persona]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }, []);

  return (
    <DemoContext.Provider
      value={{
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
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error("useDemo harus digunakan di dalam DemoProvider.");
  }
  return ctx;
}
