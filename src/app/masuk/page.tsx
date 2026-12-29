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
      window.location.href = json.redirect || "/workspace/dashboard";
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen swiss-grid-bg text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md neo-card bg-surface p-6 space-y-5">
        <div className="space-y-1 border-b-2 border-ink pb-3">
          <p className="text-xs font-mono uppercase tracking-wider text-primary font-bold">
            SHOWCALLER // AUTH
          </p>
          <h1 className="font-display text-2xl font-bold uppercase">Masuk ke Workspace</h1>
          <p className="text-xs text-muted-foreground">
            Atau langsung pakai Mode Demo Studio tanpa akun untuk menguji alur lengkap.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-ink bg-input px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-ink bg-input px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>
          {error && (
            <div className="border border-primary bg-primary/10 p-2.5 text-primary font-semibold">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="neo-btn w-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground"
          >
            {busy ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
          <Link href="/daftar" className="text-primary underline font-semibold">
            Buat Workspace Baru
          </Link>
          <Link href="/demo/dashboard" className="text-muted-foreground underline">
            Kembali ke Demo Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
