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
      <div className="mx-auto max-w-lg rounded border border-border bg-surface p-6 space-y-6">
        <div className="border-b border-border pb-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-primary">
              {brandName} | {brandRegion}
            </span>
            <span className="text-xs font-mono px-2 py-0.5 rounded border border-border bg-background">
              {landingPage.isPublished ? "PROMO AKTIF" : "PREVIEW DRAFT"}
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight pt-1">{landingPage.title}</h1>
          <p className="text-xs text-muted-foreground">{landingPage.promoTerms}</p>
        </div>

        <div className="rounded border border-primary/30 bg-primary/10 p-4 flex items-center justify-between gap-4 tabular-nums">
          <div>
            <p className="text-xs text-muted-foreground">Harga Paket Promo</p>
            <p className="text-2xl font-bold font-mono text-primary">
              {fmtIdr(landingPage.promoPriceIdr)}
            </p>
            <p className="text-xs text-muted-foreground">
              Normal satuan: {fmtIdr(normalPriceIdr)} | Kuota: {landingPage.quota} voucher
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Kode Voucher</p>
            <p className="text-base font-mono font-bold tracking-wider">
              {landingPage.voucherCode}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Isi Data untuk Klaim Voucher</h2>
          <PublicLeadForm slug={landingPage.slug} defaultInterest={productName} />
        </div>

        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <a
            href={`https://wa.me/${landingPage.whatsappNumber}?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="rounded border border-border-strong bg-background px-3 py-2 font-medium hover:border-primary/60"
          >
            Tanya via WhatsApp
          </a>
          <Link href="/workspace/landing" className="text-muted-foreground underline">
            Kembali ke Control Room
          </Link>
        </div>
      </div>
    </div>
  );
}
