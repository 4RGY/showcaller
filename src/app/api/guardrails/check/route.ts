import { NextResponse } from "next/server";
import { z } from "zod";
import { checkMargin, checkStockCapacity } from "@/lib/guardrails/engine";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { getRawSnapshot } from "@/lib/store";

const GuardrailCheckSchema = z.object({
  productId: z.string().optional(),
  diskonIdr: z.number().min(0).optional(),
  promoPriceOverrideIdr: z.number().positive().optional(),
  unitPerVoucher: z.number().int().positive().default(1),
  kuota: z.number().int().positive().nullable().optional(),
  periodeHari: z.number().int().positive().nullable().optional(),
  biayaCampaignIdr: z.number().min(0).nullable().optional(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = GuardrailCheckSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Parameter guardrail tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(null);
  const store = await getRawSnapshot(actor.workspaceId, actor.brandId);
  const product =
    store.products.find((p) => p.id === validated.data.productId) ?? store.products[0];

  const margin = checkMargin({
    productName: product.name,
    hargaJualIdr: product.priceIdr,
    hppIdr: product.hppIdr,
    biayaPerTransaksiIdr: product.transactionFeeIdr,
    diskonIdr: validated.data.diskonIdr,
    promoPriceOverrideIdr: validated.data.promoPriceOverrideIdr,
    unitPerVoucher: validated.data.unitPerVoucher,
    batasMinimumPersen: store.brand.minMarginPct,
    kuota: validated.data.kuota ?? null,
    biayaCampaignIdr: validated.data.biayaCampaignIdr ?? null,
  });

  const stockCapacity = checkStockCapacity({
    productName: product.name,
    stok: product.stock,
    kapasitasPerHari: product.dailyCapacity,
    kuota: validated.data.kuota ?? null,
    unitPerVoucher: validated.data.unitPerVoucher,
    periodeHari: validated.data.periodeHari ?? null,
  });

  return NextResponse.json({
    ok: true,
    productName: product.name,
    margin,
    stockCapacity,
  });
}
