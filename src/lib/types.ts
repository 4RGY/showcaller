export type MemberRole = "ADMIN" | "MARKETER" | "DESIGNER" | "APPROVER";

export type DemoPersonaKey = "OWNER" | "MARKETER" | "DESIGNER";

export type IntegrationMode = "LIVE" | "TESTER" | "SANDBOX" | "UNCONNECTED";

export type CampaignStatus =
  | "DRAFT_BRIEF"
  | "PERLU_KLARIFIKASI"
  | "PERENCANAAN"
  | "REVIEW_RENCANA"
  | "PRODUKSI"
  | "BERJALAN"
  | "EVALUASI"
  | "SELESAI"
  | "DIBATALKAN"
  | "DIPAUSE";

export type ContentStatus =
  | "DRAFT"
  | "MENUNGGU_DESIGN"
  | "QC"
  | "PERLU_REVISI"
  | "MENUNGGU_APPROVAL"
  | "TERJADWAL"
  | "PUBLISHING"
  | "TAYANG"
  | "SANDBOX"
  | "DITOLAK"
  | "DITUNDA"
  | "GAGAL"
  | "TIDAK_PASTI";

export type ApprovalDecision =
  | "APPROVED"
  | "REJECTED"
  | "REVISION_REQUESTED"
  | "DEFERRED"
  | "INVALIDATED";

export type ProposedChangeStatus = "PENDING" | "CONFLICT" | "APPROVED" | "REJECTED";

export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
}

export interface MembershipRecord {
  id: string;
  workspaceId: string;
  userId: string;
  userName: string;
  userEmail: string;
  roles: MemberRole[];
  status: "ACTIVE" | "REVOKED";
  createdAt: string;
}

export interface BrandRecord {
  id: string;
  workspaceId: string;
  name: string;
  category: string;
  description: string;
  audience: string;
  region: string;
  tone: string;
  language: string;
  defaultCta: string;
  defaultLink: string;
  forbiddenClaims: string[];
  minMarginPct: number;
  maxBudgetIdr: number;
  quietHours: string;
  createdAt: string;
}

export interface ProductRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  name: string;
  priceIdr: number;
  hppIdr: number | null;
  stock: number | null;
  dailyCapacity: number | null;
  transactionFeeIdr: number;
  photoUrl: string | null;
  description: string;
  promoTerms: string;
  isActive: boolean;
  createdAt: string;
}

export interface AssetRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  name: string;
  fileUrl: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  durationSec: number | null;
  tags: string[];
  ugcConsentNote: string | null;
  uploadedBy: string;
  createdAt: string;
}

export interface ConnectedAccountRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  platform: "instagram" | "threads" | "tiktok" | "whatsapp";
  accountHandle: string;
  mode: IntegrationMode;
  accessScope: string;
  isConnected: boolean;
  createdAt: string;
}

export interface CampaignPlanSummary {
  objective: string;
  audienceInsight: string;
  angle: string;
  funnel: string[];
  channelRoles: Array<{ platform: string; role: string; mode: IntegrationMode }>;
  estimatedCostIdr: number;
  riskNotes: string[];
}

export interface CampaignRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  title: string;
  briefText: string;
  goal: string;
  periodDays: number | null;
  startDate: string | null;
  endDate: string | null;
  budgetIdr: number | null;
  quota: number | null;
  audience: string;
  region: string;
  channels: string[];
  status: CampaignStatus;
  planSummary: CampaignPlanSummary | null;
  createdBy: string;
  createdAt: string;
}

export interface QcCheckResult {
  passed: boolean;
  issues: string[];
  checkedAt: string;
}

export interface ClaimCheckResult {
  passed: boolean;
  flags: string[];
  checkedAt: string;
}

export interface ContentItemRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  title: string;
  platform: "instagram" | "threads" | "tiktok" | "whatsapp";
  format: "image_post" | "video_reel" | "text_broadcast";
  copyText: string;
  hooks: string[];
  ctaText: string;
  targetAccountId: string | null;
  scheduledAt: string | null;
  landingPageId: string | null;
  maxBudgetIdr: number;
  assetId: string | null;
  assetVersion: number;
  version: number;
  versionHash: string;
  status: ContentStatus;
  qcResult: QcCheckResult | null;
  claimResult: ClaimCheckResult | null;
  createdAt: string;
}

export interface DesignTaskRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  contentItemId: string;
  assignedToName: string;
  brief: {
    goal: string;
    keyMessage: string;
    onImageText: string;
    sourceAssetNote: string;
    ratio: string;
    formatHint: string;
    forbiddenClaims: string[];
  };
  storyboard: Array<{ scene: number; visual: string; audio: string; durationSec: number }> | null;
  targetRatio: string;
  targetPlatform: string;
  currentVersion: number;
  revisionNotes: string | null;
  status: ContentStatus;
  deadline: string | null;
  createdAt: string;
}

