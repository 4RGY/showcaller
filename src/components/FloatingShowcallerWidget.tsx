"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  Lightbulb,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtWib } from "@/lib/format";

export function FloatingShowcallerWidget() {
  const pathname = usePathname();
  const { mode, basePath, apiHeaders, persona, snapshot, setSnapshot } = useDemo();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"pulse" | "chat">("pulse");
  const [bubbleDismissed, setBubbleDismissed] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const recentMessages = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.messages.slice(-10);
  }, [snapshot]);

  useEffect(() => {
    if (open && tab === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, tab, recentMessages.length]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  if (!snapshot || pathname === `${basePath}/chat`) {
    return null;
  }

  const isDashboardOrCalendar =
    pathname === `${basePath}/dashboard` || pathname === `${basePath}/calendar`;

  const pendingApprovals = snapshot.contentItems.filter(
    (c) => c.status === "MENUNGGU_APPROVAL"
  ).length;
  const pendingDesigns = snapshot.designTasks.filter(
    (t) => t.status === "MENUNGGU_DESIGN" || t.status === "PERLU_REVISI"
  ).length;
  const badgeCount = pendingApprovals + pendingDesigns + (snapshot.insights.length > 0 ? 1 : 0);

  const latestAgentMessage = [...snapshot.messages]
    .reverse()
    .find((m) => m.senderType === "AGENT");
  const latestRun = snapshot.agentRuns[0] ?? null;
  const latestInsight = snapshot.insights[0] ?? null;
  const firstProductName = snapshot.products[0]?.name ?? "produk utama";

  let pulseHeadline = `Ada ide konten baru siap digarap untuk ${snapshot.brand.name} (${firstProductName}).`;
  if (pendingApprovals > 0) {
    pulseHeadline = `Ada ${pendingApprovals} konten menunggu approval Owner. Cek sekarang atau minta ringkasan.`;
  } else if (latestAgentMessage) {
    const clean = latestAgentMessage.body.replace(/\s+/g, " ").trim();
    pulseHeadline = clean.length > 110 ? `${clean.slice(0, 107)}...` : clean;
  }

  const quickIdeas = [
    {
      title: `Ide bundling aman margin (${firstProductName})`,
      prompt: `Buatkan ide promo bundling untuk ${firstProductName} yang tetap aman di atas margin minimum ${snapshot.brand.minMarginPct}% untuk ${snapshot.brand.audience}.`,
    },
    {
      title: `Angle Reels 15 detik target ${snapshot.brand.region}`,
      prompt: `Berikan 3 angle hook Reels 15 detik untuk ${snapshot.brand.name} yang cocok dengan target audiens ${snapshot.brand.audience}.`,
    },
    {
      title: "Ringkas status campaign & antrean saat ini",
      prompt: `Ringkas status campaign ${snapshot.brand.name}, antrean design, dan konten yang menunggu approval saat ini.`,
    },
  ];

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setChatError(null);
    setOpen(true);
    setTab("chat");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          message: trimmed,
          conversationId: snapshot.conversations[0]?.id,
          campaignId: snapshot.campaigns[0]?.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setChatError(json.error ?? "Gagal mengirim pesan ke Showcaller.");
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
      setDraft("");
    } catch {
      setChatError("Koneksi gagal saat menghubungi Showcaller.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(draft);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5 max-w-[calc(100vw-2rem)]">
      {/* Collapsed Notification Bubble (suppressed on dashboard/calendar where right panels sit) */}
      {!open && !bubbleDismissed && !isDashboardOrCalendar && (
        <div className="w-[min(276px,calc(100vw-2rem))] sm:w-[320px] editorial-frame bg-surface p-3 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2 mb-2">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-primary">
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kabar Showcaller</span>
            </span>
            <button
              type="button"
              aria-label="Tutup kabar Showcaller"
              onClick={() => setBubbleDismissed(true)}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setTab("pulse");
            }}
            className="text-left w-full group space-y-1.5 rounded-[2px] focus-visible:outline-2 focus-visible:outline-ring"
          >
            <p className="text-foreground leading-snug">{pulseHeadline}</p>
            <p className="font-mono font-bold text-primary inline-flex items-center gap-1 group-hover:underline">
              <span>Buka Kabar &amp; Ide</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </p>
          </button>
        </div>
      )}

      {/* Expanded Floating Drawer */}
      {open && (
        <section
          aria-label="Showcaller Mini Chatbot"
          className="w-[min(380px,calc(100vw-2rem))] h-[min(520px,calc(100vh-6rem))] editorial-frame bg-surface flex flex-col overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="border-b border-border bg-surface-subtle/60 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-[2px] bg-primary text-primary-foreground font-mono text-xs font-bold">
                  SC
                </span>
                <p className="font-display text-xs font-bold uppercase tracking-wider text-foreground truncate">
                  Showcaller Pulse
                </p>
              </div>
              <p className="text-xs font-mono text-muted-foreground truncate mt-0.5">
                {snapshot.brand.name}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href={`${basePath}/chat`}
                className="inline-flex min-h-[36px] items-center rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 text-xs font-mono font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
              >
                Full Chat
              </Link>
              <button
                type="button"
                aria-label="Tutup panel Showcaller"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Drawer Tabs */}
          <div
            role="tablist"
            aria-label="Panel Showcaller Pulse"
            className="grid grid-cols-2 border-b border-border bg-background text-xs font-mono shrink-0"
          >
            <button
              id="pulse-tab-btn"
              type="button"
              role="tab"
              aria-selected={tab === "pulse"}
              onClick={() => setTab("pulse")}
              className={`min-h-[40px] py-2 font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                tab === "pulse"
                  ? "bg-surface text-foreground border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kabar &amp; Ide</span>
            </button>
            <button
              id="pulse-tab-chat"
              type="button"
              role="tab"
              aria-selected={tab === "chat"}
              onClick={() => setTab("chat")}
              className={`min-h-[40px] py-2 font-semibold border-l border-border flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                tab === "chat"
                  ? "bg-surface text-foreground border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mini Chat ({recentMessages.length})</span>
            </button>
          </div>

          {/* Tab Content */}
          {tab === "pulse" ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              <div className="border-b border-border pb-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold uppercase text-primary">
                    Kabar Terbaru
                  </span>
                  {latestRun && (
                    <span className="font-mono px-2 py-0.5 rounded-[2px] border border-border-strong bg-background text-xs">
                      {latestRun.hitlGateStatus}
                    </span>
                  )}
                </div>
                <p className="text-foreground leading-relaxed">{pulseHeadline}</p>
                <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs text-muted-foreground">
                  <span>Approval: {pendingApprovals}</span>
                  <span>·</span>
                  <span>Design: {pendingDesigns}</span>
                  {latestRun && (
                    <>
                      <span>·</span>
                      <span>{fmtWib(latestRun.createdAt)}</span>
                    </>
                  )}
                </div>
              </div>

              {latestInsight && (
                <div className="border-b border-border pb-3.5 space-y-1.5">
                  <p className="font-mono font-bold uppercase text-foreground">
                    Saran Iterasi Terakhir
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    {latestInsight.recommendedAction}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-mono font-bold uppercase text-muted-foreground">
                  <Lightbulb className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Ide Cepat (Klik untuk Tanya Agent)</span>
                </div>
                {quickIdeas.map((idea) => (
                  <button
                    key={idea.title}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendMessage(idea.prompt)}
                    className="w-full min-h-[42px] text-left rounded-[2px] border border-border-strong bg-background px-3 py-2 hover:border-ink hover:bg-surface-subtle transition-colors flex items-center justify-between gap-2 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span className="font-medium text-foreground">{idea.title}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs bg-background/40">
                {recentMessages.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">
                    Belum ada percakapan. Kirim brief atau pilih ide dari tab Kabar &amp; Ide.
                  </p>
                ) : (
                  recentMessages.map((msg) => {
                    const isUser = msg.senderType === "USER";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[90%] rounded-[2px] border px-3 py-2 space-y-1.5 ${
                            isUser
                              ? "border-ink bg-ink text-accent-foreground"
                              : "border-border-strong bg-surface text-foreground"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-xs opacity-75">
                            <span>{msg.senderName}</span>
                          </div>
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                          {msg.actionCards.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {msg.actionCards.map((card) => (
                                <span
                                  key={card.id}
                                  className="font-mono text-xs px-1.5 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold"
                                >
                                  {card.title}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {chatError && (
                <div
                  role="alert"
                  className="border-t border-destructive bg-destructive/10 px-3 py-1.5 text-xs text-destructive shrink-0"
                >
                  {chatError}
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="border-t border-border bg-surface p-2.5 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                  maxLength={2000}
                  placeholder="Tanya ide campaign atau status..."
                  aria-label="Pesan ke Showcaller Mini Chat"
                  className="flex-1 min-w-0 min-h-[40px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Kirim ke Showcaller"
                  className="neo-btn min-h-[40px] bg-primary text-primary-foreground px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{sending ? "..." : "Kirim"}</span>
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {/* Floating Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Tutup Showcaller Pulse" : "Buka Showcaller Pulse"}
        aria-expanded={open}
        className="neo-btn min-h-[44px] bg-primary text-primary-foreground px-4 py-2.5 inline-flex items-center gap-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-ring"
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span className="font-display uppercase tracking-wide">Showcaller</span>
        {badgeCount > 0 && (
          <span className="font-mono px-1.5 py-0.5 rounded-[2px] bg-signal text-signal-foreground border border-ink font-bold tabular-nums">
            {badgeCount}
          </span>
        )}
      </button>
    </div>
  );
}
