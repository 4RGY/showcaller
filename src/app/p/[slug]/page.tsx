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
    <div className="min-h-screen swiss-grid-bg text-foreground py-10 px-4">
      <div className="mx-auto max-w-lg neo-card bg-surface overflow-hidden">
        <div className="bg-ink text-background px-6 py-4 flex items-center justify-between gap-2">
          <span className="text-xs font-mono uppercase tracking-widest font-bold text-signal">
            {brandName} // {brandRegion}
          </span>
          <span className="text-xs font-mono px-2 py-0.5 bg-primary text-primary-foreground font-bold">
            {landingPage.isPublished ? "PROMO AKTIF" : "PREVIEW DRAFT"}
          </span>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-1.5 border-b border-border pb-4">
            <h1 className="font-display text-2xl font-bold uppercase tracking-tight">
              {landingPage.title}
            </h1>
            <p className="text-xs text-muted-foreground">{landingPage.promoTerms}</p>
          </div>

          <div className="border-2 border-ink bg-signal p-4 flex items-center justify-between gap-4 tabular-nums text-signal-foreground">
            <div>
              <p className="text-xs font-mono uppercase font-bold">Harga Paket Promo</p>
              <p className="font-display text-3xl font-bold font-mono mt-0.5">
                {fmtIdr(landingPage.promoPriceIdr)}
              </p>
              <p className="text-xs mt-1">
                Normal satuan: {fmtIdr(normalPriceIdr)} | Kuota: {landingPage.quota} voucher
              </p>
            </div>
            <div className="text-right border-l-2 border-ink pl-4">
              <p className="text-xs font-mono uppercase font-bold">Voucher</p>
              <p className="text-base font-mono font-bold tracking-wider mt-0.5">
                {landingPage.voucherCode}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold uppercase">
              Isi Data untuk Klaim Voucher
            </h2>
            <PublicLeadForm slug={landingPage.slug} defaultInterest={productName} />
          </div>

          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <a
              href={`https://wa.me/${landingPage.whatsappNumber}?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              className="neo-pill bg-background px-3 py-1.5 font-semibold"
            >
              Tanya via WhatsApp
            </a>
            <Link href="/workspace/landing" className="text-muted-foreground underline">
              Kembali ke Control Room
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
