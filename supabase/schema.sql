-- Showcaller PostgreSQL Schema (21 P0 Entities)
-- Isolated by workspace_id and brand_id across all tenant tables.

DO $$ BEGIN
  CREATE TYPE member_role AS ENUM ('ADMIN', 'MARKETER', 'DESIGNER', 'APPROVER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE integration_mode AS ENUM ('LIVE', 'TESTER', 'SANDBOX', 'UNCONNECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE campaign_status AS ENUM (
    'DRAFT_BRIEF', 'PERLU_KLARIFIKASI', 'PERENCANAAN', 'REVIEW_RENCANA',
    'PRODUKSI', 'BERJALAN', 'EVALUASI', 'SELESAI', 'DIBATALKAN', 'DIPAUSE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE content_status AS ENUM (
    'DRAFT', 'MENUNGGU_DESIGN', 'QC', 'PERLU_REVISI', 'MENUNGGU_APPROVAL',
    'TERJADWAL', 'PUBLISHING', 'TAYANG', 'SANDBOX', 'DITOLAK', 'DITUNDA',
    'GAGAL', 'TIDAK_PASTI'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE approval_decision AS ENUM (
    'APPROVED', 'REJECTED', 'REVISION_REQUESTED', 'DEFERRED', 'INVALIDATED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE proposed_change_status AS ENUM ('PENDING', 'CONFLICT', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. User
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Workspace
CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Membership
CREATE TABLE IF NOT EXISTS public.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  roles member_role[] NOT NULL,
  invited_email text,
  status text NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Brand
CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  audience text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  tone text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'id',
  default_cta text NOT NULL DEFAULT '',
  default_link text NOT NULL DEFAULT '',
  forbidden_claims text[] NOT NULL DEFAULT '{}',
  min_margin_pct numeric(5,2) NOT NULL DEFAULT 30.00,
  max_budget_idr integer NOT NULL DEFAULT 500000,
  quiet_hours text NOT NULL DEFAULT '21:00-08:00',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Product
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  name text NOT NULL,
  price_idr integer NOT NULL,
  hpp_idr integer,
  stock integer,
  daily_capacity integer,
  transaction_fee_idr integer NOT NULL DEFAULT 0,
  photo_url text,
  description text NOT NULL DEFAULT '',
  promo_terms text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Asset
CREATE TABLE IF NOT EXISTS public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  name text NOT NULL,
  file_url text NOT NULL,
  mime_type text NOT NULL,
  width integer,
  height integer,
  size_bytes integer NOT NULL,
  duration_sec numeric(8,2),
  tags text[] NOT NULL DEFAULT '{}',
  ugc_consent_note text,
  uploaded_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. ConnectedAccount
CREATE TABLE IF NOT EXISTS public.connected_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  platform text NOT NULL,
  account_handle text NOT NULL,
  mode integration_mode NOT NULL DEFAULT 'SANDBOX',
  access_scope text NOT NULL DEFAULT '',
  encrypted_token text,
  is_connected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Campaign
CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  title text NOT NULL,
  brief_text text NOT NULL,
  goal text NOT NULL DEFAULT '',
  period_days integer,
  start_date date,
  end_date date,
  budget_idr integer,
  quota integer,
  audience text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  channels text[] NOT NULL DEFAULT '{}',
  status campaign_status NOT NULL DEFAULT 'DRAFT_BRIEF',
  plan_json jsonb,
  created_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. ContentItem (versioned)
CREATE TABLE IF NOT EXISTS public.content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  title text NOT NULL,
  platform text NOT NULL,
  format text NOT NULL,
  copy_text text NOT NULL DEFAULT '',
  hooks text[] NOT NULL DEFAULT '{}',
  cta_text text NOT NULL DEFAULT '',
  target_account_id uuid REFERENCES public.connected_accounts(id),
  scheduled_at timestamptz,
  landing_page_id uuid,
  max_budget_idr integer NOT NULL DEFAULT 0,
  asset_id uuid REFERENCES public.assets(id),
  asset_version integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  version_hash text NOT NULL,
  status content_status NOT NULL DEFAULT 'DRAFT',
  qc_result jsonb,
  claim_result jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. DesignTask
CREATE TABLE IF NOT EXISTS public.design_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES public.users(id),
  brief_json jsonb NOT NULL,
  storyboard_json jsonb,
  target_ratio text NOT NULL DEFAULT '4:5',
  target_platform text NOT NULL DEFAULT 'instagram',
  current_version integer NOT NULL DEFAULT 0,
  revision_notes text,
  status content_status NOT NULL DEFAULT 'MENUNGGU_DESIGN',
  deadline timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Approval (version-bound)
CREATE TABLE IF NOT EXISTS public.approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  content_version integer NOT NULL,
  version_hash text NOT NULL,
  decision approval_decision NOT NULL,
  decided_by uuid NOT NULL REFERENCES public.users(id),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. PublishAttempt (idempotent)
CREATE TABLE IF NOT EXISTS public.publish_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  content_version integer NOT NULL,
  target_account_id uuid REFERENCES public.connected_accounts(id),
  idempotency_key text NOT NULL UNIQUE,
  mode integration_mode NOT NULL,
  status content_status NOT NULL,
  platform_post_id text,
  platform_post_url text,
  raw_response jsonb,
  error_message text,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

-- 13. LandingPage
CREATE TABLE IF NOT EXISTS public.landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  product_id uuid REFERENCES public.products(id),
  promo_price_idr integer NOT NULL,
  promo_terms text NOT NULL DEFAULT '',
  quota integer NOT NULL DEFAULT 0,
  voucher_code text NOT NULL,
  whatsapp_number text NOT NULL DEFAULT '',
  utm_source text NOT NULL DEFAULT 'showcaller',
  utm_campaign text NOT NULL,
  qr_svg text,
  is_published boolean NOT NULL DEFAULT false,
  click_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. Lead
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  landing_page_id uuid NOT NULL REFERENCES public.landing_pages(id) ON DELETE CASCADE,
  name text NOT NULL,
  contact text NOT NULL,
  product_interest text NOT NULL,
  utm_source text NOT NULL DEFAULT '',
  utm_content text NOT NULL DEFAULT '',
  consent_contacted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 15. MetricSnapshot
CREATE TABLE IF NOT EXISTS public.metric_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  platform text NOT NULL,
  snapshot_date date NOT NULL,
  impressions integer,
  clicks integer,
  leads_count integer,
  spend_idr integer,
  simulated boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 16. Insight
CREATE TABLE IF NOT EXISTS public.insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  facts text[] NOT NULL DEFAULT '{}',
  hypotheses text[] NOT NULL DEFAULT '{}',
  recommended_action text NOT NULL,
  simulated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 17. AgentRun
CREATE TABLE IF NOT EXISTS public.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES public.users(id),
  actor_role member_role NOT NULL,
  prompt_summary text NOT NULL,
  subtasks jsonb NOT NULL DEFAULT '[]',
  tool_calls jsonb NOT NULL DEFAULT '[]',
  hitl_gate_status text NOT NULL DEFAULT 'NONE',
  duration_ms integer NOT NULL DEFAULT 0,
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(10,6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 18. Conversation
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 19. Message
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_type text NOT NULL,
  sender_name text NOT NULL,
  sender_role member_role,
  body text NOT NULL,
  action_cards jsonb NOT NULL DEFAULT '[]',
  agent_run_id uuid REFERENCES public.agent_runs(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 20. ProposedChange
CREATE TABLE IF NOT EXISTS public.proposed_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  field_name text NOT NULL,
  old_value text NOT NULL,
  new_value text NOT NULL,
  proposed_by_name text NOT NULL,
  proposed_by_role member_role NOT NULL,
  status proposed_change_status NOT NULL DEFAULT 'PENDING',
  resolved_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 21. AuditLog
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  actor_name text NOT NULL,
  actor_role member_role NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaigns_ws_brand ON public.campaigns(workspace_id, brand_id);
CREATE INDEX IF NOT EXISTS idx_content_items_campaign ON public.content_items(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_proposed_changes_field ON public.proposed_changes(entity_id, field_name, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_ws ON public.audit_logs(workspace_id, created_at DESC);
