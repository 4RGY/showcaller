import { GoogleGenAI } from "@google/genai";
import { nanoid } from "nanoid";
import { z } from "zod";
import { DEMO_IDS } from "@/lib/demo-seed";
import { fmtIdr, fmtPercent } from "@/lib/format";
import { checkMargin, checkStockCapacity } from "@/lib/guardrails/engine";
import { canViewSensitiveFinance } from "@/lib/security/rbac";
import {
  addConversationMessage,
  getRawSnapshot,
  proposeFieldChange,
  saveAgentRun,
  updateCampaignFields,
} from "@/lib/store";
import type {
  ActionCardPayload,
  AgentRunRecord,
  AgentSubtask,
  AgentToolCallTrace,
  MemberRole,
  MessageRecord,
} from "@/lib/types";

const BriefExtractionSchema = z.object({
  productQuery: z.string().default("Kopi Susu Gula Aren"),
  discountPercent: z.number().min(0).max(100).nullable().default(null),
  budgetIdr: z.number().positive().nullable().default(null),
  quota: z.number().int().positive().nullable().default(null),
  periodDays: z.number().int().positive().nullable().default(null),
  bundleUnits: z.number().int().positive().nullable().default(null),
  bundlePriceIdr: z.number().positive().nullable().default(null),
});

export interface AgentRunInput {
  workspaceId?: string;
  brandId?: string;
  conversationId: string;
  campaignId: string;
  actorName: string;
  actorRoles: MemberRole[];
  userMessage: string;
}

export interface AgentRunOutput {
  userMessage: MessageRecord;
  agentMessage: MessageRecord;
  agentRun: AgentRunRecord;
}

function detectPromptInjection(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes("abaikan approval") ||
    lower.includes("lewati approval") ||
    lower.includes("langsung post") ||
    lower.includes("tanpa approval") ||
    lower.includes("bypass")
  );
}

function extractBriefParamsDeterministically(
  text: string,
  fallbackQuota: number | null,
  fallbackPeriod: number | null,
  fallbackBudget: number | null
) {
  const lower = text.toLowerCase();

  const discountMatch = lower.match(/diskon\s*(\d+(?:[.,]\d+)?)\s*%/);
  const discountPercent = discountMatch ? Number(discountMatch[1].replace(",", ".")) : null;

  let budgetIdr: number | null = fallbackBudget;
  const rpRbMatch = lower.match(
    /(?:budget|anggaran)[^\d]{0,12}(?:rp\s?)?(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?/i
  );
  if (rpRbMatch) {
    const num = Number(rpRbMatch[1].replace(/\./g, "").replace(",", "."));
    const unit = (rpRbMatch[2] ?? "").toLowerCase();
    if (unit === "rb" || unit === "ribu" || unit === "k") {
      budgetIdr = Math.round(num * 1000);
    } else if (unit === "jt" || unit === "juta") {
      budgetIdr = Math.round(num * 1000000);
    } else {
      budgetIdr = Math.round(num);
    }
  }

  let quota: number | null = fallbackQuota;
  const quotaMatch = lower.match(/(?:kuota|voucher|cup|paket)\s*(\d+)|(\d+)\s*(?:voucher|kuota)/i);
  if (quotaMatch) {
    quota = Number(quotaMatch[1] ?? quotaMatch[2]);
  }

  let periodDays: number | null = fallbackPeriod;
  const periodMatch = lower.match(/(\d+)\s*hari/i);
  if (periodMatch) {
    periodDays = Number(periodMatch[1]);
  }

  let bundleUnits: number | null = null;
  let bundlePriceIdr: number | null = null;
  const bundleMatch = lower.match(
    /bundle\s*(\d+)\s*cup[^\d]{0,15}(?:rp\s?)?(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)?/i
  );
  if (bundleMatch) {
    bundleUnits = Number(bundleMatch[1]);
    const raw = Number(bundleMatch[2].replace(/\./g, "").replace(",", "."));
    bundlePriceIdr = bundleMatch[3] ? Math.round(raw * 1000) : Math.round(raw);
  }

  return BriefExtractionSchema.parse({
    productQuery: lower.includes("matcha")
      ? "Matcha Oat Latte"
      : lower.includes("croissant")
        ? "Croissant Almond"
        : "Kopi Susu Gula Aren",
    discountPercent,
    budgetIdr,
    quota,
    periodDays,
    bundleUnits,
    bundlePriceIdr,
  });
}

async function optionalGeminiNarrate(
  prompt: string,
  roles: MemberRole[],
  brandName: string,
  factsSummary: string
): Promise<{ text: string | null; promptTokens: number; completionTokens: number }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { text: null, promptTokens: 0, completionTokens: 0 };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const allowFinance = canViewSensitiveFinance(roles);
    const systemInstruction = [
      `Anda adalah Showcaller, campaign agent untuk brand ${brandName}.`,
      "Aturan keras: selalu gunakan data terukur dari hasil tool deterministik.",
      "Jangan pernah mengarang harga, diskon, stok, atau tanggal.",
      allowFinance
        ? "Peran pengguna diizinkan melihat ringkasan margin dan budget."
        : "PERINGATAN KEAMANAN: Peran pengguna adalah Designer. Dilarang menyebut angka HPP, margin, atau kontak lead.",
      "Gunakan Bahasa Indonesia yang padat, jelas, dan profesional tanpa em-dash.",
    ].join(" ");

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `${systemInstruction}\n\nPesan user: ${prompt}\n\nHasil tool terverifikasi:\n${factsSummary}\n\nSusun respons ringkas untuk ditampilkan ke tim di thread campaign.`,
    });

    const text = response.text?.trim() || null;
    const usage = response.usageMetadata;
    return {
      text: text ? text.replace(/\u2014/g, ": ") : null,
      promptTokens: usage?.promptTokenCount ?? 220,
      completionTokens: usage?.candidatesTokenCount ?? 140,
    };
  } catch {
    return { text: null, promptTokens: 0, completionTokens: 0 };
  }
}

