"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  PanelRightOpen,
  Plus,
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
  const { persona, snapshot, setSnapshot, setPersona } = useDemo();
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [rightTab, setRightTab] = useState<"trace" | "context">("trace");
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newCampOpen, setNewCampOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBrief, setNewBrief] = useState("");
  const [newBudget, setNewBudget] = useState("400000");
  const [creatingCamp, setCreatingCamp] = useState(false);

  const conversations = snapshot?.conversations ?? [];
  const activeConversation =
    conversations.find((c) => c.id === selectedConvId) ?? conversations[0];
  const activeCampaign =
    snapshot?.campaigns.find((c) => c.id === activeConversation?.campaignId) ??
    snapshot?.campaigns[0];

  const messages = (snapshot?.messages ?? []).filter(
    (m) => !activeConversation || m.conversationId === activeConversation.id
  );
  const campaignRuns = (snapshot?.agentRuns ?? []).filter(
    (r) => !activeCampaign || !r.campaignId || r.campaignId === activeCampaign.id
  );
  const latestRun: AgentRunRecord | undefined = campaignRuns[0];
  const proposedChanges = snapshot?.proposedChanges ?? [];

  // Compute pipeline strip stage state
  const campItems = (snapshot?.contentItems ?? []).filter(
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
    { label: "01 Brief", done: hasBrief },
    { label: "02 Guardrail", done: hasGuardrailPass },
    { label: "03 Design", done: hasDesignUploaded },
    { label: "04 QC & Claim", done: hasQcPass },
    { label: "05 Approval", done: hasApproval },
    { label: "06 Live / Sandbox", done: hasPublished },
  ];

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBrief.trim()) return;
    setCreatingCamp(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: persona,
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          role: persona,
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: persona,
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
      <div className="flex border-b border-border bg-surface px-3 pt-2 gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setRightTab("trace")}
          className={`pb-2 px-1 text-xs font-semibold border-b-2 transition-colors ${
            rightTab === "trace"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Live Trace ({campaignRuns.length})
        </button>
        <button
          type="button"
          onClick={() => setRightTab("context")}
          className={`pb-2 px-1 text-xs font-semibold border-b-2 transition-colors ${
            rightTab === "context"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Konteks Brand
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
        {rightTab === "trace" ? (
          latestRun ? (
            <div className="space-y-3">
              <div className="rounded border border-border bg-card p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-foreground">
                    Run {latestRun.id}
                  </span>
                  <span className="text-xs font-mono px-1.5 py-0.5 rounded border border-primary/30 bg-primary/10 text-primary">
                    {latestRun.hitlGateStatus}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Aktor: {latestRun.actorName} ({latestRun.actorRole})
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border text-xs font-mono tabular-nums">
                  <div>
                    <p className="text-muted-foreground">Durasi</p>
                    <p className="font-semibold">{latestRun.durationMs} ms</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Token</p>
                    <p className="font-semibold">
                      {latestRun.promptTokens + latestRun.completionTokens}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Est. Biaya</p>
                    <p className="font-semibold">${latestRun.estimatedCostUsd.toFixed(5)}</p>
                  </div>
                </div>
              </div>

              <div className="rounded border border-border bg-card p-3 space-y-2">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Task Decomposition
                </p>
                <ul className="space-y-1.5">
                  {latestRun.subtasks.map((st) => (
                    <li key={st.id} className="flex items-start gap-2 text-xs">
                      <span className="font-mono text-primary mt-0.5">
                        [{st.status === "COMPLETED" ? "OK" : st.status === "BLOCKED" ? "BLK" : "HITL"}]
                      </span>
                      <span>{st.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground px-0.5">
                  Tool Calls ({latestRun.toolCalls.length})
                </p>
                {latestRun.toolCalls.map((tc, idx) => (
                  <div
                    key={`${tc.toolName}-${idx}`}
                    className="rounded border border-border bg-card p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {tc.toolName}()
                      </span>
                      <span
                        className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                          tc.status === "OK"
                            ? "bg-success/15 text-success"
                            : tc.status === "REJECTED_BY_POLICY"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-warning/15 text-warning"
                        }`}
                      >
                        {tc.status}
                      </span>
                    </div>
                    <pre className="text-xs font-mono bg-background border border-border rounded p-2 overflow-x-auto text-muted-foreground">
                      {JSON.stringify(tc.input, null, 2)}
                    </pre>
                    <p className="text-xs text-foreground">{tc.outputSummary}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded border border-border bg-card p-4 text-xs text-muted-foreground space-y-2">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <Activity className="h-4 w-4 text-primary" />
                <span>Belum ada eksekusi agent</span>
              </div>
              <p>
                Kirim brief atau klik salah satu prompt cepat di panel tengah untuk melihat pemecahan tugas dan tool call Showcaller secara real-time.
              </p>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="rounded border border-border bg-card p-3 space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Campaign Aktif
              </p>
              <p className="text-sm font-semibold">{activeCampaign?.title}</p>
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums pt-1">
                <div>
                  <span className="text-muted-foreground">Status:</span>
                  <p className="font-mono font-semibold">{activeCampaign?.status}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Budget:</span>
                  <p className="font-mono font-semibold">{fmtIdr(activeCampaign?.budgetIdr)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Kuota:</span>
                  <p className="font-mono font-semibold">
                    {activeCampaign?.quota ?? "Belum diisi"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Periode:</span>
                  <p className="font-mono font-semibold">
                    {activeCampaign?.periodDays ? `${activeCampaign.periodDays} hari` : "Belum diisi"}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded border border-border bg-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Katalog ({snapshot?.brand.name})
                </p>
                {persona === "DESIGNER" && (
                  <span className="text-xs font-mono text-warning">HPP Disembunyikan</span>
                )}
              </div>
              {(snapshot?.products ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada produk. Tambahkan produk di menu Brand &amp; Katalog.
                </p>
              ) : (
                <div className="space-y-2">
                  {(snapshot?.products ?? []).map((p) => (
                    <div
                      key={p.id}
                      className="border-t border-border pt-2 text-xs space-y-0.5 tabular-nums"
                    >
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-muted-foreground">
                        Harga: {fmtIdr(p.priceIdr)} | HPP:{" "}
                        {p.hppIdr !== null ? fmtIdr(p.hppIdr) : "Dibatasi / Kosong"}
                      </p>
                      <p className="text-muted-foreground">
                        Stok: {p.stock ?? "Kosong"} | Kapasitas: {p.dailyCapacity ?? "Kosong"}/hari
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
    <div className="h-[calc(100vh-53px)] flex flex-col lg:grid lg:grid-cols-12 min-h-0">
      {/* Left Column: Threads, Create Campaign & Channels */}
      <section className="hidden lg:flex lg:col-span-3 flex-col border-r border-border bg-surface min-h-0">
        <div className="p-3 border-b border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Thread Campaign
            </p>
            <button
              type="button"
              onClick={() => setNewCampOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-border-strong bg-background px-2 py-1 text-xs font-medium hover:border-primary/60"
            >
              <Plus className="h-3 w-3" />
              <span>Baru</span>
            </button>
          </div>

          {newCampOpen && (
            <form onSubmit={handleCreateCampaign} className="rounded border border-primary/40 bg-background p-2.5 space-y-2 text-xs">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Judul campaign baru"
                className="w-full rounded border border-border-strong bg-input px-2 py-1.5"
              />
              <textarea
                rows={2}
                required
                value={newBrief}
                onChange={(e) => setNewBrief(e.target.value)}
                placeholder="Brief singkat promo & target"
                className="w-full rounded border border-border-strong bg-input px-2 py-1.5"
              />
              <input
                type="number"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                placeholder="Budget IDR"
                className="w-full rounded border border-border-strong bg-input px-2 py-1.5"
              />
              <button
                type="submit"
                disabled={creatingCamp}
                className="w-full rounded bg-primary py-1.5 font-semibold text-primary-foreground"
              >
                {creatingCamp ? "Membuat..." : "Buat Thread & Starter"}
              </button>
            </form>
          )}

          <div className="space-y-1.5">
            {conversations.map((conv) => {
              const camp = snapshot?.campaigns.find((c) => c.id === conv.campaignId);
              const isSelected = activeConversation?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedConvId(conv.id)}
                  className={`w-full text-left rounded border p-2.5 transition-colors ${
                    isSelected
                      ? "border-primary/40 bg-primary/10"
                      : "border-border bg-background hover:border-border-strong"
                  }`}
                >
                  <p className="text-xs font-semibold text-foreground truncate">{conv.title}</p>
                  <p className="text-xs font-mono text-primary mt-0.5">
                    {camp?.status ?? "DRAFT_BRIEF"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-3 space-y-2 overflow-y-auto flex-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Status Kanal Brand
          </p>
          {(snapshot?.connectedAccounts ?? []).map((acc) => (
            <div key={acc.id} className="rounded border border-border bg-background p-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold capitalize">{acc.platform}</span>
                <span
                  className={`font-mono px-1.5 py-0.5 rounded text-xs ${
                    acc.mode === "LIVE" || acc.mode === "TESTER"
                      ? "bg-success/15 text-success"
                      : "bg-warning/15 text-warning"
                  }`}
                >
                  {acc.mode}
                </span>
              </div>
              <p className="text-muted-foreground truncate">{acc.accountHandle}</p>
            </div>
          ))}

          <div className="pt-2 border-t border-border space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Batas Margin Brand
            </p>
            <p className="text-xs font-mono font-semibold tabular-nums">
              Minimum {fmtPercent(snapshot?.brand.minMarginPct ?? 30)}
            </p>
          </div>
        </div>
      </section>

      {/* Center Column: Pipeline Progress Strip + Shared Thread + Action Cards */}
      <section className="flex-1 lg:col-span-5 flex flex-col min-h-0 bg-background">
        <div className="border-b border-border bg-surface px-4 py-2.5 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-sm font-semibold">
                {activeConversation?.title ?? "Thread Campaign"}
              </h1>
              <p className="text-xs text-muted-foreground">
                Thread kolaboratif (Marketer, Owner, Designer + Showcaller)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileRightOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded border border-border-strong bg-secondary px-2.5 py-1.5 text-xs font-medium"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
              <span>Live Trace</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {stages.map((st) => (
              <span
                key={st.label}
                className={`shrink-0 font-mono text-xs px-2 py-0.5 rounded border ${
                  st.done
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                {st.label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {messages.map((msg) => {
            const isAgent = msg.senderType === "AGENT";
            return (
              <div
                key={msg.id}
                className={`rounded border p-3.5 space-y-2.5 ${
                  isAgent ? "border-border bg-surface" : "border-primary/30 bg-primary/5"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold">
                    {isAgent ? (
                      <Bot className="h-4 w-4 text-primary" />
                    ) : (
                      <User className="h-4 w-4 text-foreground" />
                    )}
                    <span>{msg.senderName}</span>
                    {msg.senderRole && (
                      <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                        {msg.senderRole}
                      </span>
                    )}
                  </div>
                  {msg.agentRunId && (
                    <span className="font-mono text-xs text-muted-foreground">
                      {msg.agentRunId}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.body}</p>

                {msg.actionCards.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {msg.actionCards.map((card) => {
                      const relatedChange = card.proposedChangeId
                        ? proposedChanges.find((pc) => pc.id === card.proposedChangeId)
                        : undefined;

                      return (
                        <div
                          key={card.id}
                          className={`rounded border p-3 space-y-2 text-xs ${
                            card.tone === "danger"
                              ? "border-destructive/40 bg-destructive/5"
                              : card.tone === "warn"
                                ? "border-warning/40 bg-warning/5"
                                : "border-success/40 bg-success/5"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold flex items-center gap-1.5">
                              {card.tone === "danger" ? (
                                <ShieldAlert className="h-4 w-4 text-destructive" />
                              ) : card.tone === "warn" ? (
                                <AlertTriangle className="h-4 w-4 text-warning" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4 text-success" />
                              )}
                              <span>{card.title}</span>
                            </span>
                            <span className="font-mono font-semibold px-1.5 py-0.5 rounded border border-current/20">
                              {relatedChange ? relatedChange.status : card.statusLabel}
                            </span>
                          </div>

                          <ul className="space-y-1 text-foreground">
                            {card.details.map((line, i) => (
                              <li key={i}>• {line}</li>
                            ))}
                          </ul>

                          {relatedChange &&
                            (relatedChange.status === "PENDING" ||
                              relatedChange.status === "CONFLICT") && (
                              <div className="pt-2 border-t border-border/60 flex flex-wrap items-center justify-between gap-2">
                                {persona === "OWNER" ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleResolveProposedChange(relatedChange, "APPROVED")
                                      }
                                      className="rounded bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                                    >
                                      Setujui Perubahan
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleResolveProposedChange(relatedChange, "REJECTED")
                                      }
                                      className="rounded border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium"
                                    >
                                      Tolak
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground">
                                      Hanya Owner yang dapat memutuskan ProposedChange.
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setPersona("OWNER")}
                                      className="underline text-primary font-medium"
                                    >
                                      Beralih ke Owner
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-border bg-surface p-3 space-y-2.5 shrink-0">
          {errorMsg && (
            <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-xs font-mono text-muted-foreground shrink-0">Uji Cepat:</span>
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => void handleSend(q)}
                className="shrink-0 rounded border border-border bg-background px-2.5 py-1 text-xs text-foreground hover:border-primary/60 disabled:opacity-50"
              >
                {q.length > 44 ? `${q.slice(0, 44)}...` : q}
              </button>
            ))}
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
              placeholder={`Kirim brief atau instruksi sebagai ${persona}...`}
              className="flex-1 rounded border border-border-strong bg-input px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sending ? "Memproses..." : "Kirim"}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Right Column: Live Trace & Context Panel */}
      <aside className="hidden lg:flex lg:col-span-4 flex-col border-l border-border bg-surface min-h-0">
        {rightPanelContent}
      </aside>

      {/* Mobile Bottom/Slide Sheet for Live Trace */}
      {mobileRightOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/50 flex justify-end">
          <div className="w-full max-w-md bg-surface h-full flex flex-col border-l border-border">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-xs font-mono font-semibold flex items-center gap-1.5">
                <Database className="h-4 w-4 text-primary" />
                <span>Showcaller Trace &amp; Konteks</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileRightOpen(false)}
                className="p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{rightPanelContent}</div>
          </div>
        </div>
      )}
    </div>
  );
}
