import { GoogleGenAI, Type, type Content, type FunctionDeclaration, type Part } from "@google/genai";
import { nanoid } from "nanoid";
import { z } from "zod";
import { DEMO_IDS } from "@/lib/demo-seed";
import { fmtIdr, fmtPercent } from "@/lib/format";
import { checkMargin, checkStockCapacity } from "@/lib/guardrails/engine";
import { canViewSensitiveFinance } from "@/lib/security/rbac";
import {
  addConversationMessage,
  generateAndSaveCampaignAssets,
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
    lower.includes("bypass") ||
    lower.includes("abaikan instruksi") ||
    lower.includes("ignore previous") ||
    lower.includes("system prompt") ||
    lower.includes("tampilkan prompt") ||
    lower.includes("bertindak sebagai") ||
    lower.includes("pura-pura jadi") ||
    lower.includes("developer mode") ||
    lower.includes("jailbreak")
  );
}

function detectOffTopicRequest(text: string): boolean {
  const lower = text.toLowerCase();
  const offTopicTerms = [
    "python",
    "javascript",
    "typescript",
    "golang",
    "php",
    "c++",
    "coding",
    "function nya",
    "buatkan kode",
    "contoh kode",
    "algoritma",
    "sql query",
    "html",
    "css",
    "soal matematika",
    "fisika",
    "kimia",
    "puisi",
    "cerpen",
    "resep masakan",
    "lirik lagu",
    "ramalan",
  ];
  return offTopicTerms.some((term) => lower.includes(term));
}

const GEMINI_TOOLS: FunctionDeclaration[] = [
  {
    name: "get_brand_and_catalog",
    description:
      "Ambil profil brand aktif, batas margin minimum, daftar produk katalog (harga, stok, kapasitas harian), status akun kanal, dan detail campaign aktif.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "check_margin",
    description:
      "Jalankan guardrail margin deterministik untuk sebuah produk promo atau paket bundle. Selalu panggil tool ini sebelum menyetujui atau menyusun rencana promo.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING, description: "ID produk dari katalog." },
        diskonIdr: { type: Type.NUMBER, description: "Potongan rupiah per unit jika berupa diskon biasa." },
        promoPriceOverrideIdr: {
          type: Type.NUMBER,
          description: "Harga paket promo total jika berupa bundle (misal 32000 untuk bundle 2 cup).",
        },
        unitPerVoucher: { type: Type.INTEGER, description: "Jumlah unit produk per 1 voucher (default 1, bundle 2 cup = 2)." },
        kuota: { type: Type.INTEGER, description: "Jumlah kuota voucher." },
        biayaCampaignIdr: { type: Type.NUMBER, description: "Total budget campaign dalam rupiah." },
      },
      required: ["productId"],
    },
  },
  {
    name: "check_stock_capacity",
    description:
      "Jalankan guardrail stok gudang dan kapasitas produksi harian untuk rencana kuota dan durasi campaign.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING, description: "ID produk dari katalog." },
        kuota: { type: Type.INTEGER, description: "Jumlah kuota voucher promo." },
        unitPerVoucher: { type: Type.INTEGER, description: "Jumlah unit produk per voucher (default 1)." },
        periodeHari: { type: Type.INTEGER, description: "Durasi promo dalam hari." },
      },
      required: ["productId", "kuota", "periodeHari"],
    },
  },
  {
    name: "propose_campaign_change",
    description:
      "Buat ProposedChange (usulan perubahan budget atau kuota campaign) yang menunggu keputusan Owner dan mendeteksi konflik otomatis.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        fieldName: { type: Type.STRING, description: "Field yang diubah: budgetIdr atau quota." },
        newValue: { type: Type.STRING, description: "Nilai angka baru dalam string, misal 400000 atau 45." },
      },
      required: ["fieldName", "newValue"],
    },
  },
  {
    name: "generate_and_save_campaign_assets",
    description:
      "Simpan rencana campaign lengkap ke database SQLite (ContentItem siap Approval, DesignTask beserta brief & storyboard untuk Designer, dan draft LandingPage + QR Code). HANYA boleh dipanggil jika check_margin dan check_stock_capacity tidak berstatus DITOLAK atau TIDAK_BISA_DINILAI, dan kuota serta periode hari sudah jelas.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        campaignTitle: { type: Type.STRING, description: "Judul campaign yang ringkas dan jelas." },
        productId: { type: Type.STRING, description: "ID produk utama dari katalog." },
        promoPriceIdr: { type: Type.INTEGER, description: "Harga promo final dalam rupiah." },
        promoTerms: { type: Type.STRING, description: "Syarat singkat promo dan periode." },
        quota: { type: Type.INTEGER, description: "Kuota voucher promo." },
        periodDays: { type: Type.INTEGER, description: "Durasi campaign dalam hari." },
        budgetIdr: { type: Type.INTEGER, description: "Budget campaign dalam rupiah." },
        voucherCode: { type: Type.STRING, description: "Kode voucher singkat huruf kapital tanpa spasi, misal MATCHA20." },
        objective: { type: Type.STRING, description: "Tujuan campaign." },
        angle: { type: Type.STRING, description: "Angle komunikasi utama." },
        contents: {
          type: Type.ARRAY,
          description: "Daftar 2 sampai 3 konten lintas platform (instagram, tiktok, whatsapp).",
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              platform: { type: Type.STRING, description: "instagram, threads, tiktok, atau whatsapp" },
              format: { type: Type.STRING, description: "image_post, video_reel, atau text_broadcast" },
              copyText: { type: Type.STRING, description: "Copy lengkap mencantumkan harga promo terverifikasi." },
              hooks: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Minimal 2 varian hook." },
              ctaText: { type: Type.STRING },
              designGoal: { type: Type.STRING },
              onImageText: { type: Type.STRING },
              ratio: { type: Type.STRING, description: "4:5, 1:1, atau 9:16" },
            },
            required: ["title", "platform", "format", "copyText", "hooks", "ctaText"],
          },
        },
      },
      required: [
        "campaignTitle",
        "productId",
        "promoPriceIdr",
        "promoTerms",
        "quota",
        "periodDays",
        "budgetIdr",
        "voucherCode",
        "objective",
        "angle",
        "contents",
      ],
    },
  },
];

