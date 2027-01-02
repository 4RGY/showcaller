"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtWib } from "@/lib/format";
import { getRoleCapabilities } from "@/lib/security/role-ui";

export default function LandingAndLeadsPage() {
  const {
    mode,
    basePath,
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
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat landing page dan leads"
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
                Landing &amp; Leads Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data landing page dan lead belum tersedia saat ini."}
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

  const handleTogglePublish = async (landingPageId: string, publish: boolean) => {
    setBusyId(landingPageId);
    setFeedback(null);
    try {
      const res = await fetch("/api/landing", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          landingPageId,
          publish,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mempublikasikan landing page." });
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback({
        ok: true,
        text: publish
          ? "Landing page promo dipublikasikan. QR Code dan link UTM aktif."
          : "Landing page dikembalikan ke status DRAFT.",
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server saat mengubah status landing." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Landing &amp; Leads
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Landing Page, UTM/QR &amp; Leads
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Pelacakan klik, voucher, QR code otomatis, dan lead masuk dengan persetujuan dihubungi.
          </p>
        </div>
        {!caps.canViewSensitiveFinance && (
          <span className="text-xs font-mono px-2.5 py-1 rounded-[2px] border border-warning/40 bg-warning/10 text-warning font-semibold">
            RBAC DESIGNER: KONTAK LEAD DIBATASI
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

      {snapshot.landingPages.length === 0 ? (
        <div className="editorial-frame bg-surface p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-foreground">
            Belum ada halaman promo landing page
          </h2>
          <p className="text-sm text-muted-foreground">
            Selesaikan rencana campaign di Ideasi &amp; Chat agar halaman promo publik beserta QR Code dibuat otomatis.
          </p>
          <Link
            href={`${basePath}/chat`}
            className="neo-btn inline-flex min-h-[44px] items-center bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            Buka Ideasi &amp; Chat
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {snapshot.landingPages.map((lp) => {
            const igUtmPath = `/p/${lp.slug}?utm_source=instagram&utm_campaign=${lp.utmCampaign}`;
            return (
              <section key={lp.id} className="editorial-frame bg-surface overflow-hidden text-xs">
                <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">{lp.title}</h2>
                    <p className="text-muted-foreground mt-0.5">{lp.promoTerms}</p>
                  </div>
                  <span
                    className={`font-mono px-2.5 py-0.5 rounded-[2px] border font-semibold ${
                      lp.isPublished
                        ? "border-success/40 bg-success/10 text-success"
                        : "border-border-strong bg-background text-muted-foreground"
                    }`}
                  >
                    {lp.isPublished ? "PUBLISHED" : "DRAFT"}
                  </span>
                </div>

                <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-8 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
                      <div>
                        <span className="font-mono uppercase text-muted-foreground">
                          Harga Promo
                        </span>
                        <p className="font-mono font-bold text-sm mt-1 text-foreground">
                          {fmtIdr(lp.promoPriceIdr)}
                        </p>
                      </div>
                      <div>
                        <span className="font-mono uppercase text-muted-foreground">Voucher</span>
                        <p className="font-mono font-bold text-sm mt-1 text-foreground">
                          {lp.voucherCode}
                        </p>
                      </div>
                      <div>
                        <span className="font-mono uppercase text-muted-foreground">Klik</span>
                        <p className="font-mono font-bold text-sm mt-1 text-foreground">
                          {lp.clickCount}
                        </p>
                      </div>
                      <div>
                        <span className="font-mono uppercase text-muted-foreground">Leads</span>
                        <p className="font-mono font-bold text-sm mt-1 text-foreground">
                          {!caps.canViewSensitiveFinance ? "Dibatasi" : snapshot.leads.length}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-border pt-3 font-mono space-y-1">
                      <p className="text-muted-foreground">UTM LINK (INSTAGRAM):</p>
                      <p className="break-all text-foreground">{igUtmPath}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {caps.canApprove ? (
                        <button
                          type="button"
                          disabled={busyId === lp.id}
                          onClick={() => void handleTogglePublish(lp.id, !lp.isPublished)}
                          className="neo-btn min-h-[44px] sm:min-h-[38px] bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          {lp.isPublished ? "Tarik ke Draft" : "Approve & Publish Landing Page"}
                        </button>
                      ) : (
                        <span className="text-muted-foreground font-mono">
                          Publish landing page membutuhkan peran Owner / Admin.
                        </span>
                      )}
                      {mode === "demo" && !caps.canApprove && !lp.isPublished && (
                        <button
                          type="button"
                          onClick={() => setPersona("OWNER")}
                          className="min-h-[40px] px-2 underline underline-offset-4 text-primary font-semibold focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          Switch ke Owner untuk Publish
                        </button>
                      )}
                      <Link
                        href={igUtmPath}
                        target="_blank"
                        className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3.5 py-2 font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span>Buka Halaman Promo Publik</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div className="md:col-span-4 flex flex-col items-center justify-center rounded-[2px] border border-border-strong bg-white p-4">
                    {lp.qrSvg ? (
                      <div
                        className="w-36 h-36 [&>svg]:w-full [&>svg]:h-full"
                        dangerouslySetInnerHTML={{ __html: lp.qrSvg }}
                      />
                    ) : (
                      <p className="text-muted-foreground py-8">QR belum dibuat</p>
                    )}
                    <p className="text-xs font-mono font-bold text-black mt-2">SCAN QR PROMO</p>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <section className="editorial-frame bg-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40">
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Daftar Leads Masuk
          </h2>
        </div>
        {!caps.canViewSensitiveFinance ? (
          <p className="p-5 text-xs text-muted-foreground">
            Kontak lead disembunyikan untuk peran Designer (aturan privasi RBAC server).
          </p>
        ) : snapshot.leads.length === 0 ? (
          <p className="p-5 text-xs text-muted-foreground">
            Belum ada lead tercatat. Buka Halaman Promo Publik di atas dan isi formulir untuk menguji lead capture.
          </p>
        ) : (
          <div className="divide-y divide-border text-xs">
            {snapshot.leads.map((l) => (
              <div key={l.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">
                    {l.name} ({l.contact})
                  </p>
                  <p className="text-muted-foreground mt-0.5">
                    Minat: {l.productInterest} · Sumber UTM: {l.utmSource} · Consent: Ya
                  </p>
                </div>
                <span className="font-mono text-muted-foreground tabular-nums">
                  {fmtWib(l.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
