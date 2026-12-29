"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function LeadFormInner({
  slug,
  defaultInterest,
}: {
  slug: string;
  defaultInterest: string;
}) {
  const searchParams = useSearchParams();
  const utmSource = searchParams.get("utm_source") ?? "direct";
  const utmContent = searchParams.get("utm_content") ?? "landing-form";

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/public/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          name,
          contact,
          productInterest: defaultInterest,
          utmSource,
          utmContent,
          consentContacted: consent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ ok: false, text: json.error ?? "Gagal mengirim formulir." });
        return;
      }
      setName("");
      setContact("");
      setConsent(false);
      setStatusMsg({ ok: true, text: json.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs">
      <div>
        <label className="block font-medium mb-1">Nama Lengkap</label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: Dika Pratama"
          className="w-full rounded border border-border-strong bg-input px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block font-medium mb-1">Nomor WhatsApp / Email</label>
        <input
          type="text"
          required
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Contoh: 0812xxxx8899"
          className="w-full rounded border border-border-strong bg-input px-3 py-2 text-sm"
        />
      </div>
      <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          Saya setuju data kontak saya digunakan untuk pengiriman voucher promo ini dan dapat dihapus atas permintaan.
        </span>
      </label>

      {statusMsg && (
        <div
          className={`rounded border p-2.5 text-xs ${
            statusMsg.ok
              ? "border-success/40 bg-success/10 text-success"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {submitting ? "Mengirim..." : "Klaim Voucher Sekarang"}
      </button>
    </form>
  );
}

export function PublicLeadForm(props: { slug: string; defaultInterest: string }) {
  return (
    <Suspense fallback={<div className="text-xs text-muted-foreground">Memuat formulir...</div>}>
      <LeadFormInner {...props} />
    </Suspense>
  );
}