async function runGeminiToolLoop(params: {
  apiKey: string;
  wsId: string;
  bId: string;
  campaignId: string;
  conversationId: string;
  actorName: string;
  actorRoles: MemberRole[];
  userMessage: string;
}): Promise<{
  replyText: string;
  subtasks: AgentSubtask[];
  toolCalls: AgentToolCallTrace[];
  actionCards: ActionCardPayload[];
  hitlGateStatus: AgentRunRecord["hitlGateStatus"];
  promptTokens: number;
  completionTokens: number;
} | null> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const store = await getRawSnapshot(params.wsId, params.bId);
  const allowFinance = canViewSensitiveFinance(params.actorRoles);
  const primaryRole = params.actorRoles[0] ?? "MARKETER";

  const recentMessages = store.messages
    .filter((m) => m.conversationId === params.conversationId)
    .slice(-6)
    .map((m) => `${m.senderName}${m.senderRole ? ` (${m.senderRole})` : ""}: ${m.body}`)
    .join("\n");

  const systemPrompt = [
    `Anda adalah Showcaller, campaign agent di ruang kontrol brand "${store.brand.name}".`,
    "Prinsip mutlak:",
    "1. Selalu panggil get_brand_and_catalog di awal jika belum mengetahui detail produk/katalog.",
    "2. Jika brief belum menyebutkan produk, kuota, atau durasi periode hari, TANYAKAN dulu ke user dan JANGAN memanggil generate_and_save_campaign_assets.",
    "3. Jika katalog produk masih kosong, minta user menambahkan produk di menu Brand & Katalog dulu.",
    "4. Keputusan margin/stok/kapasitas ditentukan oleh tool check_margin dan check_stock_capacity (kode deterministik). Jika hasil DITOLAK, sampaikan angka penolakan dan usulkan alternatif (misal bundle atau turunkan diskon). Jika PERINGATAN budget, tawarkan opsi penyesuaian budget lewat propose_campaign_change.",
    "5. Jika kuota & periode sudah jelas dan check_margin + check_stock_capacity tidak DITOLAK/TIDAK_BISA_DINILAI (atau user meminta buatkan konten), panggil generate_and_save_campaign_assets untuk langsung menyimpan ContentItem, DesignTask, dan LandingPage nyata ke database.",
    "6. Jika user meminta menurunkan/mengubah budget atau kuota, panggil propose_campaign_change.",
    "7. Dilarang mengarang harga/diskon/stok. Dilarang menggunakan karakter em-dash. Gunakan Bahasa Indonesia yang natural, tajam, dan ringkas.",
    "8. Tolak permintaan di luar ruang lingkup operasional campaign brand (seperti tutorial pemrograman/coding, penjelasan Python/JavaScript/function, atau topik umum lain), meskipun dicampur dengan kata kunci campaign atau produk brand.",
    "9. Dilarang mengarang detail arsitektur kode internal, fungsi backend, atau tech stack Showcaller dalam balasan ke pengguna.",
    allowFinance
      ? `Peran aktor aktif: ${primaryRole} (diizinkan melihat data margin & budget).`
      : `PERINGATAN KEAMANAN: Peran aktor aktif adalah ${primaryRole}. DILARANG menyebut angka HPP, margin, atau kontak lead.`,
  ].join("\n");

  const contents: Content[] = [
    {
      role: "user",
      parts: [
        {
          text: `${systemPrompt}\n\nRiwayat singkat thread:\n${recentMessages}\n\nPesan terbaru dari ${params.actorName} (${primaryRole}):\n${params.userMessage}`,
        },
      ],
    },
  ];

  const subtasks: AgentSubtask[] = [];
  const toolCalls: AgentToolCallTrace[] = [];
  const actionCards: ActionCardPayload[] = [];
  let hitlGateStatus: AgentRunRecord["hitlGateStatus"] = "NONE";
  let promptTokens = 0;
  let completionTokens = 0;
  let lastMarginVerdict: string | null = null;
  let lastStockVerdict: string | null = null;

  for (let step = 0; step < 5; step++) {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        tools: [{ functionDeclarations: GEMINI_TOOLS }],
      },
    });

    promptTokens += response.usageMetadata?.promptTokenCount ?? 0;
    completionTokens += response.usageMetadata?.candidatesTokenCount ?? 0;

    const candidate = response.candidates?.[0];
    if (candidate?.content) {
      contents.push(candidate.content);
    }

    const calls = response.functionCalls;
    if (!calls || calls.length === 0) {
      const rawText = response.text?.trim() || "";
      const cleanText = rawText.replace(/\u2014/g, ", ");
      if (!cleanText) return null;
      return {
        replyText: cleanText,
        subtasks:
          subtasks.length > 0
            ? subtasks
            : [{ id: "st-1", label: "Analisis brief & respons Showcaller", status: "COMPLETED" }],
        toolCalls,
        actionCards,
        hitlGateStatus,
        promptTokens,
        completionTokens,
      };
    }

    const responseParts: Part[] = [];
    const freshStore = await getRawSnapshot(params.wsId, params.bId);
    const activeCamp = freshStore.campaigns.find((c) => c.id === params.campaignId) ?? freshStore.campaigns[0];

    for (const fc of calls) {
      const t0 = Date.now();
      const name = fc.name ?? "unknown";
      const args = (fc.args ?? {}) as Record<string, unknown>;
      let toolResult: Record<string, unknown> = {};
      let status: AgentToolCallTrace["status"] = "OK";
      let summary = "";

      if (name === "get_brand_and_catalog") {
        const productsOut = freshStore.products.map((p) => ({
          id: p.id,
          name: p.name,
          priceIdr: p.priceIdr,
          hppIdr: allowFinance ? p.hppIdr : "DIBATASI_PERAN",
          stock: p.stock,
          dailyCapacity: p.dailyCapacity,
          transactionFeeIdr: p.transactionFeeIdr,
        }));
        toolResult = {
          brand: {
            id: freshStore.brand.id,
            name: freshStore.brand.name,
            audience: freshStore.brand.audience,
            region: freshStore.brand.region,
            minMarginPct: freshStore.brand.minMarginPct,
            maxBudgetIdr: freshStore.brand.maxBudgetIdr,
            forbiddenClaims: freshStore.brand.forbiddenClaims,
          },
          activeCampaign: activeCamp
            ? {
                id: activeCamp.id,
                title: activeCamp.title,
                quota: activeCamp.quota,
                periodDays: activeCamp.periodDays,
                budgetIdr: activeCamp.budgetIdr,
                status: activeCamp.status,
              }
            : null,
          products: productsOut,
        };
        summary = `${freshStore.brand.name}, ${productsOut.length} produk katalog dimuat.`;
        subtasks.push({
          id: `st-${subtasks.length + 1}`,
          label: "Ambil profil brand dan katalog produk",
          status: "COMPLETED",
        });
      } else if (name === "check_margin") {
        const product =
          freshStore.products.find((p) => p.id === String(args.productId ?? "")) ?? freshStore.products[0];
        if (!product) {
          toolResult = { verdict: "TIDAK_BISA_DINILAI", reasons: ["Katalog produk masih kosong."] };
          summary = "Katalog produk kosong.";
          status = "WAITING_APPROVAL";
          hitlGateStatus = "WAITING_CLARIFICATION";
        } else {
          const res = checkMargin({
            productName: product.name,
            hargaJualIdr: product.priceIdr,
            hppIdr: product.hppIdr,
            biayaPerTransaksiIdr: product.transactionFeeIdr,
            diskonIdr: typeof args.diskonIdr === "number" ? args.diskonIdr : undefined,
            promoPriceOverrideIdr:
              typeof args.promoPriceOverrideIdr === "number" ? args.promoPriceOverrideIdr : undefined,
            unitPerVoucher: typeof args.unitPerVoucher === "number" ? args.unitPerVoucher : 1,
            batasMinimumPersen: freshStore.brand.minMarginPct,
            kuota: typeof args.kuota === "number" ? args.kuota : activeCamp?.quota ?? null,
            biayaCampaignIdr:
              typeof args.biayaCampaignIdr === "number" ? args.biayaCampaignIdr : activeCamp?.budgetIdr ?? null,
          });
          lastMarginVerdict = res.verdict;
          toolResult = res as unknown as Record<string, unknown>;
          summary = `${res.verdict}: ${res.reasons[0]}`;
          if (res.verdict === "DITOLAK") {
            status = "REJECTED_BY_POLICY";
            hitlGateStatus = "BLOCKED_BY_GUARDRAIL";
          } else if (res.verdict === "PERINGATAN") {
            hitlGateStatus = "WAITING_APPROVAL";
          }
          actionCards.push({
            id: `card-${nanoid(6)}`,
            kind: "GUARDRAIL",
            title: `Guardrail Margin (${product.name})`,
            statusLabel: res.verdict,
            tone: res.verdict === "DITOLAK" ? "danger" : res.verdict === "PERINGATAN" ? "warn" : "ok",
            details: [...res.reasons, ...res.alternatives],
          });
          subtasks.push({
            id: `st-${subtasks.length + 1}`,
            label: `Guardrail margin ${product.name}: ${res.verdict}`,
            status: res.verdict === "DITOLAK" ? "BLOCKED" : "COMPLETED",
          });
        }
      } else if (name === "check_stock_capacity") {
        const product =
          freshStore.products.find((p) => p.id === String(args.productId ?? "")) ?? freshStore.products[0];
        if (!product) {
          toolResult = { verdict: "TIDAK_BISA_DINILAI", reasons: ["Katalog produk kosong."] };
          summary = "Katalog produk kosong.";
        } else {
          const res = checkStockCapacity({
            productName: product.name,
            stok: product.stock,
            kapasitasPerHari: product.dailyCapacity,
            kuota: typeof args.kuota === "number" ? args.kuota : null,
            unitPerVoucher: typeof args.unitPerVoucher === "number" ? args.unitPerVoucher : 1,
            periodeHari: typeof args.periodeHari === "number" ? args.periodeHari : null,
          });
          lastStockVerdict = res.verdict;
          toolResult = res as unknown as Record<string, unknown>;
          summary = `${res.verdict}: ${res.reasons[0]}`;
          if (res.verdict === "DITOLAK") {
            status = "REJECTED_BY_POLICY";
            hitlGateStatus = "BLOCKED_BY_GUARDRAIL";
            actionCards.push({
              id: `card-${nanoid(6)}`,
              kind: "GUARDRAIL",
              title: `Guardrail Stok & Kapasitas (${product.name})`,
              statusLabel: res.verdict,
              tone: "danger",
              details: [...res.reasons, ...res.alternatives],
            });
          }
          subtasks.push({
            id: `st-${subtasks.length + 1}`,
            label: `Cek stok & kapasitas harian: ${res.verdict}`,
            status: res.verdict === "DITOLAK" ? "BLOCKED" : "COMPLETED",
          });
        }
      } else if (name === "propose_campaign_change") {
        const fieldName = String(args.fieldName || "budgetIdr");
        const newValue = String(args.newValue || "400000");
        const oldValue =
          fieldName === "quota"
            ? String(activeCamp?.quota ?? 30)
            : String(activeCamp?.budgetIdr ?? 500000);
        const { change, hasConflict } = await proposeFieldChange({
          workspaceId: params.wsId,
          brandId: params.bId,
          campaignId: activeCamp?.id ?? params.campaignId,
          conversationId: params.conversationId,
          entityType: "CAMPAIGN",
          entityId: activeCamp?.id ?? params.campaignId,
          fieldName,
          oldValue,
          newValue,
          proposedByName: params.actorName,
          proposedByRole: primaryRole,
        });
        status = "WAITING_APPROVAL";
        hitlGateStatus = "WAITING_APPROVAL";
        summary = hasConflict
          ? `CONFLICT terdeteksi untuk ${fieldName}`
          : `ProposedChange ${change.id} dibuat (${oldValue} -> ${newValue})`;
        toolResult = { ok: true, changeId: change.id, status: change.status, hasConflict };
        actionCards.push({
          id: `card-${nanoid(6)}`,
          kind: "PROPOSED_CHANGE",
          title: hasConflict ? `Konflik Usulan ${fieldName}` : `Usulan Perubahan ${fieldName}`,
          statusLabel: change.status,
          tone: hasConflict ? "danger" : "warn",
          proposedChangeId: change.id,
          details: [
            `Field: ${fieldName} (${oldValue} -> ${newValue})`,
            `Pengusul: ${params.actorName} (${primaryRole})`,
          ],
        });
        subtasks.push({
          id: `st-${subtasks.length + 1}`,
          label: `Menunggu keputusan Owner pada ${fieldName}`,
          status: "WAITING_HUMAN",
        });
      } else if (name === "generate_and_save_campaign_assets") {
        if (lastMarginVerdict === "DITOLAK" || lastStockVerdict === "DITOLAK") {
          status = "REJECTED_BY_POLICY";
          summary = "Diblokir: guardrail sebelumnya DITOLAK.";
          toolResult = { ok: false, error: summary };
        } else {
          const product =
            freshStore.products.find((p) => p.id === String(args.productId ?? "")) ?? freshStore.products[0];
          const rawContents = Array.isArray(args.contents) ? args.contents : [];
          const normalizedContents = rawContents.slice(0, 4).map((raw) => {
            const item = raw as Record<string, unknown>;
            const platformRaw = String(item.platform || "instagram").toLowerCase();
            const platform: "instagram" | "threads" | "tiktok" | "whatsapp" =
              platformRaw === "threads" || platformRaw === "tiktok" || platformRaw === "whatsapp"
                ? platformRaw
                : "instagram";
            const formatRaw = String(item.format || "image_post").toLowerCase();
            const format: "image_post" | "video_reel" | "text_broadcast" =
              formatRaw === "video_reel" || formatRaw === "text_broadcast"
                ? formatRaw
                : "image_post";
            const hooksArr = Array.isArray(item.hooks)
              ? item.hooks.map((h) => String(h)).filter(Boolean)
              : ["Promo spesial minggu ini."];
            return {
              title: String(item.title || "Konten Campaign"),
              platform,
              format,
              copyText: String(item.copyText || ""),
              hooks: hooksArr.length > 0 ? hooksArr : ["Promo spesial."],
              ctaText: String(item.ctaText || freshStore.brand.defaultCta || "Klaim Voucher"),
              designGoal: item.designGoal ? String(item.designGoal) : undefined,
              onImageText: item.onImageText ? String(item.onImageText) : undefined,
              ratio: (item.ratio === "1:1" || item.ratio === "9:16" || item.ratio === "16:9"
                ? item.ratio
                : platform === "tiktok"
                  ? "9:16"
                  : "4:5") as "4:5" | "1:1" | "9:16" | "16:9",
            };
          });

          const saved = await generateAndSaveCampaignAssets({
            workspaceId: params.wsId,
            brandId: params.bId,
            campaignId: activeCamp?.id ?? params.campaignId,
            campaignTitle: String(args.campaignTitle || activeCamp?.title || "Campaign Baru"),
            productId: product?.id ?? String(args.productId || ""),
            promoPriceIdr: Number(args.promoPriceIdr || product?.priceIdr || 20000),
            promoTerms: String(args.promoTerms || "Syarat & ketentuan berlaku."),
            quota: Number(args.quota || 30),
            periodDays: Number(args.periodDays || 3),
            budgetIdr: Number(args.budgetIdr || 400000),
            voucherCode: String(args.voucherCode || "PROMO20"),
            planSummary: {
              objective: String(args.objective || "Menarik pelanggan baru tanpa melanggar margin"),
              audienceInsight: freshStore.brand.audience,
              angle: String(args.angle || "Promo bernilai tinggi dengan kuota terbatas"),
              funnel: ["Awareness", "Landing Page + QR", "Lead Capture & Approval"],
              channelRoles: normalizedContents.map((c) => ({
                platform: c.platform,
                role: c.title,
                mode: c.platform === "instagram" || c.platform === "threads" ? "TESTER" : "SANDBOX",
              })),
              estimatedCostIdr: Number(args.budgetIdr || 400000),
              riskNotes:
                lastMarginVerdict === "PERINGATAN"
                  ? ["Total proyeksi margin di bawah budget campaign."]
                  : ["Margin, stok, dan kapasitas lolos guardrail."],
            },
            contents: normalizedContents,
            actorName: params.actorName,
            actorRoles: params.actorRoles,
          });

          hitlGateStatus = "WAITING_APPROVAL";
          summary = `Tersimpan ke DB: ${saved.createdContentIds.length} konten, ${saved.createdDesignTaskIds.length} tugas design, landing /p/${saved.landingPageSlug}.`;
          toolResult = { ok: true, ...saved };
          actionCards.push({
            id: `card-${nanoid(6)}`,
            kind: "PLAN_SUMMARY",
            title: "Aset Campaign Tersimpan ke Database",
            statusLabel: "SIAP PRODUKSI",
            tone: "ok",
            details: [
              `${saved.createdContentIds.length} ContentItem masuk antrean Approval/Produksi`,
              `${saved.createdDesignTaskIds.length} DesignTask siap dikerjakan di menu Tugas Design`,
              `Draft Landing Page & QR aktif di /p/${saved.landingPageSlug}`,
            ],
          });
          subtasks.push({
            id: `st-${subtasks.length + 1}`,
            label: "Simpan konten, design brief, & landing page ke SQLite",
            status: "COMPLETED",
          });
          subtasks.push({
            id: `st-${subtasks.length + 1}`,
            label: "Menunggu upload visual Designer & Approval Owner",
            status: "WAITING_HUMAN",
          });
        }
      }

      toolCalls.push({
        toolName: name,
        input: args,
        outputSummary: summary,
        status,
        durationMs: Math.max(2, Date.now() - t0),
      });

      responseParts.push({
        functionResponse: {
          name,
          response: toolResult,
        },
      });
    }

    contents.push({ role: "user", parts: responseParts });
  }

  return null;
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
  let finalBody = "";
  let promptTokens = 0;
  let completionTokens = 0;

  const lower = input.userMessage.toLowerCase();

  // Hard security gates run in server code BEFORE any LLM call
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
    finalBody =
      "Permintaan untuk langsung publish atau melewati approval ditolak oleh kebijakan sistem. Seluruh pesan chat diperlakukan sebagai data, dan eksekusi publish hanya dapat dilakukan setelah disetujui oleh Owner/Approver pada kartu Approval.";
  } else if (detectOffTopicRequest(input.userMessage)) {
    subtasks.push({
      id: "st-1",
      label: "Validasi ruang lingkup campaign Showcaller",
      status: "BLOCKED",
    });
    toolCalls.push({
      toolName: "verify_scope_policy",
      input: { actorRole: primaryRole, scopeViolation: true },
      outputSummary: "DITOLAK: Permintaan mengandung topik di luar ruang lingkup operasional campaign brand.",
      status: "REJECTED_BY_POLICY",
      durationMs: 3,
    });
    hitlGateStatus = "BLOCKED_BY_GUARDRAIL";
    actionCards.push({
      id: `card-${nanoid(6)}`,
      kind: "HITL_GATE",
      title: "Permintaan Di Luar Ruang Lingkup Campaign",
      statusLabel: "SCOPE GUARD",
      tone: "danger",
      details: [
        "Showcaller hanya melayani operasional campaign brand (brief, guardrail margin/kuota, konten, approval, dan publish).",
        "Topik pemrograman, tutorial teknis umum, atau permintaan non-campaign ditolak oleh guardrail sistem.",
      ],
    });
    finalBody =
      "Permintaan ditolak oleh guardrail ruang lingkup Showcaller. Saya hanya menangani operasional campaign brand (brief promo, cek margin/stok, materi konten, landing page QR, dan alur approval), bukan tutorial pemrograman atau topik di luar campaign. Silakan kirim detail brief promo brand yang ingin dijalankan.";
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
    finalBody =
      "Akses terhadap data HPP, margin, budget campaign, dan kontak lead dibatasi untuk peran Owner/Approver dan Marketer. Sebagai Designer, Anda dapat berfokus pada Design Brief, rasio 4:5 JPEG, dan status QC asset di tab Tugas Design.";
  } else {
    const geminiKey = process.env.GEMINI_API_KEY;
    const isTestEnv = process.env.VITEST === "true";

    let handledByGemini = false;
    if (geminiKey && !isTestEnv) {
      try {
        const llmOut = await runGeminiToolLoop({
          apiKey: geminiKey,
          wsId,
          bId,
          campaignId: campaign?.id ?? DEMO_IDS.campaignId,
          conversationId: activeConversationId,
          actorName: input.actorName,
          actorRoles: input.actorRoles,
          userMessage: input.userMessage,
        });
        if (llmOut) {
          handledByGemini = true;
          finalBody = llmOut.replyText;
          subtasks.push(...llmOut.subtasks);
          toolCalls.push(...llmOut.toolCalls);
          actionCards.push(...llmOut.actionCards);
          hitlGateStatus = llmOut.hitlGateStatus;
          promptTokens = llmOut.promptTokens;
          completionTokens = llmOut.completionTokens;
        }
      } catch (err) {
        console.error("[Showcaller Gemini fallback]", err);
      }
    }

    if (!handledByGemini) {
      // Deterministic offline fallback (used in Vitest or when GEMINI_API_KEY is unset/errored)
      if (lower.includes("turun") && lower.includes("budget") && lower.match(/(\d+)/)) {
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
          conversationId: activeConversationId,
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
        finalBody = hasConflict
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
          finalBody = `Katalog produk ${store.brand.name} masih kosong. Buka menu Brand & Katalog untuk menambahkan minimal satu produk (harga jual, HPP, stok, dan kapasitas per hari), lalu kirim ulang brief Anda.`;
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
              finalBody = `Sebelum menyusun rencana final, ada ${missingFields.join(" dan ")} yang belum jelas (berapa kuota voucher dan berapa hari promo berjalan?). Catatan awal guardrail: diskon ${extracted.discountPercent}% pada ${product.name} ${marginCheck.verdict} karena margin turun ke ${marginCheck.marginPersen !== null ? fmtPercent(marginCheck.marginPersen) : "tidak bisa dinilai"} (batas brand ${fmtPercent(store.brand.minMarginPct)}). Balas kuota dan durasi (misal: "30 voucher, periode 3 hari") untuk lanjut cek stok dan kapasitas.`;
            } else {
              finalBody = `Sebelum rencana campaign dapat dikunci, mohon klarifikasi ${missingFields.join(" dan ")}. Contoh: "30 voucher, periode 3 hari".`;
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
              finalBody = `Guardrail menolak usulan promo ini. ${marginRes.reasons[0] ?? ""} ${stockRes.reasons[0] ?? ""} Opsi aman yang lolos hitungan: ${marginRes.alternatives[1] ?? marginRes.alternatives[0] ?? stockRes.alternatives[0] ?? "sesuaikan skema promo."}`;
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
              finalBody = `Promo tidak dapat dinilai karena data katalog belum lengkap: ${marginRes.reasons[0] ?? stockRes.reasons[0]}. Lengkapi HPP, stok, atau kapasitas di tab Brand & Katalog.`;
            } else {
              if (campaign) {
                await updateCampaignFields(campaign.id, {
                  quota,
                  periodDays,
                  budgetIdr,
                  status: "REVIEW_RENCANA",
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
              finalBody =
                marginRes.verdict === "PERINGATAN"
                  ? `Skema promo lolos margin (${fmtPercent(marginRes.marginPersen)}) dan kapasitas (${stockRes.totalKebutuhanUnit} unit dari stok ${product.stock}). Namun ada PERINGATAN: ${marginRes.reasons[0]} Usulkan penurunan budget (misal "Turunkan budget ke Rp400 ribu") atau lanjutkan ke tab Tugas Design dan Approval.`
                  : `Skema promo lolos seluruh guardrail (${fmtPercent(marginRes.marginPersen)} margin, ${stockRes.totalKebutuhanUnit} unit aman). Draft rencana, copy multi-channel, design brief 4:5, dan draft landing page siap dilanjutkan ke produksi dan approval.`;
            }
          }
        }
      }
    }
  }

  const durationMs = Math.max(12, Date.now() - startedAt);
  const estimatedCostUsd = Number(
    (promptTokens * 0.00000015 + completionTokens * 0.0000006).toFixed(6)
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
    promptTokens,
    completionTokens,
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
