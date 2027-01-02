"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { ShowcallerMark } from "@/components/ShowcallerMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { mapGoogleOAuthErrorMessage } from "@/lib/security/google-oauth-errors";

interface AuthPortalProps {
  initialMode: "login" | "register";
  googleEnabled: boolean;
}

function GoogleMarkIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.11c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const GoogleAuthButton = React.memo(function GoogleAuthButton({
  from,
  enabled,
}: {
  from: "login" | "register";
  enabled: boolean;
}) {
  const label =
    from === "register" ? "Daftar dengan Google" : "Lanjutkan dengan Google";

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        <span>atau</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      {enabled ? (
        <a
          href={`/api/auth/google?from=${from}`}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-[2px] border border-ink bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface-subtle transition-colors"
        >
          <GoogleMarkIcon />
          <span>{label}</span>
        </a>
      ) : (
        <div className="space-y-1">
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex min-h-[42px] w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-[2px] border border-border-strong bg-surface-subtle px-4 py-2 text-sm font-semibold text-muted-foreground opacity-65"
          >
            <GoogleMarkIcon />
            <span>{label}</span>
          </button>
          <p className="text-[11px] font-mono text-muted-foreground">
            Atur GOOGLE_CLIENT_ID &amp; SECRET di .env untuk mengaktifkan.
          </p>
        </div>
      )}
    </div>
  );
});

const CONTROL_ROWS = [
  { label: "Guardrail", value: "Margin & Stok Aktif" },
  { label: "Approval", value: "SHA-256 Terikat Versi" },
  { label: "Isolasi", value: "Terpisah dari Demo" },
];

