"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Login gagal.");
        return;
      }
      window.location.href = json.redirect || "/workspace/chat";
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded border border-border bg-surface p-6 space-y-5">
        <div className="space-y-1 border-b border-border pb-3">
          <p className="text-xs font-mono uppercase tracking-wider text-primary">Showcaller</p>
          <h1 className="text-xl font-bold">Masuk ke Workspace</h1>
          <p className="text-xs text-muted-foreground">
            Atau langsung pakai Mode Demo Interaktif tanpa akun untuk menguji alur lengkap.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded border border-border-strong bg-input px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded border border-border-strong bg-input px-3 py-2 text-sm"
            />
          </div>
          {error && (
            <div className="rounded border border-destructive/40 bg-destructive/10 p-2.5 text-destructive">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            {busy ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
          <Link href="/daftar" className="text-primary underline font-medium">
            Buat Workspace Baru
          </Link>
          <Link href="/workspace/chat" className="text-muted-foreground underline">
            Kembali ke Mode Demo
          </Link>
        </div>
      </div>
    </div>
  );
}
