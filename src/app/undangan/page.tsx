"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, MailCheck } from "lucide-react";
import { ShowcallerMark } from "@/components/ShowcallerMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { formatRoleBadge } from "@/lib/security/role-ui";
import type { MemberRole } from "@/lib/types";

interface InviteDetails {
  membershipId: string;
  workspaceId: string;
  workspaceName: string;
  brandId: string;
  brandName: string;
  email: string;
  fullName: string;
  roles: MemberRole[];
  hasPassword: boolean;
  expiresAt: string;
}

export default function AcceptInvitePage() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token") ?? "";
    setToken(t);

    if (!t) {
      setLoadError("Token undangan tidak ditemukan di URL.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    fetch(`/api/auth/invite?token=${encodeURIComponent(t)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !json?.invite) {
          setLoadError(json?.error ?? "Link undangan tidak valid atau sudah kedaluwarsa.");
          return;
        }
        setInvite(json.invite);
        setFullName(json.invite.fullName ?? "");
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Tidak dapat menghubungi server undangan. Coba beberapa saat lagi.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invite) return;
    setSubmitError(null);

    if (!invite.hasPassword && password !== confirmPassword) {
      setSubmitError("Konfirmasi password tidak sama.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password,
          fullName: invite.hasPassword ? undefined : fullName,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(json?.error ?? "Gagal mengaktifkan akun undangan.");
        return;
      }
      window.location.href = json?.redirect || "/workspace/dashboard";
    } catch {
      setSubmitError("Gagal terhubung ke server saat mengaktifkan akun.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper-grain min-h-screen bg-background text-foreground flex flex-col">
      <header className="px-6 sm:px-10 py-4 border-b border-border bg-surface flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <ShowcallerMark variant="brand" size="md" />
          <div className="min-w-0">
            <span className="font-display text-base sm:text-lg font-bold uppercase tracking-tight text-foreground leading-none block">
              Showcaller
            </span>
            <span className="text-xs text-muted-foreground block mt-0.5">
              Aktivasi Undangan Workspace
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/masuk"
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Halaman Masuk</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-[480px] editorial-frame bg-surface overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-4" aria-busy="true" aria-label="Memeriksa link undangan">
              <div className="h-5 w-48 rounded-[2px] bg-surface-subtle animate-pulse" />
              <div className="h-24 w-full rounded-[2px] bg-surface-subtle animate-pulse" />
              <div className="h-10 w-full rounded-[2px] bg-surface-subtle animate-pulse" />
            </div>
          ) : loadError || !invite ? (
            <div className="p-6 space-y-4">
              <div className="space-y-1 border-b border-border pb-3">
                <p className="font-mono text-xs uppercase text-destructive font-semibold">
                  Undangan Tidak Berlaku
                </p>
                <h1 className="font-display text-xl font-bold text-foreground">
                  Link Undangan Bermasalah
                </h1>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {loadError ?? "Link undangan tidak ditemukan."}
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/masuk"
                  className="neo-btn inline-flex min-h-[42px] items-center justify-center bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
                >
                  Ke Halaman Masuk
                </Link>
                <Link
                  href="/"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-[2px] border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-foreground hover:border-ink"
                >
                  Beranda
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-5">
              <div className="space-y-1 border-b border-border pb-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-success font-semibold">
                  <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undangan Terverifikasi</span>
                </div>
                <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
                  Gabung ke {invite.workspaceName}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {invite.hasPassword
                    ? "Masukkan password akun Showcaller Anda untuk masuk ke workspace ini."
                    : "Atur password akun Anda untuk mengaktifkan akses ke workspace ini."}
                </p>
              </div>

              <div className="rounded-[2px] border border-border bg-surface-subtle p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-muted-foreground">Brand</span>
                  <span className="font-semibold text-foreground">{invite.brandName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-muted-foreground">Email</span>
                  <span className="font-mono text-foreground">{invite.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-muted-foreground">Peran</span>
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-primary">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatRoleBadge(invite.roles)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {!invite.hasPassword && (
                  <div className="space-y-1">
                    <label
                      htmlFor="invite-fullname"
                      className="block text-[13px] font-medium text-foreground"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="invite-fullname"
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground focus:outline-none focus:border-ink"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="invite-password"
                    className="block text-[13px] font-medium text-foreground"
                  >
                    {invite.hasPassword ? "Password Akun Showcaller" : "Buat Password Baru"}
                  </label>
                  <div className="relative">
                    <input
                      id="invite-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete={invite.hasPassword ? "current-password" : "new-password"}
                      placeholder={
                        invite.hasPassword
                          ? "Masukkan password akun Anda"
                          : "Minimal 8 karakter, huruf dan angka"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input pl-3 pr-10 py-1.5 text-sm text-foreground focus:outline-none focus:border-ink"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                      className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {!invite.hasPassword && (
                  <div className="space-y-1">
                    <label
                      htmlFor="invite-confirm-password"
                      className="block text-[13px] font-medium text-foreground"
                    >
                      Konfirmasi Password
                    </label>
                    <input
                      id="invite-confirm-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      placeholder="Ulangi password baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground focus:outline-none focus:border-ink"
                    />
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-[2px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs sm:text-sm text-destructive font-medium"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="neo-btn w-full min-h-[42px] bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busy
                      ? "Memproses..."
                      : invite.hasPassword
                        ? "Verifikasi & Masuk Workspace"
                        : "Aktifkan Akun & Masuk Workspace"}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
