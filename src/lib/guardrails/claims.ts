import { fmtIdr } from "@/lib/format";
import type { ClaimCheckResult, ProductRecord } from "@/lib/types";

export interface ClaimCheckInput {
  copyText: string;
  product: ProductRecord;
  expectedPromoPriceIdr?: number;
  forbiddenClaims: string[];
  ctaUrl?: string;
}

export function checkClaims(input: ClaimCheckInput): ClaimCheckResult {
  const flags: string[] = [];
  const lowerCopy = input.copyText.toLowerCase();

  for (const forbidden of input.forbiddenClaims) {
    const token = forbidden.trim().toLowerCase();
    if (token && lowerCopy.includes(token)) {
      flags.push(`Mengandung klaim terlarang brand: "${forbidden}".`);
    }
  }

  // Extract explicit Rp prices mentioned in copy and compare against expected promo price or catalog price
  const rpMatches = input.copyText.match(/rp\s?[\d.]+/gi) ?? [];
  const allowedPrices = new Set<number>([input.product.priceIdr]);
  if (input.expectedPromoPriceIdr !== undefined) {
    allowedPrices.add(input.expectedPromoPriceIdr);
  }

  for (const raw of rpMatches) {
    const numeric = Number(raw.replace(/[^\d]/g, ""));
    if (numeric > 0 && !allowedPrices.has(numeric)) {
      const expectedText =
        input.expectedPromoPriceIdr !== undefined
          ? `${fmtIdr(input.expectedPromoPriceIdr)} (promo) atau ${fmtIdr(input.product.priceIdr)} (normal)`
          : fmtIdr(input.product.priceIdr);
      flags.push(
        `Harga di copy (${raw}) tidak sesuai dengan katalog/rencana terkonfirmasi (${expectedText}).`
      );
    }
  }

  if (input.ctaUrl !== undefined && input.ctaUrl.trim() === "") {
    flags.push("CTA / link tujuan kosong.");
  }

  return {
    passed: flags.length === 0,
    flags,
    checkedAt: new Date().toISOString(),
  };
}
