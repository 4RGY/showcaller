import { fmtIdr, fmtPercent } from "@/lib/format";

export type GuardrailVerdict =
  | "LOLOS"
  | "PERINGATAN"
  | "DITOLAK"
  | "TIDAK_BISA_DINILAI";

export interface MarginCheckInput {
  productName: string;
  hargaJualIdr: number;
  hppIdr: number | null;
  biayaPerTransaksiIdr?: number;
  diskonIdr?: number;
  promoPriceOverrideIdr?: number;
  unitPerVoucher?: number;
  batasMinimumPersen: number;
  kuota?: number | null;
  biayaCampaignIdr?: number | null;
}

export interface MarginCheckResult {
  verdict: GuardrailVerdict;
  hargaPromoIdr: number;
  marginUnitIdr: number | null;
  marginPersen: number | null;
  maxDiskonPersenAman: number | null;
  totalMarginProyeksiIdr: number | null;
  reasons: string[];
  alternatives: string[];
}

export interface StockCapacityInput {
  productName: string;
  stok: number | null;
  kapasitasPerHari: number | null;
  kuota: number | null;
  unitPerVoucher?: number;
  periodeHari: number | null;
}

export interface StockCapacityResult {
  verdict: GuardrailVerdict;
  totalKebutuhanUnit: number | null;
  kebutuhanPerHari: number | null;
  reasons: string[];
  alternatives: string[];
}

export function checkMargin(input: MarginCheckInput): MarginCheckResult {
  const unitPerVoucher = input.unitPerVoucher ?? 1;
  const biayaTransaksi = input.biayaPerTransaksiIdr ?? 0;

  if (input.hppIdr === null || input.hppIdr === undefined) {
    return {
      verdict: "TIDAK_BISA_DINILAI",
      hargaPromoIdr: input.promoPriceOverrideIdr ?? input.hargaJualIdr - (input.diskonIdr ?? 0),
      marginUnitIdr: null,
      marginPersen: null,
      maxDiskonPersenAman: null,
      totalMarginProyeksiIdr: null,
      reasons: [
        `Data HPP untuk ${input.productName} belum diisi di katalog. Guardrail tidak boleh menganggap promo aman tanpa angka HPP.`,
      ],
      alternatives: [
        "Lengkapi nilai HPP produk di layar Brand & Katalog sebelum rencana promo dikunci.",
      ],
    };
  }

  const hargaNormalPaket = input.hargaJualIdr * unitPerVoucher;
  const hargaPromoIdr =
    input.promoPriceOverrideIdr !== undefined
      ? input.promoPriceOverrideIdr
      : input.hargaJualIdr - (input.diskonIdr ?? 0);

  if (hargaPromoIdr <= 0) {
    return {
      verdict: "DITOLAK",
      hargaPromoIdr,
      marginUnitIdr: -input.hppIdr * unitPerVoucher - biayaTransaksi,
      marginPersen: -100,
      maxDiskonPersenAman: 0,
      totalMarginProyeksiIdr: null,
      reasons: ["Harga promo tidak boleh nol atau negatif."],
      alternatives: ["Tetapkan harga promo di atas HPP + batas margin minimum brand."],
    };
  }

  const totalHpp = input.hppIdr * unitPerVoucher;
  const marginUnitIdr = hargaPromoIdr - totalHpp - biayaTransaksi;
  const marginPersen = (marginUnitIdr / hargaPromoIdr) * 100;

  // Max safe promo price: (harga_min - totalHpp - biayaTransaksi) / harga_min = batasMinimumPersen / 100
  const minMarginRatio = input.batasMinimumPersen / 100;
  const minSafePrice = (totalHpp + biayaTransaksi) / (1 - minMarginRatio);
  const maxDiskonPersenAman = Math.max(
    0,
    ((hargaNormalPaket - minSafePrice) / hargaNormalPaket) * 100
  );

  const reasons: string[] = [];
  const alternatives: string[] = [];
  let verdict: GuardrailVerdict = "LOLOS";

  if (marginPersen < input.batasMinimumPersen) {
    verdict = "DITOLAK";
    reasons.push(
      `Margin promo ${fmtIdr(marginUnitIdr)} (${fmtPercent(marginPersen)}) di bawah batas minimum brand ${fmtPercent(input.batasMinimumPersen)}.`
    );

    const safeBundlePrice = Math.ceil((input.hppIdr * 2 + biayaTransaksi) / (1 - minMarginRatio) / 1000) * 1000;
    const bundleSuggestPrice = Math.max(safeBundlePrice, Math.round(input.hargaJualIdr * 2 * 0.8));
    const bundleMargin = bundleSuggestPrice - input.hppIdr * 2 - biayaTransaksi;
    const bundleMarginPct = (bundleMargin / bundleSuggestPrice) * 100;

    alternatives.push(
      `Turunkan potongan maksimal hingga sekitar ${fmtPercent(maxDiskonPersenAman)} (harga minimum ${fmtIdr(Math.ceil(minSafePrice))}).`
    );
    alternatives.push(
      `Ubah menjadi Bundle 2 unit seharga ${fmtIdr(bundleSuggestPrice)} (margin ${fmtIdr(bundleMargin)} atau ${fmtPercent(bundleMarginPct)}).`
    );
  }

  let totalMarginProyeksiIdr: number | null = null;
  if (input.kuota !== null && input.kuota !== undefined) {
    totalMarginProyeksiIdr = input.kuota * marginUnitIdr;
    if (
      verdict === "LOLOS" &&
      input.biayaCampaignIdr !== null &&
      input.biayaCampaignIdr !== undefined &&
      totalMarginProyeksiIdr < input.biayaCampaignIdr
    ) {
      verdict = "PERINGATAN";
      reasons.push(
        `Total proyeksi margin (${input.kuota} x ${fmtIdr(marginUnitIdr)} = ${fmtIdr(totalMarginProyeksiIdr)}) lebih kecil dari biaya campaign ${fmtIdr(input.biayaCampaignIdr)}.`
      );
      alternatives.push(
        `Turunkan budget campaign maksimal ke ${fmtIdr(totalMarginProyeksiIdr)} agar tidak rugi bersih.`
      );
      alternatives.push("Tambah kuota voucher bila stok dan kapasitas produksi harian masih mencukupi.");
      alternatives.push("Jika disengaja sebagai biaya akuisisi pelanggan baru, Owner/Approver harus menyetujui secara eksplisit.");
    }
  }

  if (verdict === "LOLOS") {
    reasons.push(
      `Margin unit ${fmtIdr(marginUnitIdr)} (${fmtPercent(marginPersen)}) lolos batas minimum ${fmtPercent(input.batasMinimumPersen)}.`
    );
  }

  return {
    verdict,
    hargaPromoIdr,
    marginUnitIdr,
    marginPersen,
    maxDiskonPersenAman,
    totalMarginProyeksiIdr,
    reasons,
    alternatives,
  };
}

