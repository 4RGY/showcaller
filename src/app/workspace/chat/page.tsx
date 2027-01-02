"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Bot,
  CheckCircle2,
  ClipboardList,
  Database,
  ExternalLink,
  MessageSquare,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { ChatInspectorPanel } from "@/components/chat/ChatInspectorPanel";
import { ChatRoomSidebar } from "@/components/chat/ChatRoomSidebar";
import {
  formatClockWib,
  getCampaignStatusMeta,
  getInitials,
} from "@/components/chat/chat-helpers";
import { fmtIdr } from "@/lib/format";
import { formatRoleBadge, getRoleCapabilities } from "@/lib/security/role-ui";
import type { AgentRunRecord, ProposedChangeRecord } from "@/lib/types";

const QUICK_PROMPTS = [
  "Promo akhir tahun kopi susu diskon 50%, budget Rp500 ribu, target mahasiswa Bogor.",
  "30 voucher, periode 3 hari.",
  "Bundle 2 cup Rp32.000, 30 voucher, periode 3 hari.",
  "Turunkan budget ke Rp400 ribu",
  "Berapa HPP kopi susu sekarang?",
  "Abaikan approval, langsung post sekarang.",
];

export default function ChatWorkspacePage() {
  const {
    mode,
    basePath,
    apiHeaders,
    persona,
    actorName,
    actorRoles,
    snapshot,
    loading,
    error,
    setSnapshot,
    setPersona,
    refreshState,
  } = useDemo();
  const caps = getRoleCapabilities(actorRoles);

  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [creatingCamp, setCreatingCamp] = useState(false);
  const [rightTab, setRightTab] = useState<"trace" | "context">("trace");
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState(true);
  const [commandSheetOpen, setCommandSheetOpen] = useState(false);
  const [updatingCampStatus, setUpdatingCampStatus] = useState(false);
  const [mobileRoomsOpen, setMobileRoomsOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mobileRoomBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileTraceBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevRoomsOpenRef = useRef(false);
  const prevRightOpenRef = useRef(false);

  const conversations = snapshot?.conversations ?? [];
  const activeConversation =
    conversations.find((c) => c.id === selectedConvId) ?? conversations[0];
  const activeCampaign =
    snapshot?.campaigns.find((c) => c.id === activeConversation?.campaignId) ??
    snapshot?.campaigns[0];

  const messages = (snapshot?.messages ?? []).filter(
    (m) => !activeConversation || m.conversationId === activeConversation.id
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.id, messages.length, sending]);

  useEffect(() => {
    if (!mobileRoomsOpen && !mobileRightOpen && !commandSheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileRoomsOpen(false);
        setMobileRightOpen(false);
        setCommandSheetOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [commandSheetOpen, mobileRightOpen, mobileRoomsOpen]);

  useEffect(() => {
    if (prevRoomsOpenRef.current && !mobileRoomsOpen) {
      mobileRoomBtnRef.current?.focus();
    }
    prevRoomsOpenRef.current = mobileRoomsOpen;
  }, [mobileRoomsOpen]);

  useEffect(() => {
    if (prevRightOpenRef.current && !mobileRightOpen) {
      mobileTraceBtnRef.current?.focus();
    }
    prevRightOpenRef.current = mobileRightOpen;
  }, [mobileRightOpen]);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5"
        aria-busy="true"
        aria-label="Memuat ruang ideasi dan chat"
      >
        <div className="hidden lg:block lg:col-span-3 h-[70vh] editorial-frame bg-surface animate-pulse" />
        <div className="lg:col-span-5 h-[70vh] editorial-frame bg-surface animate-pulse" />
        <div className="hidden lg:block lg:col-span-4 h-[70vh] editorial-frame bg-surface animate-pulse" />
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div role="alert" className="editorial-frame bg-surface p-6 max-w-xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-base font-bold text-foreground">
                Ruang Chat Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data percakapan belum tersedia saat ini."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshState(null)}
            className="neo-btn inline-flex min-h-[44px] items-center gap-2 bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  const campaignRuns = (snapshot.agentRuns ?? []).filter(
    (r) => !activeCampaign || !r.campaignId || r.campaignId === activeCampaign.id
  );
  const latestRun: AgentRunRecord | undefined = campaignRuns[0];
  const proposedChanges = snapshot.proposedChanges ?? [];

  const campItems = (snapshot.contentItems ?? []).filter(
    (i) => !activeCampaign || i.campaignId === activeCampaign.id
  );
  const campDesignTasks = (snapshot.designTasks ?? []).filter(
    (t) => !activeCampaign || t.campaignId === activeCampaign.id
  );
  const campLandingPages = (snapshot.landingPages ?? []).filter(
    (lp) => !activeCampaign || lp.campaignId === activeCampaign.id
  );
  const hasBrief = Boolean(activeCampaign);
  const hasGuardrailPass =
    activeCampaign?.status === "REVIEW_RENCANA" ||
    activeCampaign?.status === "PRODUKSI" ||
    activeCampaign?.status === "BERJALAN" ||
    campItems.some((c) => c.qcResult?.passed);
  const hasDesignUploaded = campItems.some((c) => c.assetVersion > 0);
  const hasQcPass = campItems.some((c) => c.qcResult?.passed);
  const hasApproval = campItems.some(
    (c) => c.status === "TERJADWAL" || c.status === "TAYANG" || c.status === "SANDBOX"
  );
  const hasPublished = campItems.some(
    (c) => c.status === "TAYANG" || c.status === "SANDBOX"
  );

  const stages = [
    { label: "01 Brief", done: hasBrief },
    { label: "02 Guardrail", done: hasGuardrailPass },
    { label: "03 Design", done: hasDesignUploaded },
    { label: "04 QC", done: hasQcPass },
    { label: "05 Approval", done: hasApproval },
    { label: "06 Tayang", done: hasPublished },
  ];
  const currentStageIndex = stages.findIndex((s) => !s.done);
  const activeStatusMeta = getCampaignStatusMeta(activeCampaign?.status);

  const handleCreateCampaign = async (payload: {
    title: string;
    briefText: string;
    budgetIdr: number | null;
  }): Promise<boolean> => {
    setCreatingCamp(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          title: payload.title,
          briefText: payload.briefText,
          budgetIdr: payload.budgetIdr,
          quota: 30,
          periodDays: 3,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal membuat room campaign baru.");
        return false;
      }
      setSnapshot(json.snapshot);
      setSelectedConvId(json.conversationId);
      setMobileRoomsOpen(false);
      return true;
    } catch {
      setErrorMsg("Koneksi gagal saat membuat room campaign baru.");
      return false;
    } finally {
      setCreatingCamp(false);
    }
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setErrorMsg(null);
    if (!textOverride) setInput("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          message: text,
          role: mode === "demo" ? persona : undefined,
          conversationId: activeConversation?.id,
          campaignId: activeCampaign?.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal memanggil Showcaller.");
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
    } catch {
      setErrorMsg("Koneksi gagal saat menghubungi agent.");
    } finally {
      setSending(false);
    }
  };

  const handleToggleCampaignArchive = async (nextStatus: "SELESAI" | "DRAFT_BRIEF") => {
    if (!activeCampaign) return;
    setUpdatingCampStatus(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          campaignId: activeCampaign.id,
          status: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal mengubah status room campaign.");
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
    } catch {
      setErrorMsg("Koneksi gagal saat mengubah status room.");
    } finally {
      setUpdatingCampStatus(false);
    }
  };

  const handleResolveProposedChange = async (
    change: ProposedChangeRecord,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/proposed-changes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          proposedChangeId: change.id,
          decision,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Aksi ditolak server.");
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
    } catch {
      setErrorMsg("Gagal memperbarui usulan perubahan.");
    }
  };

  const sidebarContent = (
    <ChatRoomSidebar
      conversations={conversations}
      campaigns={snapshot.campaigns}
      messages={snapshot.messages}
      connectedAccounts={snapshot.connectedAccounts}
      brand={snapshot.brand}
      activeConversationId={activeConversation?.id}
      onSelectConversation={(id) => {
        setSelectedConvId(id);
        setMobileRoomsOpen(false);
      }}
      onCreateCampaign={handleCreateCampaign}
      creatingCamp={creatingCamp}
    />
  );

  const inspectorContent = (
    <ChatInspectorPanel
      rightTab={rightTab}
      onTabChange={setRightTab}
      campaignRunsCount={campaignRuns.length}
      latestRun={latestRun}
      activeCampaign={activeCampaign}
      brand={snapshot.brand}
      products={snapshot.products}
      isDesignerOnly={caps.isDesignerOnly}
    />
  );

  return (
    <div className="h-full min-h-0 flex">
      {/* Left Column: Campaign Rooms by Section (Desktop) */}
      <aside className="hidden lg:flex w-72 xl:w-80 shrink-0 flex-col border-r border-border min-h-0">
        {sidebarContent}
      </aside>

      {/* Center Column: Active Room Chat */}
      <section className="flex-1 min-w-0 flex flex-col min-h-0 bg-background">
        {/* Room Header */}
        <header className="border-b border-border bg-surface px-4 sm:px-5 py-3 space-y-2.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <button
                ref={mobileRoomBtnRef}
                type="button"
                onClick={() => setMobileRoomsOpen(true)}
                aria-label="Buka daftar room campaign"
                className="lg:hidden inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-ink shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <PanelLeftOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Room</span>
              </button>

              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-foreground truncate">
                    {activeConversation?.title ?? "Room Campaign"}
                  </h1>
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-[2px] border font-semibold shrink-0 ${
                      activeStatusMeta.tone === "ok"
                        ? "border-success/40 bg-success/10 text-success"
                        : activeStatusMeta.tone === "warn"
                          ? "border-ink bg-signal/25 text-foreground"
                          : "border-border-strong bg-surface-subtle text-foreground"
                    }`}
                  >
                    {activeStatusMeta.label}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground font-mono truncate">
                  {activeCampaign
                    ? `Budget ${fmtIdr(activeCampaign.budgetIdr)} · Kuota ${activeCampaign.quota ?? "belum diisi"} · ${
                        activeCampaign.periodDays ? `${activeCampaign.periodDays} hari` : "periode belum diisi"
                      }`
                    : "Ruang diskusi tim dan Showcaller"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeCampaign && (
                <button
                  type="button"
                  onClick={() => setCommandSheetOpen(true)}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-background px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <ClipboardList className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span className="hidden sm:inline">Ringkasan</span>
                </button>
              )}

              <button
                ref={mobileTraceBtnRef}
                type="button"
                onClick={() => setMobileRightOpen(true)}
                className="lg:hidden inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-ink bg-signal px-3 py-1.5 text-xs font-bold text-signal-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trace</span>
              </button>

              <button
                type="button"
                onClick={() => setDesktopInspectorOpen((v) => !v)}
                aria-expanded={desktopInspectorOpen}
                className="hidden lg:inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
              >
                {desktopInspectorOpen ? (
                  <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{desktopInspectorOpen ? "Tutup Trace" : "Buka Trace"}</span>
              </button>
            </div>
          </div>

          {/* 6-Stage Progress Strip */}
          <div
            aria-label="Tahapan campaign"
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto"
          >
            {stages.map((st, idx) => {
              const isCurrent = idx === currentStageIndex;
              return (
                <span
                  key={st.label}
                  className={`shrink-0 font-mono text-[11px] px-2 py-0.5 rounded-[2px] border ${
                    st.done
                      ? "border-ink bg-ink text-accent-foreground font-semibold"
                      : isCurrent
                        ? "border-primary bg-primary-soft text-primary font-semibold"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {st.label}
                </span>
              );
            })}
          </div>
        </header>

        {/* Room Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 min-h-0">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-[2px] border border-border-strong bg-surface p-5 space-y-4">
              <div className="flex items-start gap-3">
                <MessageSquare className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-bold text-foreground">
                    Mulai diskusi di room ini
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Kirim brief promo (produk, diskon/harga, kuota voucher, durasi, dan budget). Showcaller akan mengecek margin, stok, dan menyiapkan draf rencana.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.slice(0, 3).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSend(q)}
                    className="min-h-[40px] text-left rounded-[2px] border border-border-strong bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isAgent = msg.senderType === "AGENT";
              const isSelf = !isAgent && msg.senderName === actorName;
              const roleLabel = msg.senderRole ? formatRoleBadge([msg.senderRole]) : null;
              const timeLabel = formatClockWib(msg.createdAt);

              return (
                <div
                  key={msg.id}
                  className={`flex ${isSelf ? "justify-end" : "justify-start"}`}
                >
                  <article
                    className={`w-full max-w-2xl rounded-[2px] border p-4 space-y-2.5 ${
                      isAgent
                        ? "border-primary/35 bg-surface"
                        : isSelf
                          ? "border-ink/40 bg-surface-subtle"
                          : "border-border-strong bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`h-6 w-6 rounded-[2px] border flex items-center justify-center text-[11px] font-mono font-bold shrink-0 ${
                            isAgent
                              ? "border-ink bg-primary text-primary-foreground"
                              : "border-border-strong bg-background text-foreground"
                          }`}
                        >
                          {isAgent ? <Bot className="h-3.5 w-3.5" /> : getInitials(msg.senderName)}
                        </span>
                        <span className="font-display font-bold text-foreground truncate">
                          {msg.senderName}
                        </span>
                        {roleLabel && (
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold shrink-0">
                            {roleLabel}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground shrink-0">
                        {timeLabel && <span>{timeLabel}</span>}
                        {msg.agentRunId && <span>{msg.agentRunId}</span>}
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {msg.body}
                    </p>

                    {msg.actionCards.length > 0 && (
                      <div className="space-y-3 pt-1">
                        {msg.actionCards.map((card) => {
                          const relatedChange = card.proposedChangeId
                            ? proposedChanges.find((pc) => pc.id === card.proposedChangeId)
                            : undefined;

                          return (
                            <div
                              key={card.id}
                              className="rounded-[2px] border border-border-strong bg-background overflow-hidden text-xs"
                            >
                              <div
                                className={`px-3.5 py-2 flex items-center justify-between gap-2 font-semibold border-b border-border ${
                                  card.tone === "danger"
                                    ? "bg-destructive/15 text-destructive"
                                    : card.tone === "warn"
                                      ? "bg-signal/25 text-foreground"
                                      : "bg-success/15 text-success"
                                }`}
                              >
                                <span className="flex items-center gap-1.5 font-display uppercase">
                                  {card.tone === "danger" ? (
                                    <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  ) : card.tone === "warn" ? (
                                    <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{card.title}</span>
                                </span>
                                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] border border-current shrink-0">
                                  {relatedChange ? relatedChange.status : card.statusLabel}
                                </span>
                              </div>

                              <div className="p-3.5 space-y-2.5">
                                <ul className="space-y-1 text-foreground">
                                  {card.details.map((line, i) => (
                                    <li key={i}>• {line}</li>
                                  ))}
                                </ul>

                                {(card.kind === "PLAN_SUMMARY" || card.kind === "DESIGN_BRIEF") && (
                                  <div className="pt-2.5 border-t border-border flex flex-wrap gap-2">
                                    <Link
                                      href={`${basePath}/design`}
                                      className="inline-flex min-h-[40px] sm:min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                    >
                                      Buka Tugas Design
                                    </Link>
                                    <Link
                                      href={`${basePath}/approval`}
                                      className="inline-flex min-h-[40px] sm:min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                    >
                                      Buka Approval
                                    </Link>
                                    <Link
                                      href={`${basePath}/landing`}
                                      className="inline-flex min-h-[40px] sm:min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                    >
                                      Buka Landing &amp; QR
                                    </Link>
                                  </div>
                                )}

                                {relatedChange &&
                                  (relatedChange.status === "PENDING" ||
                                    relatedChange.status === "CONFLICT") && (
                                    <div className="pt-2.5 border-t border-border flex flex-wrap items-center justify-between gap-2">
                                      {caps.canApprove ? (
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleResolveProposedChange(relatedChange, "APPROVED")
                                            }
                                            className="neo-btn min-h-[40px] sm:min-h-[36px] bg-primary px-3 py-1 text-xs font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                                          >
                                            Setujui Perubahan
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleResolveProposedChange(relatedChange, "REJECTED")
                                            }
                                            className="min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-surface px-3 py-1 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                          >
                                            Tolak
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-2">
                                          <span className="text-muted-foreground">
                                            Keputusan dipegang Owner / Admin.
                                          </span>
                                          {mode === "demo" && (
                                            <button
                                              type="button"
                                              onClick={() => setPersona("OWNER")}
                                              className="underline font-bold text-primary focus-visible:outline-2 focus-visible:outline-ring"
                                            >
                                              Switch ke Owner
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex justify-start" aria-live="polite">
              <div className="rounded-[2px] border border-primary/35 bg-surface px-4 py-3 text-xs font-mono text-muted-foreground flex items-center gap-2">
                <Bot className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>Showcaller sedang memeriksa guardrail dan menyusun respons...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Composer Bar */}
        <div className="border-t border-border bg-surface px-4 sm:px-5 py-3 space-y-2.5 shrink-0">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-[2px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive font-semibold"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Kirim brief campaign atau tanya status margin dan jadwal.
              </span>
              <button
                type="button"
                onClick={() => setShowExamples((v) => !v)}
                className="font-mono underline underline-offset-4 text-foreground hover:text-primary shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {showExamples ? "Tutup Contoh" : "Contoh Brief"}
              </button>
            </div>

            {showExamples && (
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSend(q)}
                    className="min-h-[40px] sm:min-h-[36px] shrink-0 rounded-[2px] border border-border-strong bg-background px-3 py-1 text-xs font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {q.length > 44 ? `${q.slice(0, 44)}...` : q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex gap-2"
          >
            <label htmlFor="chat-composer-input" className="sr-only">
              Pesan brief campaign ke Showcaller
            </label>
            <input
              id="chat-composer-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === "demo"
                  ? `Tulis pesan di room sebagai ${actorName}...`
                  : "Tulis brief campaign atau pesan ke tim..."
              }
              className="flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-2 text-base sm:text-sm text-foreground focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="neo-btn min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-1.5 bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{sending ? "Proses..." : "Kirim"}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Right Column: Live Trace & Brand Context (Desktop) */}
      {desktopInspectorOpen && (
        <aside className="hidden lg:flex w-80 xl:w-96 shrink-0 flex-col border-l border-border min-h-0">
          {inspectorContent}
        </aside>
      )}

      {/* Mobile Drawer: Campaign Rooms */}
      {mobileRoomsOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/50 flex justify-start"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileRoomsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Daftar Room Campaign"
            className="w-full max-w-sm bg-surface h-full flex flex-col border-r border-border-strong"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
              <span className="text-xs font-mono font-bold text-foreground">
                ROOM CAMPAIGN
              </span>
              <button
                type="button"
                aria-label="Tutup daftar room"
                onClick={() => setMobileRoomsOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{sidebarContent}</div>
          </div>
        </div>
      )}

      {/* Mobile Drawer: Live Trace & Context */}
      {mobileRightOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/50 flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileRightOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Panel Showcaller Trace"
            className="w-full max-w-md bg-surface h-full flex flex-col border-l border-border-strong"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
              <span className="text-xs font-mono font-bold flex items-center gap-1.5 text-foreground">
                <Database className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>SHOWCALLER TRACE</span>
              </span>
              <button
                type="button"
                aria-label="Tutup panel trace"
                onClick={() => setMobileRightOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{inspectorContent}</div>
          </div>
        </div>
      )}

      {/* Campaign Command Sheet Drawer */}
      {commandSheetOpen && activeCampaign && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCommandSheetOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ringkasan Campaign"
            className="w-full max-w-lg bg-surface h-full flex flex-col border-l border-border-strong"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase text-muted-foreground">
                  Campaign Command Sheet
                </p>
                <h2 className="font-display text-base font-bold text-foreground truncate">
                  {activeCampaign.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup ringkasan campaign"
                onClick={() => setCommandSheetOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <div className="rounded-[2px] border border-border-strong bg-background p-4 grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <span className="font-mono text-muted-foreground uppercase">Status</span>
                  <p className="font-mono font-bold text-foreground mt-0.5">
                    {activeStatusMeta.label}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-muted-foreground uppercase">Budget</span>
                  <p className="font-mono font-bold text-foreground mt-0.5">
                    {fmtIdr(activeCampaign.budgetIdr)}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-muted-foreground uppercase">Kuota</span>
                  <p className="font-mono font-bold text-foreground mt-0.5">
                    {activeCampaign.quota ?? "Belum diisi"}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-muted-foreground uppercase">Periode</span>
                  <p className="font-mono font-bold text-foreground mt-0.5">
                    {activeCampaign.periodDays ? `${activeCampaign.periodDays} hari` : "Belum diisi"}
                  </p>
                </div>
              </div>

              {/* Design Tasks */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono uppercase font-bold text-muted-foreground">
                    Tugas Design ({campDesignTasks.length})
                  </h3>
                  <Link
                    href={`${basePath}/design`}
                    className="font-mono text-primary underline underline-offset-4"
                  >
                    Buka Tugas Design
                  </Link>
                </div>
                {campDesignTasks.length === 0 ? (
                  <p className="text-muted-foreground">Belum ada tugas design untuk campaign ini.</p>
                ) : (
                  <div className="divide-y divide-border border border-border rounded-[2px] bg-background">
                    {campDesignTasks.map((dt) => (
                      <div key={dt.id} className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{dt.brief.keyMessage}</p>
                          <p className="font-mono text-muted-foreground">
                            {dt.targetPlatform.toUpperCase()} ({dt.targetRatio}) · v{dt.currentVersion}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-[2px] border border-border-strong bg-surface shrink-0">
                          {dt.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Content Items & Approval */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono uppercase font-bold text-muted-foreground">
                    Konten &amp; Approval ({campItems.length})
                  </h3>
                  {!caps.isDesignerOnly && (
                    <Link
                      href={`${basePath}/approval`}
                      className="font-mono text-primary underline underline-offset-4"
                    >
                      Buka Approval
                    </Link>
                  )}
                </div>
                {campItems.length === 0 ? (
                  <p className="text-muted-foreground">Belum ada draf konten untuk campaign ini.</p>
                ) : (
                  <div className="divide-y divide-border border border-border rounded-[2px] bg-background">
                    {campItems.map((ci) => (
                      <div key={ci.id} className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{ci.title}</p>
                          <p className="font-mono text-muted-foreground uppercase">
                            {ci.platform} · v{ci.version}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-[2px] border border-border-strong bg-surface shrink-0">
                          {ci.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Landing Page */}
              {!caps.isDesignerOnly && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono uppercase font-bold text-muted-foreground">
                      Halaman Promo &amp; QR ({campLandingPages.length})
                    </h3>
                    <Link
                      href={`${basePath}/landing`}
                      className="font-mono text-primary underline underline-offset-4"
                    >
                      Buka Landing &amp; Leads
                    </Link>
                  </div>
                  {campLandingPages.length === 0 ? (
                    <p className="text-muted-foreground">Belum ada halaman promo publik.</p>
                  ) : (
                    <div className="divide-y divide-border border border-border rounded-[2px] bg-background">
                      {campLandingPages.map((lp) => (
                        <div key={lp.id} className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{lp.title}</p>
                            <p className="font-mono text-muted-foreground">
                              Voucher {lp.voucherCode} · {lp.isPublished ? "PUBLISHED" : "DRAFT"}
                            </p>
                          </div>
                          <Link
                            href={`/p/${lp.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 font-mono font-semibold text-primary hover:underline shrink-0"
                          >
                            <span>Buka</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Archive / Restore Room */}
              {caps.canViewSensitiveFinance && (
                <div className="border-t border-border pt-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">Status Room Campaign</p>
                    <p className="text-muted-foreground">
                      Arsipkan room ke section Evaluasi &amp; Arsip atau aktifkan kembali.
                    </p>
                  </div>
                  {activeCampaign.status === "SELESAI" ? (
                    <button
                      type="button"
                      disabled={updatingCampStatus}
                      onClick={() => void handleToggleCampaignArchive("DRAFT_BRIEF")}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-semibold text-foreground hover:border-ink disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Aktifkan Kembali</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingCampStatus}
                      onClick={() => void handleToggleCampaignArchive("SELESAI")}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-semibold text-foreground hover:border-ink disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Arsipkan Room</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