const AuthAside = React.memo(function AuthAside({
  mode,
  wipeKey,
}: {
  mode: "login" | "register";
  wipeKey: number;
}) {
  return (
    <aside className="lg:col-span-5 bg-surface-subtle border-b lg:border-b-0 lg:border-r border-ink px-6 sm:px-10 lg:px-11 py-5 lg:py-7 flex flex-col justify-between gap-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3.5 min-w-0">
          <ShowcallerMark variant="brand" size="lg" />
          <div className="min-w-0">
            <span className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground leading-none block">
              Showcaller
            </span>
            <span className="text-xs sm:text-[13px] text-muted-foreground mt-1 block">
              Your friendly social media buddy.
            </span>
          </div>
        </Link>

        <div className="lg:hidden">
          <ThemeToggle />
        </div>
      </div>

      <div className="hidden lg:flex flex-col gap-6 my-auto">
        {/* Static Headline with Block-Reveal Wipe Curtain */}
        <div className="relative overflow-hidden py-1 grid">
          <h2
            aria-hidden={mode !== "login"}
            className={`col-start-1 row-start-1 font-display text-3xl xl:text-4xl font-bold tracking-tight text-foreground leading-[1.1] transition-opacity duration-75 delay-[175ms] motion-reduce:transition-none motion-reduce:delay-0 ${
              mode === "login" ? "opacity-100" : "opacity-0 pointer-events-none select-none"
            }`}
          >
            Kembali ke ruang kendali{" "}
            <span className="text-primary">tim kamu.</span>
          </h2>
          <h2
            aria-hidden={mode !== "register"}
            className={`col-start-1 row-start-1 font-display text-3xl xl:text-4xl font-bold tracking-tight text-foreground leading-[1.1] transition-opacity duration-75 delay-[175ms] motion-reduce:transition-none motion-reduce:delay-0 ${
              mode === "register" ? "opacity-100" : "opacity-0 pointer-events-none select-none"
            }`}
          >
            Satu ruang kerja bersih{" "}
            <span className="text-primary">untuk brand kamu.</span>
          </h2>

          {wipeKey > 0 && (
            <span
              key={wipeKey}
              aria-hidden="true"
              className="block-reveal-bar pointer-events-none absolute inset-0 z-10 bg-primary"
            />
          )}
        </div>

        {/* Visual Status Anchor */}
        <div className="editorial-frame bg-surface overflow-hidden">
          <div className="border-b border-ink bg-surface-subtle px-4 py-2.5 flex items-center justify-between text-xs font-mono">
            <span className="text-muted-foreground uppercase tracking-wider">
              Live Control Room
            </span>
            <span className="inline-flex items-center gap-1.5 text-success font-semibold">
              <Lock className="h-3 w-3" />
              TERISOLASI
            </span>
          </div>
          <div className="divide-y divide-border">
            {CONTROL_ROWS.map((row) => (
              <div
                key={row.label}
                className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <span className="font-mono text-muted-foreground">{row.label}</span>
                <span className="font-medium text-foreground inline-flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="hidden lg:flex items-center justify-between gap-3 pt-4 border-t border-border text-xs sm:text-sm">
        <span className="text-muted-foreground">Mau coba tanpa akun?</span>
        <Link
          href="/demo/dashboard"
          className="font-mono font-semibold text-primary hover:underline shrink-0"
        >
          Buka Demo Sandbox
        </Link>
      </div>
    </aside>
  );
});

export function AuthPortal({ initialMode, googleEnabled }: AuthPortalProps) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [wipeKey, setWipeKey] = useState(0);
  const historyTimerRef = useRef<number | null>(null);
  const inertTimerRef = useRef<number | null>(null);
  const initialRenderRef = useRef(true);
  const loginSlideRef = useRef<HTMLDivElement | null>(null);
  const registerSlideRef = useRef<HTMLDivElement | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [brandName, setBrandName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const oauthError = params.get("oauth_error");
      const message = mapGoogleOAuthErrorMessage(oauthError);
      if (message) {
        setError(message);
        params.delete("oauth_error");
        const query = params.toString();
        const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
        window.history.replaceState(null, "", nextUrl);
      }
    }

    return () => {
      if (historyTimerRef.current !== null) {
        window.clearTimeout(historyTimerRef.current);
      }
      if (inertTimerRef.current !== null) {
        window.clearTimeout(inertTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (inertTimerRef.current !== null) {
      window.clearTimeout(inertTimerRef.current);
      inertTimerRef.current = null;
    }

    const applyInert = () => {
      if (loginSlideRef.current) loginSlideRef.current.inert = mode !== "login";
      if (registerSlideRef.current) registerSlideRef.current.inert = mode !== "register";
    };

    if (initialRenderRef.current) {
      initialRenderRef.current = false;
      applyInert();
      return;
    }

    inertTimerRef.current = window.setTimeout(() => {
      applyInert();
      inertTimerRef.current = null;
    }, 400);

    return () => {
      if (inertTimerRef.current !== null) {
        window.clearTimeout(inertTimerRef.current);
        inertTimerRef.current = null;
      }
    };
  }, [mode]);

  const switchMode = (next: "login" | "register") => {
    if (next === mode) return;
    setMode(next);
    setError(null);

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) {
      setWipeKey((k) => k + 1);
    }

    const nextPath = next === "login" ? "/masuk" : "/daftar";
    if (historyTimerRef.current !== null) {
      window.clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    }
    if (typeof window !== "undefined" && window.location.pathname !== nextPath) {
      historyTimerRef.current = window.setTimeout(() => {
        if (window.location.pathname !== nextPath) {
          window.history.replaceState(null, "", nextPath);
        }
        historyTimerRef.current = null;
      }, 500);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, workspaceName, brandName }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Pendaftaran gagal.");
        return;
      }
      window.location.href = json.redirect || "/workspace/dashboard";
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper-grain min-h-screen lg:h-dvh lg:overflow-hidden bg-background text-foreground grid grid-cols-1 lg:grid-cols-12">
      {/* Left Panel: Ringkas, Visual, Block-Reveal Headline */}
      <AuthAside mode={mode} wipeKey={wipeKey} />

      {/* Right Panel: Form Canvas with True 2-Slide Track */}
      <main className="lg:col-span-7 flex flex-col min-h-0 lg:h-dvh lg:overflow-hidden">
        <div className="px-6 sm:px-10 lg:px-11 py-3 flex items-center justify-between gap-3 border-b border-border lg:border-b-0 shrink-0">
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Beranda</span>
          </Link>
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 sm:px-10 py-3 lg:py-4">
          <div className="w-full max-w-[468px] space-y-3.5">
            {/* Synchronized Sliding Tab Switcher */}
            <div
              role="tablist"
              aria-label="Pilih mode autentikasi"
              className="relative grid grid-cols-2 rounded-[2px] border border-ink bg-surface-subtle p-1 text-sm"
            >
              <span
                aria-hidden="true"
                style={{
                  transform:
                    mode === "register" ? "translate3d(100%, 0, 0)" : "translate3d(0, 0, 0)",
                }}
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[2px] border border-border-strong bg-surface will-change-transform transition-[transform] duration-[380ms] ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none"
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => switchMode("login")}
                className={`relative z-10 flex min-h-[38px] items-center justify-center transition-colors duration-200 ${
                  mode === "login"
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground font-medium hover:text-foreground"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => switchMode("register")}
                className={`relative z-10 flex min-h-[38px] items-center justify-center transition-colors duration-200 ${
                  mode === "register"
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground font-medium hover:text-foreground"
                }`}
              >
                Buat Workspace
              </button>
            </div>

            {/* Locked-Height Horizontal Sliding Card (0px height jump) */}
            <div className="editorial-frame bg-surface overflow-hidden [contain:layout_paint]">
              <div
                style={{
                  transform:
                    mode === "register" ? "translate3d(-50%, 0, 0)" : "translate3d(0, 0, 0)",
                }}
                className="flex w-[200%] items-stretch will-change-transform transition-[transform] duration-[380ms] ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none"
              >
                {/* Slide 1: Login */}
                <div
                  aria-hidden={mode !== "login"}
                  ref={loginSlideRef}
                  className={`w-1/2 shrink-0 p-5 sm:px-6 sm:py-5 flex flex-col justify-between gap-3.5 will-change-[opacity] transition-opacity duration-[380ms] ease-[cubic-bezier(0.25,1,0.5,1)] [backface-visibility:hidden] ${
                    mode === "login" ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="space-y-1 border-b border-border pb-3">
                      <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
                        Masuk ke Workspace
                      </h1>
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        Gunakan email dan password akun tim kamu.
                      </p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="auth-login-email"
                          className="block text-[13px] font-medium text-foreground"
                        >
                          Email
                        </label>
                        <input
                          id="auth-login-email"
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="nama@brand.id"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="auth-login-password"
                          className="block text-[13px] font-medium text-foreground"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="auth-login-password"
                            type={showPassword ? "text" : "password"}
                            required
                            autoComplete="current-password"
                            placeholder="Masukkan password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input pl-3 pr-10 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                              showPassword ? "Sembunyikan password" : "Tampilkan password"
                            }
                            className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {error && mode === "login" && (
                        <div
                          role="alert"
                          className="rounded-[2px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs sm:text-sm text-destructive font-medium"
                        >
                          {error}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="neo-btn w-full min-h-[42px] bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                      >
                        {busy ? "Memproses..." : "Masuk ke Workspace"}
                      </button>

                      <GoogleAuthButton from="login" enabled={googleEnabled} />
                    </form>

                    {/* Compact Sandbox Access Block */}
                    <div className="rounded-[2px] border border-border bg-surface-subtle p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Demo Sandbox · Kopi Senja Bogor
                        </span>
                        <span className="rounded-[2px] border border-signal bg-signal/25 px-2 py-0.5 text-[10px] font-mono font-semibold text-foreground shrink-0">
                          FULL SANDBOX
                        </span>
                      </div>
                      <Link
                        href="/demo/dashboard"
                        className="inline-flex min-h-[38px] w-full items-center justify-center rounded-[2px] border border-ink bg-surface px-3 py-1.5 text-xs sm:text-sm font-semibold text-foreground hover:bg-background transition-colors"
                      >
                        Buka Demo Sandbox (1-Klik)
                      </Link>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="text-muted-foreground">Belum punya workspace?</span>
                    <button
                      type="button"
                      onClick={() => switchMode("register")}
                      className="font-semibold text-primary hover:underline"
                    >
                      Buat Workspace
                    </button>
                  </div>
                </div>

                {/* Slide 2: Register */}
                <div
                  aria-hidden={mode !== "register"}
                  ref={registerSlideRef}
                  className={`w-1/2 shrink-0 p-5 sm:px-6 sm:py-5 flex flex-col justify-between gap-3.5 will-change-[opacity] transition-opacity duration-[380ms] ease-[cubic-bezier(0.25,1,0.5,1)] [backface-visibility:hidden] ${
                    mode === "register" ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="space-y-1 border-b border-border pb-3">
                      <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
                        Buat Workspace &amp; Brand
                      </h1>
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        Akun pembuat otomatis mendapat peran Owner / Admin.
                      </p>
                    </div>

                    <form onSubmit={handleRegister} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="auth-reg-name"
                            className="block text-[13px] font-medium text-foreground"
                          >
                            Nama Lengkap
                          </label>
                          <input
                            id="auth-reg-name"
                            type="text"
                            required
                            autoComplete="name"
                            placeholder="Nama lengkap kamu"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="auth-reg-email"
                            className="block text-[13px] font-medium text-foreground"
                          >
                            Email
                          </label>
                          <input
                            id="auth-reg-email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="nama@brand.id"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="auth-reg-password"
                          className="block text-[13px] font-medium text-foreground"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="auth-reg-password"
                            type={showPassword ? "text" : "password"}
                            required
                            autoComplete="new-password"
                            placeholder="Minimal 8 karakter, huruf dan angka"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input pl-3 pr-10 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                              showPassword ? "Sembunyikan password" : "Tampilkan password"
                            }
                            className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="auth-reg-workspace"
                            className="block text-[13px] font-medium text-foreground"
                          >
                            Nama Workspace
                          </label>
                          <input
                            id="auth-reg-workspace"
                            type="text"
                            required
                            placeholder="Studio Kopi Kita"
                            value={workspaceName}
                            onChange={(e) => setWorkspaceName(e.target.value)}
                            className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="auth-reg-brand"
                            className="block text-[13px] font-medium text-foreground"
                          >
                            Nama Brand Pertama
                          </label>
                          <input
                            id="auth-reg-brand"
                            type="text"
                            required
                            placeholder="Kopi Kita Depok"
                            value={brandName}
                            onChange={(e) => setBrandName(e.target.value)}
                            className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-ink transition-colors"
                          />
                        </div>
                      </div>

                      {error && mode === "register" && (
                        <div
                          role="alert"
                          className="rounded-[2px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs sm:text-sm text-destructive font-medium"
                        >
                          {error}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="neo-btn w-full min-h-[42px] bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                      >
                        {busy ? "Membuat Workspace..." : "Buat Workspace & Masuk"}
                      </button>

                      <GoogleAuthButton from="register" enabled={googleEnabled} />
                    </form>
                  </div>

                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="text-muted-foreground">Sudah punya akun?</span>
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="font-semibold text-primary hover:underline"
                    >
                      Masuk sekarang
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:hidden flex items-center justify-between gap-3 text-xs sm:text-sm pt-1">
              <span className="text-muted-foreground">Mau coba tanpa akun?</span>
              <Link
                href="/demo/dashboard"
                className="font-mono font-semibold text-primary underline"
              >
                Buka Demo Sandbox
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
