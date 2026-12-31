"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtPercent } from "@/lib/format";
import type { MemberRole } from "@/lib/types";

export default function BrandCatalogPage() {
  const {
    mode,
    apiHeaders,
    persona,
    snapshot,
    loading,
    error,
    setSnapshot,
    refreshState,
  } = useDemo();

  const [editingBrand, setEditingBrand] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [brandRegion, setBrandRegion] = useState("");
  const [brandAudience, setBrandAudience] = useState("");
  const [minMarginPct, setMinMarginPct] = useState("30");
  const [forbiddenInput, setForbiddenInput] = useState("");

  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("22000");
  const [prodHpp, setProdHpp] = useState("10000");
  const [prodStock, setProdStock] = useState("50");
  const [prodCap, setProdCap] = useState("25");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("MARKETER");
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (snapshot?.brand) {
      setBrandName(snapshot.brand.name);
      setBrandRegion(snapshot.brand.region);
      setBrandAudience(snapshot.brand.audience);
      setMinMarginPct(String(snapshot.brand.minMarginPct));
      setForbiddenInput(snapshot.brand.forbiddenClaims.join(", "));
    }
  }, [snapshot?.brand]);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat profil brand dan katalog"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-7 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        <div className="editorial-frame bg-surface h-44 animate-pulse" />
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
                Brand &amp; Katalog Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data profil brand belum tersedia saat ini."}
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

  const roleValue = mode === "demo" ? persona : undefined;

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("brand");
    setFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          action: "updateBrand",
          role: roleValue,
          name: brandName,
          region: brandRegion,
          audience: brandAudience,
          minMarginPct: Number(minMarginPct),
          forbiddenClaims: forbiddenInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal memperbarui profil brand." });
        return;
      }
      setSnapshot(json.snapshot);
      setEditingBrand(false);
      setFeedback({ ok: true, text: "Profil dan batas guardrail brand berhasil diperbarui." });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server saat menyimpan profil." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("product");
    setFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          action: "upsertProduct",
          role: roleValue,
          name: prodName,
          priceIdr: Number(prodPrice),
          hppIdr: prodHpp.trim() === "" ? null : Number(prodHpp),
          stock: prodStock.trim() === "" ? null : Number(prodStock),
          dailyCapacity: prodCap.trim() === "" ? null : Number(prodCap),
          promoTerms: "Berlaku selama persediaan ada.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal menambah produk." });
        return;
      }
      setProdName("");
      setSnapshot(json.snapshot);
      setFeedback({ ok: true, text: "Produk ditambahkan ke katalog." });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server saat menambah produk." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAccount = async (accountId: string, connect: boolean) => {
    setBusyKey(accountId);
    setFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          action: "toggleAccount",
          role: roleValue,
          accountId,
          connect,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mengubah status koneksi." });
        return;
      }
      setSnapshot(json.snapshot);
      setConfirmDisconnectId(null);
    } catch {
      setFeedback({ ok: false, text: "Gagal mengubah status koneksi kanal." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("invite");
    setFeedback(null);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: roleValue,
          email: inviteEmail,
          fullName: inviteName,
          assignedRoles: [inviteRole],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mengundang anggota." });
        return;
      }
      setInviteEmail("");
      setInviteName("");
      setSnapshot(json.snapshot);
      setFeedback({ ok: true, text: "Anggota berhasil diundang ke workspace." });
    } catch {
      setFeedback({ ok: false, text: "Gagal mengirim undangan anggota." });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevoke = async (membershipId: string) => {
    setBusyKey(membershipId);
    setFeedback(null);
    try {
      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({ role: roleValue, membershipId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mencabut akses." });
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback({ ok: true, text: "Akses anggota dicabut." });
    } catch {
      setFeedback({ ok: false, text: "Gagal mencabut akses anggota." });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Brand &amp; Katalog
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Brand, Katalog, Koneksi &amp; Tim
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Sumber kebenaran harga, HPP, stok, kapasitas harian, akun sosial, dan peran anggota.
          </p>
        </div>
        {persona === "DESIGNER" && (
          <span className="text-xs font-mono px-2.5 py-1 rounded-[2px] border border-warning/40 bg-warning/10 text-warning font-semibold">
            RBAC DESIGNER: HPP &amp; MARGIN DISEMBUNYIKAN
          </span>
        )}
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

      {/* Profil Brand */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-foreground">
            {snapshot.brand.name}
          </h2>
          {persona !== "DESIGNER" && (
            <button
              type="button"
              onClick={() => setEditingBrand((v) => !v)}
              className="min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              {editingBrand ? "Tutup Editor" : "Edit Profil Brand"}
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {editingBrand ? (
            <form onSubmit={handleSaveBrand} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="brand-name" className="block font-medium text-foreground mb-1">
                  Nama Brand
                </label>
                <input
                  id="brand-name"
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="brand-region" className="block font-medium text-foreground mb-1">
                  Wilayah
                </label>
                <input
                  id="brand-region"
                  type="text"
                  required
                  value={brandRegion}
                  onChange={(e) => setBrandRegion(e.target.value)}
                  className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="brand-audience" className="block font-medium text-foreground mb-1">
                  Target Audiens
                </label>
                <input
                  id="brand-audience"
                  type="text"
                  required
                  value={brandAudience}
                  onChange={(e) => setBrandAudience(e.target.value)}
                  className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="brand-margin" className="block font-medium text-foreground mb-1">
                  Batas Margin Minimum (%)
                </label>
                <input
                  id="brand-margin"
                  type="number"
                  required
                  min={0}
                  max={95}
                  value={minMarginPct}
                  onChange={(e) => setMinMarginPct(e.target.value)}
                  className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="brand-claims" className="block font-medium text-foreground mb-1">
                  Klaim Terlarang (pisah koma)
                </label>
                <input
                  id="brand-claims"
                  type="text"
                  value={forbiddenInput}
                  onChange={(e) => setForbiddenInput(e.target.value)}
                  className="w-full min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busyKey === "brand"}
                  className="neo-btn min-h-[44px] sm:min-h-[38px] bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {busyKey === "brand" ? "Menyimpan..." : "Simpan Profil Brand"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {snapshot.brand.description}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border text-xs tabular-nums">
                <div>
                  <p className="font-mono uppercase text-muted-foreground">Wilayah &amp; Audiens</p>
                  <p className="font-medium mt-1 text-foreground">
                    {snapshot.brand.region} · {snapshot.brand.audience}
                  </p>
                </div>
                <div>
                  <p className="font-mono uppercase text-muted-foreground">Batas Margin Minimum</p>
                  <p className="font-mono font-bold mt-1 text-foreground">
                    {fmtPercent(snapshot.brand.minMarginPct)}
                  </p>
                </div>
                <div>
                  <p className="font-mono uppercase text-muted-foreground">Klaim Terlarang</p>
                  <p className="font-medium mt-1 text-foreground">
                    {snapshot.brand.forbiddenClaims.length > 0
                      ? snapshot.brand.forbiddenClaims.join(", ")
                      : "Belum diatur"}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Katalog Produk */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40">
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Katalog Produk ({snapshot.products.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-background text-muted-foreground font-mono uppercase">
              <tr>
                <th className="px-5 py-3">Produk</th>
                <th className="px-5 py-3">Harga Jual</th>
                <th className="px-5 py-3">HPP</th>
                <th className="px-5 py-3">Stok</th>
                <th className="px-5 py-3">Kapasitas/Hari</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {snapshot.products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-5 text-muted-foreground">
                    Belum ada produk. Tambahkan produk pertama di bawah ini agar Showcaller dapat menghitung guardrail margin &amp; stok.
                  </td>
                </tr>
              ) : (
                snapshot.products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-muted-foreground mt-0.5">{p.promoTerms}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-foreground">{fmtIdr(p.priceIdr)}</td>
                    <td className="px-5 py-3.5 font-mono text-foreground">
                      {persona === "DESIGNER"
                        ? "Dibatasi Peran"
                        : p.hppIdr !== null
                          ? fmtIdr(p.hppIdr)
                          : "Kosong (Tidak bisa dinilai)"}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-foreground">{p.stock ?? "Kosong"}</td>
                    <td className="px-5 py-3.5 font-mono text-foreground">
                      {p.dailyCapacity ?? "Kosong"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {persona !== "DESIGNER" && (
          <form
            onSubmit={handleAddProduct}
            className="p-4 border-t border-border bg-surface-subtle/30 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs"
          >
            <input
              type="text"
              required
              aria-label="Nama produk baru"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="Nama produk baru"
              className="sm:col-span-2 min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
            />
            <input
              type="number"
              required
              aria-label="Harga jual produk"
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              placeholder="Harga"
              className="min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
            />
            <input
              type="number"
              aria-label="HPP produk"
              value={prodHpp}
              onChange={(e) => setProdHpp(e.target.value)}
              placeholder="HPP"
              className="min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
            />
            <input
              type="number"
              aria-label="Stok produk"
              value={prodStock}
              onChange={(e) => setProdStock(e.target.value)}
              placeholder="Stok"
              className="min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
            />
            <div className="flex gap-2">
              <input
                type="number"
                aria-label="Kapasitas produksi per hari"
                value={prodCap}
                onChange={(e) => setProdCap(e.target.value)}
                placeholder="Kap/hr"
                className="w-20 min-h-[40px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={busyKey === "product"}
                className="neo-btn flex-1 min-h-[40px] bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
              >
                Tambah
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Akun & Status Integrasi Platform */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40">
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Akun &amp; Status Integrasi Platform
          </h2>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {snapshot.connectedAccounts.map((acc) => (
            <div
              key={acc.id}
              className="rounded-[2px] border border-border-strong bg-background p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold capitalize text-foreground">
                    {acc.platform} ({acc.accountHandle})
                  </p>
                  <p className="text-muted-foreground mt-0.5">{acc.accessScope}</p>
                </div>
                <span className="font-mono px-2 py-0.5 rounded-[2px] border border-border-strong bg-surface text-foreground shrink-0">
                  {acc.mode}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border">
                <span
                  className={`font-mono font-semibold ${
                    acc.isConnected ? "text-success" : "text-muted-foreground"
                  }`}
                >
                  {acc.isConnected ? "TERHUBUNG" : "BELUM TERHUBUNG"}
                </span>

                {acc.isConnected && confirmDisconnectId === acc.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyKey === acc.id}
                      onClick={() => void handleToggleAccount(acc.id, false)}
                      className="min-h-[38px] rounded-[2px] border border-destructive bg-destructive px-2.5 py-1 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      Ya, Putuskan
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === acc.id}
                      onClick={() => setConfirmDisconnectId(null)}
                      className="min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyKey === acc.id}
                    onClick={() => {
                      if (acc.isConnected) {
                        setConfirmDisconnectId(acc.id);
                      } else {
                        void handleToggleAccount(acc.id, true);
                      }
                    }}
                    className="min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1 font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {acc.isConnected
                      ? "Putuskan"
                      : mode === "demo"
                        ? "Hubungkan Demo"
                        : "Hubungkan"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Anggota Workspace & RBAC */}
      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40">
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Anggota Workspace &amp; RBAC
          </h2>
        </div>
        <div className="p-5 space-y-4">
          <div className="divide-y divide-border border-y border-border text-xs">
            {snapshot.memberships.map((m) => (
              <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">{m.userName}</p>
                  <p className="text-muted-foreground font-mono mt-0.5">
                    {m.userEmail} · PERAN {m.roles.join(", ")} · STATUS {m.status}
                  </p>
                </div>
                {m.status === "ACTIVE" && persona === "OWNER" && m.id !== "mem-owner" && (
                  <button
                    type="button"
                    disabled={busyKey === m.id}
                    onClick={() => void handleRevoke(m.id)}
                    className="min-h-[38px] rounded-[2px] border border-destructive/40 bg-destructive/10 px-3 py-1 text-destructive font-medium hover:bg-destructive/15 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Cabut Akses
                  </button>
                )}
              </div>
            ))}
          </div>

          {persona === "OWNER" && (
            <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <input
                type="text"
                required
                aria-label="Nama anggota baru"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Nama anggota"
                className="min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
              <input
                type="email"
                required
                aria-label="Email anggota baru"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Email anggota"
                className="min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
              <select
                aria-label="Peran anggota baru"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                className="min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              >
                <option value="MARKETER">MARKETER</option>
                <option value="DESIGNER">DESIGNER</option>
                <option value="APPROVER">APPROVER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <button
                type="submit"
                disabled={busyKey === "invite"}
                className="neo-btn min-h-[40px] bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
              >
                Undang Anggota
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
