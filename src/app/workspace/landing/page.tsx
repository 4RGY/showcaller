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
    return <div className="p-6 text-sm text-muted-foreground">Memuat landing page & leads...</div>;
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
      <div className="border-b border-border pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">Landing Page, UTM/QR & Leads</h1>
          <p className="text-xs text-muted-foreground">
            Pelacakan klik, voucher, QR code otomatis, dan lead masuk dengan persetujuan dihubungi.
          </p>
        </div>
        {persona === "DESIGNER" && (
          <span className="text-xs font-mono px-2.5 py-1 rounded border border-warning/40 bg-warning/10 text-warning">
            RBAC Designer: Kontak Lead Dibatasi
          </span>
        )}
      </div>

      {feedback && (
        <div className="rounded border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {snapshot.landingPages.map((lp) => {
          const igUtmPath = `/p/${lp.slug}?utm_source=instagram&utm_campaign=${lp.utmCampaign}`;
          return (
            <div key={lp.id} className="rounded border border-border bg-surface p-4 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="text-sm font-semibold">{lp.title}</p>
                  <p className="text-muted-foreground mt-0.5">{lp.promoTerms}</p>
                </div>
                <span className="font-mono px-2 py-0.5 rounded border border-border bg-background">
                  {lp.isPublished ? "PUBLISHED" : "DRAFT"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-8 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                    <div>
                      <span className="text-muted-foreground">Harga Promo</span>
                      <p className="font-mono font-semibold">{fmtIdr(lp.promoPriceIdr)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Kode Voucher</span>
                      <p className="font-mono font-semibold">{lp.voucherCode}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Klik Halaman</span>
                      <p className="font-mono font-semibold">{lp.clickCount}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Total Leads</span>
                      <p className="font-mono font-semibold">
                        {persona === "DESIGNER" ? "Dibatasi" : snapshot.leads.length}
                      </p>
                    </div>
                  </div>

                  <div className="rounded border border-border bg-background p-2.5 font-mono space-y-1">
                    <p className="text-muted-foreground">UTM Link (Instagram):</p>
                    <p className="break-all text-foreground">{igUtmPath}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(lp.id, !lp.isPublished)}
                      className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
                    >
                      {lp.isPublished ? "Tarik ke Draft" : "Approve & Publish Landing Page"}
                    </button>
                    {persona !== "OWNER" && !lp.isPublished && (
                      <button
                        type="button"
                        onClick={() => setPersona("OWNER")}
                        className="underline text-primary"
                      >
                        Switch ke Owner untuk Publish
                      </button>
                    )}
                    <Link
                      href={igUtmPath}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-background px-3 py-1.5 font-medium hover:border-primary/60"
                    >
                      <span>Buka Halaman Promo Publik</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-4 flex flex-col items-center justify-center rounded border border-border bg-white p-3">
                  {lp.qrSvg ? (
                    <div
                      className="w-36 h-36 [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: lp.qrSvg }}
                    />
                  ) : (
                    <p className="text-muted-foreground">QR belum dibuat</p>
                  )}
                  <p className="text-xs font-mono text-black mt-1">Scan QR Promo</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <section className="rounded border border-border bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="text-sm font-semibold">Daftar Leads Masuk</h2>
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