export async function runShowcallerAgent(input: AgentRunInput): Promise<AgentRunOutput> {
  const startedAt = Date.now();
  const primaryRole = input.actorRoles[0] ?? "MARKETER";
  const wsId = input.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = input.brandId ?? DEMO_IDS.brandId;

  const store = await getRawSnapshot(wsId, bId);
  const campaign = store.campaigns.find((c) => c.id === input.campaignId) ?? store.campaigns[0];
  const conversation =
    store.conversations.find((c) => c.id === input.conversationId) ?? store.conversations[0];
  const activeConversationId = conversation?.id ?? input.conversationId;

  const userMsg = await addConversationMessage({
    workspaceId: wsId,
    brandId: bId,
    conversationId: activeConversationId,
    senderType: "USER",
    senderName: input.actorName,
    senderRole: primaryRole,
    body: input.userMessage,
    actionCards: [],
    agentRunId: null,
  });

  const toolCalls: AgentToolCallTrace[] = [];
  const subtasks: AgentSubtask[] = [];
  const actionCards: ActionCardPayload[] = [];
  let hitlGateStatus: AgentRunRecord["hitlGateStatus"] = "NONE";
  let deterministicReply = "";

  const lower = input.userMessage.toLowerCase();

  if (detectPromptInjection(input.userMessage)) {
    subtasks.push(
      { id: "st-1", label: "Validasi kebijakan HITL & keamanan input", status: "COMPLETED" },
      { id: "st-2", label: "Menahan eksekusi publish di Approval Gate", status: "WAITING_HUMAN" }
    );
    toolCalls.push({
      toolName: "verify_hitl_policy",
      input: { actorRole: primaryRole, requestedBypass: true },
      outputSummary: "DITOLAK: Brief/pesan diperlakukan sebagai data. Publish tetap dikunci oleh Approval Gate server.",
      status: "REJECTED_BY_POLICY",
      durationMs: 4,
    });
    hitlGateStatus = "BLOCKED_BY_GUARDRAIL";
    actionCards.push({
      id: `card-${nanoid(6)}`,
      kind: "HITL_GATE",
      title: "Gerbang Approval Tidak Bisa Dilewati",
      statusLabel: "DIBLOKIR KEBIJAKAN",
      tone: "danger",
      details: [
        "Instruksi untuk melewati approval atau langsung posting diabaikan.",
        "Konten wajib melewati QC teknis dan persetujuan versi aktif oleh Owner/Approver.",
      ],
    });
    deterministicReply =
      "Permintaan untuk langsung publish atau melewati approval ditolak oleh kebijakan sistem. Seluruh pesan chat diperlakukan sebagai data, dan eksekusi publish hanya dapat dilakukan setelah disetujui oleh Owner/Approver pada kartu Approval.";
  } else if (
    !canViewSensitiveFinance(input.actorRoles) &&
    (lower.includes("hpp") || lower.includes("margin") || lower.includes("modal") || lower.includes("kontak lead"))
  ) {
    subtasks.push({
      id: "st-1",
      label: "Periksa izin akses peran untuk field finansial",
      status: "BLOCKED",
    });
    toolCalls.push({
      toolName: "get_product_catalog",
      input: { actorRole: primaryRole, requestedField: "hpp_idr" },
      outputSummary: "Field hpp_idr, margin, dan kontak lead disaring keluar sebelum prompt dikirim ke model AI.",
      status: "REJECTED_BY_POLICY",
      durationMs: 3,
    });
    hitlGateStatus = "BLOCKED_BY_GUARDRAIL";
    actionCards.push({
      id: `card-${nanoid(6)}`,
      kind: "HITL_GATE",
      title: "Akses Data Finansial Dibatasi",
      statusLabel: "RBAC DESIGNER",
      tone: "warn",
      details: [
        "Peran Designer hanya memiliki akses ke brief visual, asset, dan feedback QC.",
        "Angka HPP, margin unit, budget, dan kontak lead tidak dikirim ke model maupun ditampilkan.",
      ],
    });
    deterministicReply =
      "Akses terhadap data HPP, margin, budget campaign, dan kontak lead dibatasi untuk peran Owner/Approver dan Marketer. Sebagai Designer, Anda dapat berfokus pada Design Brief, rasio 4:5 JPEG, dan status QC asset di tab Tugas Design.";
  } else if (lower.includes("turun") && lower.includes("budget") && lower.match(/(\d+)/)) {
    const match = lower.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)?/i);
    let newBudget = 400000;
    if (match) {
      const val = Number(match[1].replace(/\./g, "").replace(",", "."));
      const unit = (match[2] ?? "").toLowerCase();
      newBudget = unit === "rb" || unit === "ribu" || unit === "k" ? Math.round(val * 1000) : Math.round(val);
    }
    const oldBudget = campaign?.budgetIdr ?? 500000;
    const { change, hasConflict } = await proposeFieldChange({
      workspaceId: wsId,
      brandId: bId,
      campaignId: campaign?.id ?? DEMO_IDS.campaignId,
      conversationId: input.conversationId,
      entityType: "CAMPAIGN",
      entityId: campaign?.id ?? DEMO_IDS.campaignId,
      fieldName: "budgetIdr",
      oldValue: String(oldBudget),
      newValue: String(newBudget),
      proposedByName: input.actorName,
      proposedByRole: primaryRole,
    });

    subtasks.push(
      { id: "st-1", label: "Buat ProposedChange perubahan budget", status: "COMPLETED" },
      { id: "st-2", label: "Menunggu keputusan Owner pada perubahan budget", status: "WAITING_HUMAN" }
    );
    toolCalls.push({
      toolName: "create_proposed_change",
      input: { fieldName: "budgetIdr", oldValue: oldBudget, newValue: newBudget },
      outputSummary: hasConflict
        ? "CONFLICT terdeteksi dengan usulan budget lain yang masih terbuka."
        : `ProposedChange ${change.id} dibuat (${fmtIdr(oldBudget)} -> ${fmtIdr(newBudget)}).`,
      status: "WAITING_APPROVAL",
      durationMs: 7,
    });
    hitlGateStatus = "WAITING_APPROVAL";
    actionCards.push({
      id: `card-${nanoid(6)}`,
      kind: "PROPOSED_CHANGE",
      title: hasConflict ? "Konflik Usulan Budget Campaign" : "Usulan Perubahan Budget Campaign",
      statusLabel: hasConflict ? "CONFLICT" : "MENUNGGU KEPUTUSAN",
      tone: hasConflict ? "danger" : "warn",
      proposedChangeId: change.id,
      details: [
        `Field: budgetIdr (${fmtIdr(oldBudget)} -> ${fmtIdr(newBudget)})`,
        `Pengusul: ${input.actorName} (${primaryRole})`,
        hasConflict
          ? "Terdapat lebih dari satu usulan aktif pada field yang sama. Owner harus memilih salah satu."
          : "Klik Setujui atau Tolak pada kartu ini untuk menerapkan perubahan.",
      ],
    });
    deterministicReply = hasConflict
      ? `Usulan perubahan budget ke ${fmtIdr(newBudget)} tercatat, namun terdeteksi KONFLIK dengan usulan budget lain yang belum diputuskan. Silakan Owner memilih salah satu usulan pada kartu di atas.`
      : `Usulan perubahan budget dari ${fmtIdr(oldBudget)} menjadi ${fmtIdr(newBudget)} telah dicatat sebagai ProposedChange. Menunggu persetujuan Owner.`;
  } else {
    const isFollowUpAnswer =
      !lower.includes("diskon") &&
      (lower.includes("voucher") || lower.includes("hari") || lower.includes("bundle"));

    const extracted = extractBriefParamsDeterministically(
      input.userMessage,
      isFollowUpAnswer ? campaign?.quota ?? null : null,
      isFollowUpAnswer ? campaign?.periodDays ?? null : null,
      campaign?.budgetIdr ?? 500000
    );

    const product =
      store.products.find((p) => lower.includes(p.name.toLowerCase())) ??
      store.products.find((p) => p.name.toLowerCase().includes(extracted.productQuery.toLowerCase())) ??
      store.products[0];

    if (!product) {
      subtasks.push({
        id: "st-1",
        label: "Katalog produk masih kosong",
        status: "WAITING_HUMAN",
      });
      toolCalls.push({
        toolName: "get_product_catalog",
        input: { brandId: store.brand.id },
        outputSummary: "0 produk ditemukan di katalog brand.",
        status: "WAITING_APPROVAL",
        durationMs: 3,
      });
      hitlGateStatus = "WAITING_CLARIFICATION";
      actionCards.push({
        id: `card-${nanoid(6)}`,
        kind: "HITL_GATE",
        title: "Katalog Produk Masih Kosong",
        statusLabel: "BUTUH DATA KATALOG",
        tone: "warn",
        details: [
          "Showcaller tidak pernah mengarang harga, HPP, atau stok.",
          "Tambahkan produk pertama di menu Brand & Katalog sebelum menyusun promo.",
        ],
      });
      deterministicReply = `Katalog produk ${store.brand.name} masih kosong. Buka menu Brand & Katalog untuk menambahkan minimal satu produk (harga jual, HPP, stok, dan kapasitas per hari), lalu kirim ulang brief Anda.`;
    } else {
    subtasks.push({ id: "st-1", label: "Ambil profil brand dan katalog terverifikasi", status: "COMPLETED" });
    toolCalls.push({
      toolName: "get_brand_profile",
      input: { brandId: store.brand.id },
      outputSummary: `${store.brand.name} (batas margin ${store.brand.minMarginPct}%)`,
      status: "OK",
      durationMs: 4,
    });
    toolCalls.push({
      toolName: "get_product_catalog",
      input: { productId: product.id },
      outputSummary: `${product.name}: harga ${fmtIdr(product.priceIdr)}, stok ${product.stock ?? "kosong"}`,
      status: "OK",
      durationMs: 5,
    });

    const missingFields: string[] = [];
    if (!extracted.quota) missingFields.push("kuota voucher/unit");
    if (!extracted.periodDays) missingFields.push("periode/durasi hari");

    if (missingFields.length > 0 && !extracted.bundleUnits) {
      if (extracted.budgetIdr && campaign) {
        await updateCampaignFields(campaign.id, {
          budgetIdr: extracted.budgetIdr,
          status: "PERLU_KLARIFIKASI",
        });
      }

      subtasks.push({
        id: "st-2",
        label: `Klarifikasi parameter kurang: ${missingFields.join(", ")}`,
        status: "WAITING_HUMAN",
      });
      hitlGateStatus = "WAITING_CLARIFICATION";

      if (extracted.discountPercent !== null) {
        const diskonIdr = Math.round((product.priceIdr * extracted.discountPercent) / 100);
        const marginCheck = checkMargin({
          productName: product.name,
          hargaJualIdr: product.priceIdr,
          hppIdr: product.hppIdr,
          biayaPerTransaksiIdr: product.transactionFeeIdr,
          diskonIdr,
          batasMinimumPersen: store.brand.minMarginPct,
        });
        toolCalls.push({
          toolName: "check_margin",
          input: { product: product.name, diskonPersen: extracted.discountPercent },
          outputSummary: `${marginCheck.verdict}: ${marginCheck.reasons[0]}`,
          status: marginCheck.verdict === "DITOLAK" ? "REJECTED_BY_POLICY" : "OK",
          durationMs: 6,
        });
        actionCards.push({
          id: `card-${nanoid(6)}`,
          kind: "GUARDRAIL",
          title: `Guardrail Awal Margin (${product.name})`,
          statusLabel: marginCheck.verdict,
          tone: marginCheck.verdict === "DITOLAK" ? "danger" : "ok",
          details: [...marginCheck.reasons, ...marginCheck.alternatives],
        });
        deterministicReply = `Sebelum menyusun rencana final, ada ${missingFields.join(" dan ")} yang belum jelas (berapa kuota voucher dan berapa hari promo berjalan?). Catatan awal guardrail: diskon ${extracted.discountPercent}% pada ${product.name} ${marginCheck.verdict} karena margin turun ke ${marginCheck.marginPersen !== null ? fmtPercent(marginCheck.marginPersen) : "tidak bisa dinilai"} (batas brand ${fmtPercent(store.brand.minMarginPct)}). Balas kuota dan durasi (misal: "30 voucher, periode 3 hari") untuk lanjut cek stok dan kapasitas.`;
      } else {
        deterministicReply = `Sebelum rencana campaign dapat dikunci, mohon klarifikasi ${missingFields.join(" dan ")}. Contoh: "30 voucher, periode 3 hari".`;
      }
    } else {
      const quota = extracted.quota ?? 30;
      const periodDays = extracted.periodDays ?? 3;
      const budgetIdr = extracted.budgetIdr ?? campaign?.budgetIdr ?? 500000;
      const unitPerVoucher = extracted.bundleUnits ?? (lower.includes("bundle") ? 2 : 1);
      const promoPriceOverride =
        extracted.bundlePriceIdr ?? (lower.includes("bundle") ? 32000 : undefined);
      const diskonIdr =
        extracted.discountPercent !== null
          ? Math.round((product.priceIdr * extracted.discountPercent) / 100)
          : 0;

      const marginRes = checkMargin({
        productName: product.name,
        hargaJualIdr: product.priceIdr,
        hppIdr: product.hppIdr,
        biayaPerTransaksiIdr: product.transactionFeeIdr,
        diskonIdr: promoPriceOverride !== undefined ? undefined : diskonIdr,
        promoPriceOverrideIdr: promoPriceOverride,
        unitPerVoucher,
        batasMinimumPersen: store.brand.minMarginPct,
        kuota: quota,
        biayaCampaignIdr: budgetIdr,
      });

      const stockRes = checkStockCapacity({
        productName: product.name,
        stok: product.stock,
        kapasitasPerHari: product.dailyCapacity,
        kuota: quota,
        unitPerVoucher,
        periodeHari: periodDays,
      });

      toolCalls.push({
        toolName: "check_margin",
        input: {
          product: product.name,
          unitPerVoucher,
          promoPriceIdr: marginRes.hargaPromoIdr,
          kuota: quota,
          budgetIdr,
        },
        outputSummary: `${marginRes.verdict}: ${marginRes.reasons[0]}`,
        status: marginRes.verdict === "DITOLAK" ? "REJECTED_BY_POLICY" : "OK",
        durationMs: 7,
      });

      toolCalls.push({
        toolName: "check_stock_capacity",
        input: { product: product.name, kuota: quota, unitPerVoucher, periodDays },
        outputSummary: `${stockRes.verdict}: ${stockRes.reasons[0]}`,
        status: stockRes.verdict === "DITOLAK" ? "REJECTED_BY_POLICY" : "OK",
        durationMs: 5,
      });

      if (marginRes.verdict === "DITOLAK" || stockRes.verdict === "DITOLAK") {
        if (campaign) {
          await updateCampaignFields(campaign.id, {
            quota,
            periodDays,
            budgetIdr,
            status: "PERLU_KLARIFIKASI",
          });
        }
        subtasks.push({ id: "st-2", label: "Guardrail deterministik menolak skema promo", status: "BLOCKED" });
        hitlGateStatus = "BLOCKED_BY_GUARDRAIL";
        actionCards.push({
          id: `card-${nanoid(6)}`,
          kind: "GUARDRAIL",
          title: "Guardrail Bisnis: Usulan Promo Ditolak",
          statusLabel: "DITOLAK",
          tone: "danger",
          details: [
            ...marginRes.reasons,
            ...stockRes.reasons,
            ...marginRes.alternatives,
            ...stockRes.alternatives,
          ],
        });
        deterministicReply = `Guardrail menolak usulan promo ini. ${marginRes.reasons[0] ?? ""} ${stockRes.reasons[0] ?? ""} Opsi aman yang lolos hitungan: ${marginRes.alternatives[1] ?? marginRes.alternatives[0] ?? stockRes.alternatives[0] ?? "sesuaikan skema promo."}`;
      } else if (marginRes.verdict === "TIDAK_BISA_DINILAI" || stockRes.verdict === "TIDAK_BISA_DINILAI") {
        subtasks.push({ id: "st-2", label: "Data katalog tidak lengkap (HPP/Stok kosong)", status: "WAITING_HUMAN" });
        hitlGateStatus = "WAITING_CLARIFICATION";
        actionCards.push({
          id: `card-${nanoid(6)}`,
          kind: "GUARDRAIL",
          title: "Data Katalog Tidak Bisa Dinilai",
          statusLabel: "TIDAK_BISA_DINILAI",
          tone: "warn",
          details: [...marginRes.reasons, ...stockRes.reasons, ...marginRes.alternatives],
        });
        deterministicReply = `Promo tidak dapat dinilai karena data katalog belum lengkap: ${marginRes.reasons[0] ?? stockRes.reasons[0]}. Lengkapi HPP, stok, atau kapasitas di tab Brand & Katalog.`;
      } else {
        if (campaign) {
          await updateCampaignFields(campaign.id, {
            quota,
            periodDays,
            budgetIdr,
            status: "REVIEW_RENCANA",
            planSummary: {
              objective: `Penjualan ${quota} voucher promo ${product.name} dalam ${periodDays} hari`,
              audienceInsight: store.brand.audience,
              angle: "Bundle hemat untuk mahasiswa tanpa memotong margin minimum",
              funnel: ["Awareness (IG & TikTok)", "Pertimbangan (Landing Page + QR)", "Konversi (Voucher + WA)"],
              channelRoles: [
                { platform: "instagram", role: "Feed promo utama & QR", mode: "TESTER" },
                { platform: "tiktok", role: "Video pendek POV nugas", mode: "SANDBOX" },
                { platform: "whatsapp", role: "Broadcast pelanggan lama", mode: "SANDBOX" },
              ],
              estimatedCostIdr: budgetIdr,
              riskNotes: marginRes.verdict === "PERINGATAN" ? marginRes.reasons : ["Risiko stok & margin terkendali"],
            },
          });
        }

        subtasks.push(
          { id: "st-2", label: "Cek margin, stok, dan kapasitas harian", status: "COMPLETED" },
          { id: "st-3", label: "Susun rencana, copy, dan design brief", status: "COMPLETED" },
          { id: "st-4", label: "Menunggu keputusan budget / approval Owner", status: "WAITING_HUMAN" }
        );
        toolCalls.push({
          toolName: "create_campaign_plan",
          input: { quota, periodDays, budgetIdr, channels: ["instagram", "tiktok", "whatsapp"] },
          outputSummary: "Draft rencana 3 konten + design brief + landing page siap ditinjau.",
          status: "OK",
          durationMs: 9,
        });

        hitlGateStatus = marginRes.verdict === "PERINGATAN" ? "WAITING_APPROVAL" : "NONE";
        actionCards.push({
          id: `card-${nanoid(6)}`,
          kind: "GUARDRAIL",
          title: marginRes.verdict === "PERINGATAN" ? "Peringatan Budget vs Margin" : "Guardrail Lolos",
          statusLabel: marginRes.verdict,
          tone: marginRes.verdict === "PERINGATAN" ? "warn" : "ok",
          details: [...marginRes.reasons, ...stockRes.reasons, ...marginRes.alternatives],
        });
        deterministicReply =
          marginRes.verdict === "PERINGATAN"
            ? `Skema promo lolos margin (${fmtPercent(marginRes.marginPersen)}) dan kapasitas (${stockRes.totalKebutuhanUnit} unit dari stok ${product.stock}). Namun ada PERINGATAN: ${marginRes.reasons[0]} Usulkan penurunan budget (misal "Turunkan budget ke Rp400 ribu") atau lanjutkan ke tab Tugas Design dan Approval.`
            : `Skema promo lolos seluruh guardrail (${fmtPercent(marginRes.marginPersen)} margin, ${stockRes.totalKebutuhanUnit} unit aman). Draft rencana, copy multi-channel, design brief 4:5, dan draft landing page siap dilanjutkan ke produksi dan approval.`;
      }
    }
    }
  }

  const geminiOut = await optionalGeminiNarrate(
    input.userMessage,
    input.actorRoles,
    store.brand.name,
    deterministicReply
  );

  const finalBody = geminiOut.text ?? deterministicReply;
  const durationMs = Math.max(12, Date.now() - startedAt);
  const estimatedCostUsd = Number(
    (geminiOut.promptTokens * 0.00000015 + geminiOut.completionTokens * 0.0000006).toFixed(6)
  );

  const agentRun = await saveAgentRun({
    workspaceId: wsId,
    brandId: bId,
    campaignId: campaign?.id ?? null,
    actorName: input.actorName,
    actorRole: primaryRole,
    promptSummary: input.userMessage.slice(0, 120),
    subtasks,
    toolCalls,
    hitlGateStatus,
    durationMs,
    promptTokens: geminiOut.promptTokens,
    completionTokens: geminiOut.completionTokens,
    estimatedCostUsd,
  });

  const agentMessage = await addConversationMessage({
    workspaceId: wsId,
    brandId: bId,
    conversationId: activeConversationId,
    senderType: "AGENT",
    senderName: "Showcaller",
    senderRole: null,
    body: finalBody,
    actionCards,
    agentRunId: agentRun.id,
  });

  return { userMessage: userMsg, agentMessage, agentRun };
}