export interface ApprovalRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  contentItemId: string;
  contentVersion: number;
  versionHash: string;
  decision: ApprovalDecision;
  decidedByName: string;
  decidedByRole: MemberRole;
  reason: string | null;
  createdAt: string;
}

export interface PublishAttemptRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  contentItemId: string;
  contentVersion: number;
  targetAccountId: string | null;
  idempotencyKey: string;
  mode: IntegrationMode;
  status: ContentStatus;
  platformPostId: string | null;
  platformPostUrl: string | null;
  rawResponse: Record<string, unknown> | null;
  errorMessage: string | null;
  attemptedAt: string;
}

export interface LandingPageRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  slug: string;
  title: string;
  productId: string;
  promoPriceIdr: number;
  promoTerms: string;
  quota: number;
  voucherCode: string;
  whatsappNumber: string;
  utmSource: string;
  utmCampaign: string;
  qrSvg: string | null;
  isPublished: boolean;
  clickCount: number;
  createdAt: string;
}

export interface LeadRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  landingPageId: string;
  name: string;
  contact: string;
  productInterest: string;
  utmSource: string;
  utmContent: string;
  consentContacted: boolean;
  createdAt: string;
}

export interface MetricSnapshotRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  platform: string;
  snapshotDate: string;
  impressions: number | null;
  clicks: number | null;
  leadsCount: number | null;
  spendIdr: number | null;
  simulated: boolean;
  notes: string | null;
  createdAt: string;
}

export interface InsightRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  facts: string[];
  hypotheses: string[];
  recommendedAction: string;
  simulated: boolean;
  createdAt: string;
}

export interface AgentSubtask {
  id: string;
  label: string;
  status: "COMPLETED" | "WAITING_HUMAN" | "BLOCKED";
}

export interface AgentToolCallTrace {
  toolName: string;
  input: Record<string, unknown>;
  outputSummary: string;
  status: "OK" | "REJECTED_BY_POLICY" | "WAITING_APPROVAL" | "ERROR";
  durationMs: number;
}

export interface AgentRunRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string | null;
  actorName: string;
  actorRole: MemberRole;
  promptSummary: string;
  subtasks: AgentSubtask[];
  toolCalls: AgentToolCallTrace[];
  hitlGateStatus: "NONE" | "WAITING_CLARIFICATION" | "WAITING_APPROVAL" | "BLOCKED_BY_GUARDRAIL";
  durationMs: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  createdAt: string;
}

export interface ActionCardPayload {
  id: string;
  kind: "GUARDRAIL" | "PROPOSED_CHANGE" | "PLAN_SUMMARY" | "HITL_GATE" | "DESIGN_BRIEF";
  title: string;
  statusLabel: string;
  tone: "ok" | "warn" | "danger" | "neutral";
  details: string[];
  proposedChangeId?: string;
}

export interface ConversationRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string | null;
  title: string;
  createdAt: string;
}

export interface MessageRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  conversationId: string;
  senderType: "USER" | "AGENT" | "SYSTEM";
  senderName: string;
  senderRole: MemberRole | null;
  body: string;
  actionCards: ActionCardPayload[];
  agentRunId: string | null;
  createdAt: string;
}

export interface ProposedChangeRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  campaignId: string;
  conversationId: string;
  entityType: "CAMPAIGN" | "CONTENT_ITEM";
  entityId: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  proposedByName: string;
  proposedByRole: MemberRole;
  status: ProposedChangeStatus;
  resolvedByName: string | null;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  workspaceId: string;
  brandId: string;
  actorName: string;
  actorRole: MemberRole;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  workspace: WorkspaceRecord;
  brand: BrandRecord;
  memberships: MembershipRecord[];
  products: ProductRecord[];
  assets: AssetRecord[];
  connectedAccounts: ConnectedAccountRecord[];
  campaigns: CampaignRecord[];
  contentItems: ContentItemRecord[];
  designTasks: DesignTaskRecord[];
  approvals: ApprovalRecord[];
  publishAttempts: PublishAttemptRecord[];
  landingPages: LandingPageRecord[];
  leads: LeadRecord[];
  metricSnapshots: MetricSnapshotRecord[];
  insights: InsightRecord[];
  agentRuns: AgentRunRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  proposedChanges: ProposedChangeRecord[];
  auditLogs: AuditLogRecord[];
}
