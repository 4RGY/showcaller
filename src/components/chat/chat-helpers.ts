import type {
  CampaignRecord,
  CampaignStatus,
  ConversationRecord,
  MessageRecord,
} from "@/lib/types";

export type RoomSectionKey = "active" | "ideation" | "archive";

export interface RoomItemView {
  conversation: ConversationRecord;
  campaign: CampaignRecord | undefined;
  status: CampaignStatus;
  statusLabel: string;
  statusTone: "ok" | "warn" | "neutral";
  section: RoomSectionKey;
  lastMessagePreview: string;
  lastSenderName: string | null;
  messageCount: number;
}

export interface RoomSectionGroup {
  key: RoomSectionKey;
  title: string;
  items: RoomItemView[];
}

const CAMPAIGN_STATUS_META: Record<
  CampaignStatus,
  { label: string; section: RoomSectionKey; tone: "ok" | "warn" | "neutral" }
> = {
  BERJALAN: { label: "Berjalan", section: "active", tone: "ok" },
  PRODUKSI: { label: "Produksi", section: "active", tone: "ok" },
  REVIEW_RENCANA: { label: "Review Rencana", section: "active", tone: "warn" },
  DRAFT_BRIEF: { label: "Draft Brief", section: "ideation", tone: "neutral" },
  PERLU_KLARIFIKASI: { label: "Perlu Klarifikasi", section: "ideation", tone: "warn" },
  PERENCANAAN: { label: "Perencanaan", section: "ideation", tone: "neutral" },
  EVALUASI: { label: "Evaluasi", section: "archive", tone: "neutral" },
  SELESAI: { label: "Selesai", section: "archive", tone: "ok" },
  DIPAUSE: { label: "Dijeda", section: "archive", tone: "warn" },
  DIBATALKAN: { label: "Dibatalkan", section: "archive", tone: "neutral" },
};

const SECTION_TITLES: Record<RoomSectionKey, string> = {
  active: "Sedang Berjalan",
  ideation: "Ideasi & Draft",
  archive: "Evaluasi & Arsip",
};

const SECTION_ORDER: RoomSectionKey[] = ["active", "ideation", "archive"];

export function getCampaignStatusMeta(status: CampaignStatus | undefined) {
  if (!status) {
    return CAMPAIGN_STATUS_META.DRAFT_BRIEF;
  }
  return CAMPAIGN_STATUS_META[status] ?? CAMPAIGN_STATUS_META.DRAFT_BRIEF;
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
  if (!cleaned) return "SC";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function formatHitlStatus(status: string): string {
  switch (status) {
    case "WAITING_CLARIFICATION":
      return "Menunggu Klarifikasi";
    case "WAITING_APPROVAL":
      return "Menunggu Approval";
    case "BLOCKED_BY_GUARDRAIL":
      return "Ditahan Guardrail";
    case "NONE":
      return "Selesai";
    default:
      return status;
  }
}

export function formatClockWib(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm} WIB`;
}

export function groupConversationsBySection(
  conversations: ConversationRecord[],
  campaigns: CampaignRecord[],
  messages: MessageRecord[],
  query: string
): RoomSectionGroup[] {
  const campaignById = new Map<string, CampaignRecord>();
  for (const camp of campaigns) {
    campaignById.set(camp.id, camp);
  }

  const messagesByConv = new Map<string, MessageRecord[]>();
  for (const msg of messages) {
    const arr = messagesByConv.get(msg.conversationId);
    if (arr) {
      arr.push(msg);
    } else {
      messagesByConv.set(msg.conversationId, [msg]);
    }
  }

  const normalizedQuery = query.trim().toLowerCase();
  const buckets: Record<RoomSectionKey, RoomItemView[]> = {
    active: [],
    ideation: [],
    archive: [],
  };

  for (const conv of conversations) {
    const camp = conv.campaignId ? campaignById.get(conv.campaignId) : undefined;
    const status: CampaignStatus = camp?.status ?? "DRAFT_BRIEF";
    const meta = getCampaignStatusMeta(status);
    const convMsgs = messagesByConv.get(conv.id) ?? [];
    const lastMsg = convMsgs[convMsgs.length - 1];
    const rawPreview = lastMsg ? lastMsg.body.replace(/\s+/g, " ").trim() : "";
    const lastMessagePreview = rawPreview || "Belum ada pesan di room ini";

    if (normalizedQuery) {
      const haystack = `${conv.title} ${meta.label} ${lastMessagePreview}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        continue;
      }
    }

    buckets[meta.section].push({
      conversation: conv,
      campaign: camp,
      status,
      statusLabel: meta.label,
      statusTone: meta.tone,
      section: meta.section,
      lastMessagePreview,
      lastSenderName: lastMsg ? lastMsg.senderName : null,
      messageCount: convMsgs.length,
    });
  }

  return SECTION_ORDER.filter((key) => buckets[key].length > 0).map((key) => ({
    key,
    title: SECTION_TITLES[key],
    items: buckets[key],
  }));
}
