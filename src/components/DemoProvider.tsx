"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { DemoPersonaKey, MemberRole, WorkspaceSnapshot } from "@/lib/types";

interface DemoContextValue {
  persona: DemoPersonaKey;
  isAuthenticated: boolean;
  actorName: string;
  actorRoles: MemberRole[];
  snapshot: WorkspaceSnapshot | null;
  loading: boolean;
  setPersona: (next: DemoPersonaKey) => void;
  setSnapshot: (next: WorkspaceSnapshot) => void;
  refreshState: (targetPersona?: DemoPersonaKey | null) => Promise<void>;
  resetDemo: () => Promise<void>;
  logout: () => Promise<void>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [persona, setPersonaState] = useState<DemoPersonaKey>("MARKETER");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [actorName, setActorName] = useState("Nadia (Marketer)");
  const [actorRoles, setActorRoles] = useState<MemberRole[]>(["MARKETER"]);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshState = useCallback(async (targetPersona?: DemoPersonaKey | null) => {
    setLoading(true);
    try {
      const query = targetPersona ? `?role=${targetPersona}` : "";
      const res = await fetch(`/api/demo/state${query}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setPersonaState(json.persona);
      setIsAuthenticated(Boolean(json.isAuthenticated));
      setActorName(json.actorName);
      setActorRoles(json.actorRoles);
      setSnapshot(json.snapshot);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshState(null);
  }, [refreshState]);

  const setPersona = useCallback(
    (next: DemoPersonaKey) => {
      setPersonaState(next);
      void refreshState(next);
    },
    [refreshState]
  );

  const resetDemo = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/demo/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", role: persona }),
      });
      if (!res.ok) return;
      const json = await res.json();
      setActorName(json.actorName);
      setActorRoles(json.actorRoles);
      setSnapshot(json.snapshot);
    } finally {
      setLoading(false);
    }
  }, [persona]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }, []);

  return (
    <DemoContext.Provider
      value={{
        persona,
        isAuthenticated,
        actorName,
        actorRoles,
        snapshot,
        loading,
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
