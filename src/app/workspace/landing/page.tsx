"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtWib } from "@/lib/format";

export default function LandingAndLeadsPage() {
  const { persona, snapshot, setSnapshot, setPersona } = useDemo();
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat landing page &amp; leads...</div>;
  }

  const handleTogglePublish = async (landingPageId: string, publish: boolean) => {
    setFeedback(null);
    const res = await fetch("/api/landing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: persona, landingPageId, publish }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? "Gagal mempublikasikan landing page.");
      return;
    }
    setSnapshot(json.snapshot);
    setFeedback(
      publish
        ? "Landing page promo dipublikasikan! QR Code dan link UTM aktif."
        : "Landing page dikembalikan ke status DRAFT."
    );
  };

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            06 / LANDING &amp; LEADS
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight mt-0.5">
            Landing Page, UTM/QR &amp; Leads
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Pelacakan klik, voucher, QR code otomatis, dan lead masuk dengan persetujuan dihubungi.
          </p>
        </div>
        {persona === "DESIGNER" && (
          <span className="text-xs font-mono px-2.5 py-1 border border-warning bg-warning/10 text-warning font-semibold">
            RBAC DESIGNER: KONTAK LEAD DIBATASI
          </span>
        )}
      </div>

      {feedback && (
        <div className="border border-border-strong bg-surface px-3.5 py-2.5 text-xs border-l-4 border-l-primary">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {snapshot.landingPages.map((lp) => {
          const igUtmPath = `/p/${lp.slug}?utm_source=instagram&utm_campaign=${lp.utmCampaign}`;
          return (
            <div key={lp.id} className="border border-border bg-surface p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="font-display text-base font-bold uppercase">{lp.title}</p>
                  <p className="text-muted-foreground mt-0.5">{lp.promoTerms}</p>
                </div>
                <span className="font-mono px-2 py-0.5 border border-ink bg-background font-bold">
                  {lp.isPublished ? "PUBLISHED" : "DRAFT"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-8 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div>
                      <span className="font-mono uppercase text-muted-foreground">Harga Promo</span>
                      <p className="font-mono font-bold text-sm mt-0.5">{fmtIdr(lp.promoPriceIdr)}</p>
                    </div>
                    <div>
                      <span className="font-mono uppercase text-muted-foreground">Voucher</span>
                      <p className="font-mono font-bold text-sm mt-0.5">{lp.voucherCode}</p>
                    </div>
                    <div>
                      <span className="font-mono uppercase text-muted-foreground">Klik</span>
                      <p className="font-mono font-bold text-sm mt-0.5">{lp.clickCount}</p>
                    </div>
                    <div>
                      <span className="font-mono uppercase text-muted-foreground">Leads</span>
                      <p className="font-mono font-bold text-sm mt-0.5">
                        {persona === "DESIGNER" ? "Dibatasi" : snapshot.leads.length}
                      </p>
                    </div>
                  </div>

                  <div className="border border-border bg-background p-2.5 font-mono space-y-1">
                    <p className="text-muted-foreground">UTM LINK (INSTAGRAM):</p>
                    <p className="break-all text-foreground">{igUtmPath}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(lp.id, !lp.isPublished)}
                      className="bg-primary px-3.5 py-1.5 font-semibold text-primary-foreground"
                    >
                      {lp.isPublished ? "Tarik ke Draft" : "Approve & Publish Landing Page"}
                    </button>
                    {persona !== "OWNER" && !lp.isPublished && (
                      <button
                        type="button"
                        onClick={() => setPersona("OWNER")}
                        className="underline text-primary font-semibold"
                      >
                        Switch ke Owner untuk Publish
                      </button>
                    )}
                    <Link
                      href={igUtmPath}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 border border-border-strong bg-background px-3 py-1.5 font-medium hover:border-ink"
                    >
                      <span>Buka Halaman Promo Publik</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-4 flex flex-col items-center justify-center neo-card bg-white p-3">
                  {lp.qrSvg ? (
                    <div
                      className="w-36 h-36 [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: lp.qrSvg }}
                    />
                  ) : (
                    <p className="text-muted-foreground">QR belum dibuat</p>
                  )}
                  <p className="text-xs font-mono font-bold text-black mt-1">SCAN QR PROMO</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <section className="border border-border bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="font-display text-sm font-bold uppercase">Daftar Leads Masuk</h2>
        </div>
        {persona === "DESIGNER" ? (
          <p className="p-4 text-xs text-muted-foreground">
            Kontak lead disembunyikan untuk peran Designer (aturan privasi RBAC server).
          </p>
        ) : snapshot.leads.length === 0 ? (
          <p className="p-4 text-xs text-muted-foreground">
            Belum ada lead tercatat. Buka Halaman Promo Publik di atas dan isi formulir untuk menguji lead capture.
          </p>
        ) : (
          <div className="divide-y divide-border text-xs">
            {snapshot.leads.map((l) => (
              <div key={l.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{l.name} ({l.contact})</p>
                  <p className="text-muted-foreground">
                    Minat: {l.productInterest} | Sumber UTM: {l.utmSource} | Consent: Ya
                  </p>
                </div>
                <span className="font-mono text-muted-foreground">{fmtWib(l.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
