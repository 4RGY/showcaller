"use client";

import React, { useEffect, useState } from "react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtPercent } from "@/lib/format";
import type { MemberRole } from "@/lib/types";

export default function BrandCatalogPage() {
  const { persona, snapshot, setSnapshot } = useDemo();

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
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (snapshot?.brand) {
      setBrandName(snapshot.brand.name);
      setBrandRegion(snapshot.brand.region);
      setBrandAudience(snapshot.brand.audience);
      setMinMarginPct(String(snapshot.brand.minMarginPct));
      setForbiddenInput(snapshot.brand.forbiddenClaims.join(", "));
    }
  }, [snapshot?.brand]);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat profil brand...</div>;
  }

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "updateBrand",
        role: persona,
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
      setFeedback(json.error ?? "Gagal memperbarui profil brand.");
      return;
    }
    setSnapshot(json.snapshot);
    setEditingBrand(false);
    setFeedback("Profil & batas guardrail brand berhasil diperbarui.");
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsertProduct",
        role: persona,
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
      setFeedback(json.error ?? "Gagal menambah produk.");
      return;
    }
    setProdName("");
    setSnapshot(json.snapshot);
    setFeedback("Produk ditambahkan ke katalog.");
  };

  const handleToggleAccount = async (accountId: string, connect: boolean) => {
    setFeedback(null);
    const res = await fetch("/api/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggleAccount", role: persona, accountId, connect }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Gagal mengubah status koneksi.");
      return;
    }
    setSnapshot(json.snapshot);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: persona,
        email: inviteEmail,
        fullName: inviteName,
        assignedRoles: [inviteRole],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Gagal mengundang anggota.");
      return;
    }
    setInviteEmail("");
    setInviteName("");
    setSnapshot(json.snapshot);
    setFeedback("Anggota berhasil diundang ke workspace.");
  };

  const handleRevoke = async (membershipId: string) => {
    setFeedback(null);
    const res = await fetch("/api/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: persona, membershipId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Gagal mencabut akses.");
      return;
    }
    setSnapshot(json.snapshot);
    setFeedback("Akses anggota dicabut.");
  };

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            02 / BRAND &amp; KATALOG
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight mt-0.5">
            Brand, Katalog, Koneksi &amp; Tim
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Sumber kebenaran harga, HPP, stok, kapasitas harian, akun sosial, dan peran anggota.
          </p>
        </div>
        {persona === "DESIGNER" && (
          <span className="text-xs font-mono px-2.5 py-1 border border-warning bg-warning/10 text-warning font-semibold">
            RBAC DESIGNER: HPP &amp; MARGIN DISEMBUNYIKAN
          </span>
        )}
      </div>

      {feedback && (
        <div className="border border-border-strong bg-surface px-3.5 py-2.5 text-xs border-l-4 border-l-primary">
          {feedback}
        </div>
      )}

      <section className="border border-border bg-surface p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold uppercase">{snapshot.brand.name}</h2>
          {persona !== "DESIGNER" && (
            <button
              type="button"
              onClick={() => setEditingBrand((v) => !v)}
              className="border border-border-strong bg-background px-3 py-1 text-xs font-medium hover:border-ink"
            >
              {editingBrand ? "Tutup Editor" : "Edit Profil Brand"}
            </button>
          )}
        </div>

        {editingBrand ? (
          <form onSubmit={handleSaveBrand} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-3 border-t border-border">
            <div>
              <label className="block font-medium mb-1">Nama Brand</label>
              <input
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full border border-border-strong bg-input px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Wilayah</label>
              <input
                type="text"
                required
                value={brandRegion}
                onChange={(e) => setBrandRegion(e.target.value)}
                className="w-full border border-border-strong bg-input px-2.5 py-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Target Audiens</label>
              <input
                type="text"
                required
                value={brandAudience}
                onChange={(e) => setBrandAudience(e.target.value)}
                className="w-full border border-border-strong bg-input px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Batas Margin Minimum (%)</label>
              <input
                type="number"
                required
                min={0}
                max={95}
                value={minMarginPct}
                onChange={(e) => setMinMarginPct(e.target.value)}
                className="w-full border border-border-strong bg-input px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Klaim Terlarang (pisah koma)</label>
              <input
                type="text"
                value={forbiddenInput}
                onChange={(e) => setForbiddenInput(e.target.value)}
                className="w-full border border-border-strong bg-input px-2.5 py-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="bg-primary px-4 py-2 font-semibold text-primary-foreground"
              >
                Simpan Profil Brand
              </button>
            </div>
          </form>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{snapshot.brand.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-border text-xs tabular-nums">
              <div>
                <p className="font-mono uppercase text-muted-foreground">Wilayah &amp; Audiens</p>
                <p className="font-medium mt-0.5">
                  {snapshot.brand.region} | {snapshot.brand.audience}
                </p>
              </div>
              <div>
                <p className="font-mono uppercase text-muted-foreground">Batas Margin Minimum</p>
                <p className="font-mono font-bold mt-0.5">
                  {fmtPercent(snapshot.brand.minMarginPct)}
                </p>
              </div>
              <div>
                <p className="font-mono uppercase text-muted-foreground">Klaim Terlarang</p>
                <p className="font-medium mt-0.5">
                  {snapshot.brand.forbiddenClaims.length > 0
                    ? snapshot.brand.forbiddenClaims.join(", ")
                    : "Belum diatur"}
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="border border-border bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="font-display text-sm font-bold uppercase">
            Katalog Produk ({snapshot.products.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-background text-muted-foreground font-mono uppercase">
              <tr>
                <th className="px-4 py-2.5">Produk</th>
                <th className="px-4 py-2.5">Harga Jual</th>
                <th className="px-4 py-2.5">HPP</th>
                <th className="px-4 py-2.5">Stok</th>
                <th className="px-4 py-2.5">Kapasitas/Hari</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {snapshot.products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4 text-muted-foreground">
                    Belum ada produk. Tambahkan produk pertama di bawah ini agar Showcaller dapat menghitung guardrail margin &amp; stok.
                  </td>
                </tr>
              ) : (
                snapshot.products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-muted-foreground">{p.promoTerms}</p>
                    </td>
                    <td className="px-4 py-3 font-mono">{fmtIdr(p.priceIdr)}</td>
                    <td className="px-4 py-3 font-mono">
                      {persona === "DESIGNER"
                        ? "Dibatasi Peran"
                        : p.hppIdr !== null
                          ? fmtIdr(p.hppIdr)
                          : "Kosong (Tidak bisa dinilai)"}
                    </td>
                    <td className="px-4 py-3 font-mono">{p.stock ?? "Kosong"}</td>
                    <td className="px-4 py-3 font-mono">{p.dailyCapacity ?? "Kosong"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {persona !== "DESIGNER" && (
          <form onSubmit={handleAddProduct} className="p-4 border-t border-border bg-background grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
            <input
              type="text"
              required
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="Nama produk baru"
              className="sm:col-span-2 border border-border-strong bg-input px-2.5 py-1.5"
            />
            <input
              type="number"
              required
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              placeholder="Harga"
              className="border border-border-strong bg-input px-2.5 py-1.5"
            />
            <input
              type="number"
              value={prodHpp}
              onChange={(e) => setProdHpp(e.target.value)}
              placeholder="HPP"
              className="border border-border-strong bg-input px-2.5 py-1.5"
            />
            <input
              type="number"
              value={prodStock}
              onChange={(e) => setProdStock(e.target.value)}
              placeholder="Stok"
              className="border border-border-strong bg-input px-2.5 py-1.5"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                value={prodCap}
                onChange={(e) => setProdCap(e.target.value)}
                placeholder="Kap/hr"
                className="w-20 border border-border-strong bg-input px-2 py-1.5"
              />
              <button
                type="submit"
                className="flex-1 bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
              >
                Tambah
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="border border-border bg-surface p-5 space-y-3">
        <h2 className="font-display text-sm font-bold uppercase">
          Akun &amp; Status Integrasi Platform
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {snapshot.connectedAccounts.map((acc) => (
            <div key={acc.id} className="border border-border bg-background p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold capitalize">
                    {acc.platform} ({acc.accountHandle})
                  </p>
                  <p className="text-muted-foreground">{acc.accessScope}</p>
                </div>
                <span className="font-mono px-2 py-0.5 border border-border bg-surface">
                  {acc.mode}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <span className="font-mono text-muted-foreground">
                  {acc.isConnected ? "TERHUBUNG" : "BELUM TERHUBUNG"}
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleAccount(acc.id, !acc.isConnected)}
                  className="border border-border-strong bg-surface px-2.5 py-1 font-medium hover:border-ink"
                >
                  {acc.isConnected ? "Disconnect" : "Hubungkan Demo"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border border-border bg-surface p-5 space-y-3">
        <h2 className="font-display text-sm font-bold uppercase">Anggota Workspace &amp; RBAC</h2>
        <div className="divide-y divide-border border border-border text-xs">
          {snapshot.memberships.map((m) => (
            <div key={m.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">{m.userName}</p>
                <p className="text-muted-foreground font-mono">
                  {m.userEmail} | PERAN {m.roles.join(", ")} | STATUS {m.status}
                </p>
              </div>
              {m.status === "ACTIVE" && persona === "OWNER" && m.id !== "mem-owner" && (
                <button
                  type="button"
                  onClick={() => void handleRevoke(m.id)}
                  className="border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-destructive font-medium"
                >
                  Cabut Akses
                </button>
              )}
            </div>
          ))}
        </div>

        {persona === "OWNER" && (
          <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pt-2">
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Nama anggota"
              className="border border-border-strong bg-input px-2.5 py-1.5"
            />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Email anggota"
              className="border border-border-strong bg-input px-2.5 py-1.5"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as MemberRole)}
              className="border border-border-strong bg-input px-2.5 py-1.5"
            >
              <option value="MARKETER">MARKETER</option>
              <option value="DESIGNER">DESIGNER</option>
              <option value="APPROVER">APPROVER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button
              type="submit"
              className="bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
            >
              Undang Anggota
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
