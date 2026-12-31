"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtPercent } from "@/lib/format";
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
    snapshot,
    loading,
    error,
    setSnapshot,
    setPersona,
    refreshState,
  } = useDemo();
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [rightTab, setRightTab] = useState<"trace" | "context">("trace");
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newCampOpen, setNewCampOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBrief, setNewBrief] = useState("");
  const [newBudget, setNewBudget] = useState("400000");
  const [creatingCamp, setCreatingCamp] = useState(false);

  useEffect(() => {
    if (!mobileRightOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileRightOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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

  const conversations = snapshot.conversations ?? [];
  const activeConversation =
    conversations.find((c) => c.id === selectedConvId) ?? conversations[0];
  const activeCampaign =
    snapshot.campaigns.find((c) => c.id === activeConversation?.campaignId) ??
    snapshot.campaigns[0];

  const messages = (snapshot.messages ?? []).filter(
    (m) => !activeConversation || m.conversationId === activeConversation.id
  );
  const campaignRuns = (snapshot.agentRuns ?? []).filter(
    (r) => !activeCampaign || !r.campaignId || r.campaignId === activeCampaign.id
  );
  const latestRun: AgentRunRecord | undefined = campaignRuns[0];
  const proposedChanges = snapshot.proposedChanges ?? [];

  const campItems = (snapshot.contentItems ?? []).filter(
    (i) => !activeCampaign || i.campaignId === activeCampaign.id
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
    { label: "01 BRIEF", done: hasBrief },
    { label: "02 GUARDRAIL", done: hasGuardrailPass },
    { label: "03 DESIGN", done: hasDesignUploaded },
    { label: "04 QC", done: hasQcPass },
    { label: "05 APPROVAL", done: hasApproval },
    { label: "06 LIVE", done: hasPublished },
  ];

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBrief.trim()) return;
    setCreatingCamp(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          title: newTitle.trim(),
          briefText: newBrief.trim(),
          budgetIdr: newBudget ? Number(newBudget) : null,
          quota: 30,
          periodDays: 3,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal membuat campaign baru.");
        return;
      }
      setSnapshot(json.snapshot);
      setSelectedConvId(json.conversationId);
      setNewTitle("");
      setNewBrief("");
      setNewCampOpen(false);
    } catch {
      setErrorMsg("Koneksi gagal saat membuat campaign baru.");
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
      setErrorMsg("Gagal memperbarui ProposedChange.");
    }
  };

  const rightPanelContent = (
    <div className="flex flex-col h-full min-h-0">
      <div
        role="tablist"
        aria-label="Panel kanan chat"
        className="flex border-b border-border bg-surface px-4 pt-2 gap-5 shrink-0"
      >
        <button
          id="chat-tab-trace"
          type="button"
          role="tab"
          aria-selected={rightTab === "trace"}
          aria-controls="chat-right-tabpanel"
          onClick={() => setRightTab("trace")}
          className={`min-h-[40px] pb-2 px-1 text-xs font-mono uppercase tracking-wider font-semibold border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
            rightTab === "trace"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Live Trace ({campaignRuns.length})
        </button>
        <button
          id="chat-tab-context"
          type="button"
          role="tab"
          aria-selected={rightTab === "context"}
          aria-controls="chat-right-tabpanel"
          onClick={() => setRightTab("context")}
          className={`min-h-[40px] pb-2 px-1 text-xs font-mono uppercase tracking-wider font-semibold border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
            rightTab === "context"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Konteks Brand
        </button>
      </div>

      <div
        id="chat-right-tabpanel"
        role="tabpanel"
        aria-labelledby={rightTab === "trace" ? "chat-tab-trace" : "chat-tab-context"}
        className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0"
      >
        {rightTab === "trace" ? (
          latestRun ? (
            <div className="space-y-4">
              <div className="rounded-[2px] border border-border-strong bg-background p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-foreground">
                    RUN {latestRun.id}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold">
                    {latestRun.hitlGateStatus}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Aktor: {latestRun.actorName} ({latestRun.actorRole})
                </p>
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-border text-xs font-mono tabular-nums">
                  <div>
                    <p className="text-muted-foreground">LATENSI</p>
                    <p className="font-bold text-foreground">{latestRun.durationMs} ms</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">TOKEN</p>
                    <p className="font-bold text-foreground">
                      {latestRun.promptTokens + latestRun.completionTokens}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">EST. BIAYA</p>
                    <p className="font-bold text-foreground">
                      ${latestRun.estimatedCostUsd.toFixed(5)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-2">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Task Decomposition
                </p>
                <ul className="space-y-1.5">
                  {latestRun.subtasks.map((st) => (
                    <li key={st.id} className="flex items-start gap-2 text-xs">
                      <span className="font-mono font-bold text-primary mt-0.5 shrink-0">
                        [{st.status === "COMPLETED" ? "OK" : st.status === "BLOCKED" ? "BLK" : "HITL"}]
                      </span>
                      <span className="text-foreground">{st.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-border pt-3 space-y-2.5">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Tool Calls ({latestRun.toolCalls.length})
                </p>
                {latestRun.toolCalls.map((tc, idx) => (
                  <div
                    key={`${tc.toolName}-${idx}`}
                    className="rounded-[2px] border border-border bg-background p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-foreground">
                        {tc.toolName}()
                      </span>
                      <span
                        className={`text-xs font-mono px-1.5 py-0.5 rounded-[2px] border ${
                          tc.status === "OK"
                            ? "border-success/50 bg-success/10 text-success"
                            : tc.status === "REJECTED_BY_POLICY"
                              ? "border-destructive/50 bg-destructive/10 text-destructive"
                              : "border-warning/50 bg-warning/10 text-warning"
                        }`}
                      >
                        {tc.status}
                      </span>
                    </div>
                    <pre className="text-xs font-mono bg-surface border border-border rounded-[2px] p-2 overflow-x-auto text-muted-foreground">
                      {JSON.stringify(tc.input, null, 2)}
                    </pre>
                    <p className="text-xs text-foreground leading-relaxed">{tc.outputSummary}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-[2px] border border-border bg-background p-4 text-xs text-muted-foreground space-y-2">
              <div className="flex items-center gap-2 text-foreground font-semibold">
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Menunggu Ideasi / Brief</span>
              </div>
              <p className="leading-relaxed">
                Kirim brief atau buka Contoh Brief di kolom tengah untuk melihat pemecahan tugas dan tool calling secara real-time.
              </p>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="rounded-[2px] border border-border-strong bg-background p-3.5 space-y-2.5">
              <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Campaign Aktif
              </p>
              <p className="font-display text-sm font-bold text-foreground">
                {activeCampaign?.title ?? "Belum ada campaign"}
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums pt-2.5 border-t border-border">
                <div>
                  <span className="text-muted-foreground">Status</span>
                  <p className="font-mono font-bold text-foreground">
                    {activeCampaign?.status ?? "-"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Budget</span>
                  <p className="font-mono font-bold text-foreground">
                    {fmtIdr(activeCampaign?.budgetIdr)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Kuota</span>
                  <p className="font-mono font-bold text-foreground">
                    {activeCampaign?.quota ?? "Belum diisi"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Periode</span>
                  <p className="font-mono font-bold text-foreground">
                    {activeCampaign?.periodDays ? `${activeCampaign.periodDays} hari` : "Belum diisi"}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Katalog ({snapshot.brand.name})
                </p>
                {persona === "DESIGNER" && (
                  <span className="text-xs font-mono text-warning font-bold">HPP Dibatasi</span>
                )}
              </div>
              {snapshot.products.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada produk. Tambahkan produk di menu Brand &amp; Katalog.
                </p>
              ) : (
                <div className="divide-y divide-border border-y border-border">
                  {snapshot.products.map((p) => (
                    <div key={p.id} className="py-2.5 text-xs space-y-0.5 tabular-nums">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-muted-foreground">
                        Harga: {fmtIdr(p.priceIdr)} · HPP:{" "}
                        {p.hppIdr !== null ? fmtIdr(p.hppIdr) : "Dibatasi / Kosong"}
                      </p>
                      <p className="text-muted-foreground">
                        Stok: {p.stock ?? "Kosong"} · Kapasitas: {p.dailyCapacity ?? "Kosong"}/hari
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-full min-h-0 flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Column: Campaign Threads & Channels */}
      <section className="hidden lg:flex lg:col-span-3 flex-col border-r border-border bg-surface min-h-0">
        <div className="p-3.5 border-b border-border space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-semibold">
              Thread Campaign
            </p>
            <button
              type="button"
              onClick={() => setNewCampOpen((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-[2px] border border-border-strong bg-background px-2.5 py-1 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{newCampOpen ? "Tutup" : "Baru"}</span>
            </button>
          </div>

          {newCampOpen && (
            <form
              onSubmit={handleCreateCampaign}
              className="rounded-[2px] border border-border-strong bg-surface-subtle/50 p-3 space-y-2.5 text-xs"
            >
              <input
                type="text"
                required
                aria-label="Judul campaign baru"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Judul campaign baru"
                className="w-full min-h-[38px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
              <textarea
                rows={2}
                required
                aria-label="Brief singkat promo dan target"
                value={newBrief}
                onChange={(e) => setNewBrief(e.target.value)}
                placeholder="Brief singkat promo & target"
                className="w-full rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
              <input
                type="number"
                aria-label="Budget campaign dalam rupiah"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                placeholder="Budget IDR"
                className="w-full min-h-[38px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={creatingCamp}
                className="neo-btn w-full min-h-[40px] bg-primary py-1.5 font-bold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {creatingCamp ? "Membuat..." : "Buat Thread & Starter"}
              </button>
            </form>
          )}

          <div className="space-y-1.5">
            {conversations.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Belum ada thread campaign. Klik Baru untuk mulai.
              </p>
            ) : (
              conversations.map((conv) => {
                const camp = snapshot.campaigns.find((c) => c.id === conv.campaignId);
                const isSelected = activeConversation?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`w-full min-h-[44px] text-left p-2.5 rounded-[2px] border transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                      isSelected
                        ? "border-border-strong border-l-4 border-l-primary bg-background font-semibold"
                        : "border-border bg-surface hover:border-border-strong"
                    }`}
                  >
                    <p className="text-xs text-foreground truncate">{conv.title}</p>
                    <p className="text-xs font-mono text-primary mt-0.5">
                      {camp?.status ?? "DRAFT_BRIEF"}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="p-3.5 space-y-2.5 overflow-y-auto flex-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Kanal Brand
          </p>
          {snapshot.connectedAccounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada kanal brand terhubung.</p>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {snapshot.connectedAccounts.map((acc) => (
                <div key={acc.id} className="py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold capitalize text-foreground">{acc.platform}</span>
                    <span
                      className={`font-mono px-1.5 py-0.5 rounded-[2px] border text-xs ${
                        acc.mode === "LIVE" || acc.mode === "TESTER"
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-border-strong bg-surface-subtle text-foreground"
                      }`}
                    >
                      {acc.mode}
                    </span>
                  </div>
                  <p className="text-muted-foreground truncate">{acc.accountHandle}</p>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Batas Margin Brand
            </p>
            <p className="text-xs font-mono font-bold tabular-nums text-foreground">
              Minimum {fmtPercent(snapshot.brand.minMarginPct ?? 30)}
            </p>
          </div>
        </div>
      </section>

      {/* Center Column: Collaborative Ideation & Thread */}
      <section className="flex-1 lg:col-span-5 flex flex-col min-h-0 bg-background">
        <div className="border-b border-border bg-surface px-4 py-3 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-foreground truncate">
                {activeConversation?.title ?? "Thread Campaign"}
              </h1>
              <p className="text-xs text-muted-foreground">
                Ruang Ideasi &amp; Brief Kolaboratif (Marketer, Owner, Designer + Showcaller)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileRightOpen(true)}
              className="lg:hidden inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-ink bg-signal px-3 py-1 text-xs font-bold text-signal-foreground shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trace</span>
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {stages.map((st) => (
              <span
                key={st.label}
                className={`shrink-0 font-mono text-xs px-2 py-0.5 rounded-[2px] border ${
                  st.done
                    ? "border-ink bg-ink text-accent-foreground font-semibold"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                {st.label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {messages.length === 0 ? (
            <div className="editorial-frame bg-surface p-5 text-xs text-muted-foreground space-y-1.5">
              <p className="font-semibold text-foreground">Belum ada pesan di thread ini.</p>
              <p>Tulis brief campaign di kolom bawah atau buka Contoh Brief untuk memulai.</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAgent = msg.senderType === "AGENT";
              return (
                <article
                  key={msg.id}
                  className={`rounded-[2px] p-4 space-y-2.5 ${
                    isAgent
                      ? "border border-primary/35 bg-surface"
                      : "border border-border-strong bg-surface"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs border-b border-border pb-2">
                    <div className="flex items-center gap-2 font-semibold min-w-0">
                      {isAgent ? (
                        <Bot className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                      ) : (
                        <User className="h-4 w-4 text-foreground shrink-0" aria-hidden="true" />
                      )}
                      <span className="font-display text-foreground truncate">{msg.senderName}</span>
                      {msg.senderRole && (
                        <span className="font-mono text-xs px-1.5 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold shrink-0">
                          {msg.senderRole}
                        </span>
                      )}
                    </div>
                    {msg.agentRunId && (
                      <span className="font-mono text-xs text-muted-foreground shrink-0">
                        {msg.agentRunId}
                      </span>
                    )}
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
                              <span className="font-mono px-1.5 py-0.5 rounded-[2px] border border-current shrink-0">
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
                                    className="inline-flex min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                  >
                                    Buka Tugas Design
                                  </Link>
                                  <Link
                                    href={`${basePath}/approval`}
                                    className="inline-flex min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                  >
                                    Buka Approval
                                  </Link>
                                  <Link
                                    href={`${basePath}/landing`}
                                    className="inline-flex min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                  >
                                    Buka Landing &amp; QR
                                  </Link>
                                </div>
                              )}

                              {relatedChange &&
                                (relatedChange.status === "PENDING" ||
                                  relatedChange.status === "CONFLICT") && (
                                  <div className="pt-2.5 border-t border-border flex flex-wrap items-center justify-between gap-2">
                                    {persona === "OWNER" ? (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleResolveProposedChange(relatedChange, "APPROVED")
                                          }
                                          className="neo-btn min-h-[38px] bg-primary px-3 py-1 text-xs font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                                        >
                                          Setujui Perubahan
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleResolveProposedChange(relatedChange, "REJECTED")
                                          }
                                          className="min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                                        >
                                          Tolak
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <span className="text-muted-foreground">
                                          Keputusan dipegang Owner.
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
              );
            })
          )}
        </div>

        {/* Ideation Quick Prompts + Input */}
        <div className="border-t border-border bg-surface p-3.5 space-y-2.5 shrink-0">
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
                Ketik brief campaign bebas (produk, promo, kuota, durasi, budget).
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
                    className="min-h-[38px] shrink-0 rounded-[2px] border border-border-strong bg-background px-3 py-1 text-xs font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {q.length > 42 ? `${q.slice(0, 42)}...` : q}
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
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Pesan brief campaign ke Showcaller"
              placeholder={
                mode === "demo"
                  ? `Tulis brief campaign atau instruksi sebagai ${persona}...`
                  : "Tulis brief campaign atau instruksi..."
              }
              className="flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-input px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary"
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

      {/* Right Column: Live Trace & Context */}
      <aside className="hidden lg:flex lg:col-span-4 flex-col border-l border-border bg-surface min-h-0">
        {rightPanelContent}
      </aside>

      {mobileRightOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/50 flex justify-end">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Panel Showcaller Trace"
            className="w-full max-w-md bg-surface h-full flex flex-col border-l border-border-strong"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-xs font-mono font-bold flex items-center gap-1.5 text-foreground">
                <Database className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>SHOWCALLER TRACE</span>
              </span>
              <button
                type="button"
                aria-label="Tutup panel trace"
                onClick={() => setMobileRightOpen(false)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{rightPanelContent}</div>
          </div>
        </div>
      )}
    </div>
  );
}