export function checkStockCapacity(input: StockCapacityInput): StockCapacityResult {
  const unitPerVoucher = input.unitPerVoucher ?? 1;

  if (
    input.stok === null ||
    input.stok === undefined ||
    input.kapasitasPerHari === null ||
    input.kapasitasPerHari === undefined
  ) {
    return {
      verdict: "TIDAK_BISA_DINILAI",
      totalKebutuhanUnit: null,
      kebutuhanPerHari: null,
      reasons: [
        `Stok atau kapasitas produksi harian untuk ${input.productName} belum terisi di database.`,
      ],
      alternatives: ["Lengkapi data stok dan kapasitas harian pada katalog produk."],
    };
  }

  if (
    input.kuota === null ||
    input.kuota === undefined ||
    input.periodeHari === null ||
    input.periodeHari === undefined ||
    input.periodeHari <= 0
  ) {
    return {
      verdict: "TIDAK_BISA_DINILAI",
      totalKebutuhanUnit: null,
      kebutuhanPerHari: null,
      reasons: ["Kuota voucher atau periode hari campaign belum ditentukan."],
      alternatives: ["Tanyakan kuota dan durasi campaign ke Marketer sebelum mengunci rencana."],
    };
  }

  const totalKebutuhanUnit = input.kuota * unitPerVoucher;
  const kebutuhanPerHari = totalKebutuhanUnit / input.periodeHari;
  const reasons: string[] = [];
  const alternatives: string[] = [];
  let verdict: GuardrailVerdict = "LOLOS";

  if (totalKebutuhanUnit > input.stok) {
    verdict = "DITOLAK";
    reasons.push(
      `Kebutuhan promo ${totalKebutuhanUnit} unit (${input.kuota} x ${unitPerVoucher}) melebihi stok tersedia (${input.stok} unit).`
    );
    const maxQuota = Math.floor(input.stok / unitPerVoucher);
    alternatives.push(`Kurangi kuota promo maksimal menjadi ${maxQuota} voucher.`);
  }

  if (kebutuhanPerHari > input.kapasitasPerHari) {
    verdict = "DITOLAK";
    reasons.push(
      `Kebutuhan produksi ${kebutuhanPerHari.toFixed(1)} unit/hari melebihi kapasitas harian (${input.kapasitasPerHari} unit/hari).`
    );
    const minDays = Math.ceil(totalKebutuhanUnit / input.kapasitasPerHari);
    alternatives.push(`Perpanjang periode promo minimal menjadi ${minDays} hari atau turunkan kuota harian.`);
  }

  if (verdict === "LOLOS") {
    reasons.push(
      `Kebutuhan ${totalKebutuhanUnit} unit (${kebutuhanPerHari.toFixed(1)} unit/hari) aman terhadap stok ${input.stok} dan kapasitas ${input.kapasitasPerHari}/hari.`
    );
  }

  return {
    verdict,
    totalKebutuhanUnit,
    kebutuhanPerHari,
    reasons,
    alternatives,
  };
}
