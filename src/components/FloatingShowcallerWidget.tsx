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
  Sparkles,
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

  if (!snapshot || pathname === `${basePath}/chat`) {
    return null;
  }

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
      {/* Collapsed Notification Bubble */}
      {!open && !bubbleDismissed && (
        <div className="w-[min(276px,calc(100vw-2rem))] sm:w-[320px] neo-card bg-surface p-2.5 sm:p-3 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5 mb-2">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-primary">
              <Bell className="h-3.5 w-3.5" />
              <span>Kabar Showcaller</span>
            </span>
            <button
              type="button"
              aria-label="Tutup kabar Showcaller"
              onClick={() => setBubbleDismissed(true)}
              className="text-muted-foreground hover:text-foreground p-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setTab("pulse");
            }}
            className="text-left w-full group space-y-1.5"
          >
            <p className="text-foreground leading-snug">{pulseHeadline}</p>
            <p className="font-mono font-bold text-primary inline-flex items-center gap-1 group-hover:underline">
              <span>Buka Kabar &amp; Ide</span>
              <ArrowUpRight className="h-3 w-3" />
            </p>
          </button>
        </div>
      )}

      {/* Expanded Floating Drawer */}
      {open && (
        <section
          aria-label="Showcaller Mini Chatbot"
          className="w-[min(380px,calc(100vw-2rem))] h-[min(520px,calc(100vh-6rem))] neo-card bg-surface flex flex-col overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="border-b-2 border-ink bg-ink text-accent-foreground px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center bg-primary text-primary-foreground font-mono text-xs font-bold border border-surface">
                  SC
                </span>
                <p className="font-display text-xs font-bold uppercase tracking-wider truncate">
                  SHOWCALLER PULSE
                </p>
              </div>
              <p className="text-xs font-mono opacity-80 truncate mt-0.5">
                {snapshot.brand.name}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href={`${basePath}/chat`}
                className="border border-surface/40 px-2 py-1 text-xs font-mono hover:bg-primary hover:text-primary-foreground"
              >
                Full Chat
              </Link>
              <button
                type="button"
                aria-label="Tutup panel Showcaller"
                onClick={() => setOpen(false)}
                className="p-1 hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Drawer Tabs */}
          <div className="grid grid-cols-2 border-b border-ink bg-background text-xs font-mono shrink-0">
            <button
              type="button"
              onClick={() => setTab("pulse")}
              className={`py-2 font-bold flex items-center justify-center gap-1.5 ${
                tab === "pulse"
                  ? "bg-signal text-signal-foreground border-b-2 border-ink"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Kabar &amp; Ide</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("chat")}
              className={`py-2 font-bold border-l border-ink flex items-center justify-center gap-1.5 ${
                tab === "chat"
                  ? "bg-signal text-signal-foreground border-b-2 border-ink"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Mini Chat ({recentMessages.length})</span>
            </button>
          </div>

          {/* Tab Content */}
          {tab === "pulse" ? (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
              {/* Kabar Terbaru Card */}
              <div className="border border-ink bg-background p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold uppercase text-primary">
                    Kabar Terbaru
                  </span>
                  {latestRun && (
                    <span className="font-mono px-1.5 py-0.5 border border-border-strong bg-surface text-xs">
                      {latestRun.hitlGateStatus}
                    </span>
                  )}
                </div>
                <p className="text-foreground leading-relaxed">{pulseHeadline}</p>
                <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs text-muted-foreground">
                  <span>Approval: {pendingApprovals}</span>
                  <span>|</span>
                  <span>Design: {pendingDesigns}</span>
                  {latestRun && (
                    <>
                      <span>|</span>
                      <span>{fmtWib(latestRun.createdAt)}</span>
                    </>
                  )}
                </div>
              </div>

              {latestInsight && (
                <div className="border border-border bg-background p-3 space-y-1.5">
                  <p className="font-mono font-bold uppercase text-foreground">
                    Saran Iterasi Terakhir
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    {latestInsight.recommendedAction}
                  </p>
                </div>
              )}

              {/* Ide Cepat */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-mono font-bold uppercase text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Ide Cepat (Klik untuk Tanya Agent)</span>
                </div>
                {quickIdeas.map((idea) => (
                  <button
                    key={idea.title}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendMessage(idea.prompt)}
                    className="w-full text-left border border-ink bg-surface p-2.5 hover:bg-signal hover:text-signal-foreground transition-colors flex items-center justify-between gap-2 disabled:opacity-50"
                  >
                    <span className="font-semibold">{idea.title}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs bg-background/50">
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
                          className={`max-w-[90%] border px-3 py-2 space-y-1.5 ${
                            isUser
                              ? "border-ink bg-ink text-accent-foreground"
                              : "border-ink bg-surface text-foreground"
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
                                  className="font-mono text-xs px-1.5 py-0.5 border border-ink bg-signal text-signal-foreground font-bold"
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
                <div className="border-t border-destructive bg-destructive/10 px-3 py-1.5 text-xs text-destructive shrink-0">
                  {chatError}
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="border-t-2 border-ink bg-surface p-2.5 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                  maxLength={2000}
                  placeholder="Tanya ide campaign atau status..."
                  aria-label="Pesan ke Showcaller Mini Chat"
                  className="flex-1 min-w-0 border border-ink bg-input px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Kirim ke Showcaller"
                  className="neo-btn bg-primary text-primary-foreground px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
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
        className="neo-btn bg-primary text-primary-foreground px-3.5 py-2.5 inline-flex items-center gap-2 text-xs font-bold"
      >
        <MessageSquare className="h-4 w-4" />
        <span className="font-display uppercase tracking-wide">Showcaller</span>
        {badgeCount > 0 && (
          <span className="font-mono px-1.5 py-0.2 bg-signal text-signal-foreground border border-ink font-bold tabular-nums">
            {badgeCount}
          </span>
        )}
      </button>
    </div>
  );
}
