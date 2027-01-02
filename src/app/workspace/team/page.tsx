"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import {
  formatRoleBadge,
  getRoleCapabilities,
  toUiRoleKey,
  uiRoleKeyToMemberRoles,
  type UiRoleKey,
} from "@/lib/security/role-ui";

const ROLE_DESCRIPTIONS: { role: UiRoleKey; label: string; summary: string }[] = [
  {
    role: "ADMIN",
    label: "Owner / Admin",
    summary:
      "Akses penuh: kelola tim & undangan, profil brand, katalog/HPP, approve konten, publish ke platform, dan upload desain.",
  },
  {
    role: "MARKETER",
    label: "Marketer",
    summary:
      "Membuat campaign & brief AI, mengelola produk/kanal, serta memantau leads dan analytics tanpa hak approve/publish.",
  },
  {
    role: "DESIGNER",
    label: "Designer",
    summary:
      "Melihat design brief & storyboard serta mengunggah aset visual ke QC. HPP, margin, spend, dan kontak lead disembunyikan.",
  },
];

export default function TeamAccessPage() {
  const {
    mode,
    apiHeaders,
    persona,
    actorRoles,
    snapshot,
    loading,
    error,
    setSnapshot,
    setPersona,
    refreshState,
  } = useDemo();

  const caps = getRoleCapabilities(actorRoles);
  const roleValue = mode === "demo" ? persona : undefined;

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UiRoleKey>("MARKETER");
  const [inviteLink, setInviteLink] = useState<{
    url: string;
    name: string;
    email: string;
    hasPassword: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat pengelolaan tim dan akses"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-7 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        <div className="editorial-frame bg-surface h-64 animate-pulse" />
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div role="alert" className="editorial-frame bg-surface p-6 max-w-xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-base font-bold text-foreground">
                Data Tim Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data keanggotaan workspace belum tersedia saat ini."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshState(null)}
            className="neo-btn inline-flex min-h-[44px] items-center gap-2 bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  if (!caps.canManageWorkspace) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="editorial-frame bg-surface p-6 max-w-xl space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-base font-bold text-foreground">
                Akses Terbatas Khusus Admin
              </h1>
              <p className="text-sm text-muted-foreground">
                Pengelolaan undangan anggota, perubahan peran, dan pencabutan akses hanya tersedia untuk peran Admin.
              </p>
            </div>
          </div>
          {mode === "demo" && (
            <button
              type="button"
              onClick={() => setPersona("OWNER")}
              className="neo-btn inline-flex min-h-[44px] items-center bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Switch ke Owner / Admin
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("invite");
    setFeedback(null);
    setCopied(false);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: roleValue,
          email: inviteEmail,
          fullName: inviteName,
          assignedRoles: uiRoleKeyToMemberRoles(inviteRole),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal membuat undangan anggota." });
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
      setInviteLink({
        url: json.inviteUrl,
        name: inviteName.trim(),
        email: inviteEmail.trim().toLowerCase(),
        hasPassword: Boolean(json.hasPassword),
      });
      setInviteName("");
      setInviteEmail("");
      setFeedback({
        ok: true,
        text: "Anggota ditambahkan dan link undangan siap dikirim.",
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi endpoint undangan anggota." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRegenerateInvite = async (membershipId: string, name: string, email: string) => {
    setBusyKey(`link-${membershipId}`);
    setFeedback(null);
    setCopied(false);
    try {
      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: roleValue,
          action: "regenerateInvite",
          membershipId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal membuat ulang link undangan." });
        return;
      }
      setInviteLink({
        url: json.inviteUrl,
        name,
        email,
        hasPassword: false,
      });
      setFeedback({ ok: true, text: `Link undangan terbaru untuk ${name} siap disalin.` });
    } catch {
      setFeedback({ ok: false, text: "Gagal membuat ulang link undangan." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRoleChange = async (membershipId: string, nextRole: UiRoleKey) => {
    setBusyKey(`role-${membershipId}`);
    setFeedback(null);
    const nextRoles = uiRoleKeyToMemberRoles(nextRole);
    try {
      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: roleValue,
          action: "updateRoles",
          membershipId,
          assignedRoles: nextRoles,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mengubah peran anggota." });
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
      setFeedback({
        ok: true,
        text: `Peran anggota diperbarui ke ${formatRoleBadge(nextRoles)}.`,
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server saat mengubah peran." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevoke = async (membershipId: string) => {
    setBusyKey(`revoke-${membershipId}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: roleValue,
          action: "revoke",
          membershipId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mencabut akses anggota." });
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
      setFeedback({ ok: true, text: "Akses anggota berhasil dicabut." });
    } catch {
      setFeedback({ ok: false, text: "Gagal mencabut akses anggota." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink.url);
      setCopied(true);
    } catch {
      setFeedback({
        ok: false,
        text: "Clipboard diblokir browser. Salin link undangan secara manual dari kolom di bawah.",
      });
    }
  };

  const activeCount = snapshot.memberships.filter((m) => m.status === "ACTIVE").length;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Administrasi Workspace · RBAC
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Tim, Undangan &amp; Hak Akses
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            Undang anggota baru lewat link undangan terenkripsi (berlaku 7 hari), atur peran per anggota, atau cabut akses kapan saja.
          </p>
        </div>

        <span className="font-mono text-xs px-2.5 py-1 rounded-[2px] border border-border-strong bg-surface text-foreground tabular-nums">
          {activeCount} anggota aktif
        </span>
      </header>

      {feedback && (
        <div
          role="status"
          className={`rounded-[2px] border px-4 py-3 text-xs font-medium ${
            feedback.ok
              ? "border-success/40 bg-success/10 text-foreground"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Invite Form */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Undang Anggota Baru
          </h2>
        </div>

        <div className="p-5 space-y-4">
          <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
            <div className="sm:col-span-3 space-y-1">
              <label htmlFor="team-invite-name" className="block font-medium text-foreground">
                Nama Lengkap
              </label>
              <input
                id="team-invite-name"
                type="text"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Nama anggota"
                className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label htmlFor="team-invite-email" className="block font-medium text-foreground">
                Email
              </label>
              <input
                id="team-invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="anggota@brand.id"
                className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="team-invite-role" className="block font-medium text-foreground">
                Peran
              </label>
              <select
                id="team-invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as UiRoleKey)}
                className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
              >
                <option value="MARKETER">Marketer</option>
                <option value="DESIGNER">Designer</option>
                <option value="ADMIN">Owner / Admin</option>
              </select>
            </div>

            <div className="sm:col-span-3 flex items-end">
              <button
                type="submit"
                disabled={busyKey === "invite"}
                className="neo-btn w-full min-h-[40px] bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {busyKey === "invite" ? "Membuat Link..." : "Buat Link Undangan"}
              </button>
            </div>
          </form>

          {inviteLink && (
            <div className="rounded-[2px] border border-ink bg-surface-subtle p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  Link Undangan Siap Kirim untuk {inviteLink.name} ({inviteLink.email})
                </p>
                <span className="font-mono text-[11px] text-muted-foreground">
                  Berlaku 7 hari ·{" "}
                  {inviteLink.hasPassword
                    ? "Akun sudah punya password (verifikasi saat masuk)"
                    : "Anggota akan buat password sendiri"}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="URL link undangan"
                  value={inviteLink.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-mono text-xs text-foreground"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-ink bg-signal px-3.5 py-1.5 font-semibold text-signal-foreground hover:opacity-95 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? "Tersalin!" : "Salin Link"}</span>
                  </button>
                  <Link
                    href={inviteLink.url}
                    target="_blank"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span>Buka Link</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Member List */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Daftar Anggota Workspace
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {snapshot.workspace.name}
          </span>
        </div>

        <div className="divide-y divide-border text-xs">
          {snapshot.memberships.map((m) => {
            const primaryRole = toUiRoleKey(m.roles);
            const isLockedOwner = m.id === "mem-owner";
            return (
              <div
                key={m.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-sm text-foreground">{m.userName}</p>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-[2px] border font-semibold ${
                        m.status === "ACTIVE"
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-destructive/40 bg-destructive/10 text-destructive"
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="text-muted-foreground font-mono">
                    {m.userEmail} · PERAN {formatRoleBadge(m.roles)}
                  </p>
                </div>

                {m.status === "ACTIVE" && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <label className="sr-only" htmlFor={`role-select-${m.id}`}>
                      Ubah peran {m.userName}
                    </label>
                    <select
                      id={`role-select-${m.id}`}
                      value={primaryRole}
                      disabled={busyKey === `role-${m.id}` || isLockedOwner}
                      onChange={(e) => void handleRoleChange(m.id, e.target.value as UiRoleKey)}
                      className="min-h-[38px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1 font-mono text-foreground disabled:opacity-50 focus:outline-none focus:border-primary"
                    >
                      <option value="MARKETER">Marketer</option>
                      <option value="DESIGNER">Designer</option>
                      <option value="ADMIN">Owner / Admin</option>
                    </select>

                    <button
                      type="button"
                      disabled={busyKey === `link-${m.id}`}
                      onClick={() => void handleRegenerateInvite(m.id, m.userName, m.userEmail)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 py-1 font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Link Undangan</span>
                    </button>

                    {!isLockedOwner && (
                      <button
                        type="button"
                        disabled={busyKey === `revoke-${m.id}`}
                        onClick={() => void handleRevoke(m.id)}
                        className="min-h-[38px] rounded-[2px] border border-destructive/40 bg-destructive/10 px-3 py-1 text-destructive font-medium hover:bg-destructive/15 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Cabut Akses
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Role Matrix Reference */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5">
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Matriks Hak Akses 3 Peran
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-border text-xs">
          {ROLE_DESCRIPTIONS.map((item) => (
            <div key={item.role} className="bg-surface p-4 space-y-1">
              <p className="font-mono font-bold text-foreground uppercase">{item.label}</p>
              <p className="text-muted-foreground leading-relaxed">{item.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
