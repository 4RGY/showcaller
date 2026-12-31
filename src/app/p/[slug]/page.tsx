import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicLeadForm } from "@/components/PublicLeadForm";
import { fmtIdr } from "@/lib/format";
import { getPublicLandingPageBySlug } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PublicPromoLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicLandingPageBySlug(slug, true);

  if (!data) {
    notFound();
  }

  const { landingPage, brandName, brandRegion, productName, normalPriceIdr } = data;
  const waText = encodeURIComponent(
    `Halo ${brandName}, saya mau klaim voucher ${landingPage.voucherCode} (${productName} ${fmtIdr(landingPage.promoPriceIdr)}).`
  );

  return (
    <div className="min-h-screen bg-background text-foreground py-10 px-4">
      <main className="mx-auto max-w-lg editorial-frame bg-surface overflow-hidden">
        <div className="border-b border-border bg-surface-subtle/50 px-6 py-4 flex items-center justify-between gap-2">
          <span className="text-xs font-mono uppercase tracking-wider font-semibold text-foreground">
            {brandName} · {brandRegion}
          </span>
          <span
            className={`text-xs font-mono px-2.5 py-0.5 rounded-[2px] border font-semibold ${
              landingPage.isPublished
                ? "border-success/40 bg-success/10 text-success"
                : "border-ink bg-signal/25 text-foreground"
            }`}
          >
            {landingPage.isPublished ? "PROMO AKTIF" : "PREVIEW DRAFT"}
          </span>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2 border-b border-border pb-4">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {landingPage.title}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {landingPage.promoTerms}
            </p>
          </div>

          <div className="rounded-[2px] border border-ink bg-signal p-5 flex items-center justify-between gap-4 tabular-nums text-signal-foreground">
            <div>
              <p className="text-xs font-mono uppercase font-bold">Harga Paket Promo</p>
              <p className="font-display text-3xl font-bold font-mono mt-0.5">
                {fmtIdr(landingPage.promoPriceIdr)}
              </p>
              <p className="text-xs mt-1">
                Normal satuan: {fmtIdr(normalPriceIdr)} · Kuota: {landingPage.quota} voucher
              </p>
            </div>
            <div className="text-right border-l border-ink/40 pl-4 shrink-0">
              <p className="text-xs font-mono uppercase font-bold">Voucher</p>
              <p className="text-base font-mono font-bold tracking-wider mt-0.5">
                {landingPage.voucherCode}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-tight text-foreground">
              Isi Data untuk Klaim Voucher
            </h2>
            <PublicLeadForm slug={landingPage.slug} defaultInterest={productName} />
          </div>

          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
            <a
              href={`https://wa.me/${landingPage.whatsappNumber}?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center rounded-[2px] border border-border-strong bg-background px-4 py-2 font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              Tanya via WhatsApp
            </a>
            <Link
              href="/demo/landing"
              className="inline-flex min-h-[44px] items-center font-mono text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Kembali ke Control Room
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
