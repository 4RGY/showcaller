"use client";

import React, { useMemo, useState } from "react";
import { MessageSquarePlus, Search, X } from "lucide-react";
import { ChannelLogo } from "@/components/ChannelLogo";
import { fmtPercent } from "@/lib/format";
import type {
  BrandRecord,
  CampaignRecord,
  ConnectedAccountRecord,
  ConversationRecord,
  MessageRecord,
} from "@/lib/types";
import { getInitials, groupConversationsBySection } from "@/components/chat/chat-helpers";

interface ChatRoomSidebarProps {
  conversations: ConversationRecord[];
  campaigns: CampaignRecord[];
  messages: MessageRecord[];
  connectedAccounts: ConnectedAccountRecord[];
  brand: BrandRecord;
  activeConversationId: string | undefined;
  onSelectConversation: (conversationId: string) => void;
  onCreateCampaign: (payload: {
    title: string;
    briefText: string;
    budgetIdr: number | null;
  }) => Promise<boolean>;
  creatingCamp: boolean;
}

const UMKM_TEMPLATES = [
  {
    label: "Promo Gajian",
    title: "Promo Gajian Hemat Akhir Bulan",
    brief: "Paket bundle 2 produk utama, diskon aman margin, target pelanggan tetap, kuota 40 voucher, periode 5 hari.",
    budget: "500000",
  },
  {
    label: "Bundle Mahasiswa",
    title: "Paket Hemat Mahasiswa & Pelajar",
    brief: "Bundle 2 item harga spesial jam sore (15.00-19.00 WIB), target mahasiswa sekitar, kuota 30 voucher, periode 3 hari.",
    budget: "350000",
  },
  {
    label: "Flash Sale Weekend",
    title: "Flash Sale Akhir Pekan",
    brief: "Promo terbatas Sabtu-Minggu dengan kode voucher unik, target pembeli baru area lokal, kuota 25 voucher, periode 2 hari.",
    budget: "300000",
  },
  {
    label: "Promo Hari Raya",
    title: "Paket Spesial Hari Raya",
    brief: "Paket hampers / beli lebih hemat untuk keluarga & kirim ke teman, target pelanggan aktif, kuota 35 paket, periode 7 hari.",
    budget: "600000",
  },
];

export function ChatRoomSidebar({
  conversations,
  campaigns,
  messages,
  connectedAccounts,
  brand,
  activeConversationId,
  onSelectConversation,
  onCreateCampaign,
  creatingCamp,
}: ChatRoomSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [newCampOpen, setNewCampOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBrief, setNewBrief] = useState("");
  const [newBudget, setNewBudget] = useState("400000");

  const sections = useMemo(
    () => groupConversationsBySection(conversations, campaigns, messages, searchQuery),
    [campaigns, conversations, messages, searchQuery]
  );

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBrief.trim()) return;
    const created = await onCreateCampaign({
      title: newTitle.trim(),
      briefText: newBrief.trim(),
      budgetIdr: newBudget ? Number(newBudget) : null,
    });
    if (created) {
      setNewTitle("");
      setNewBrief("");
      setNewCampOpen(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-surface">
      <div className="p-3.5 border-b border-border space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
              Room Campaign
            </h2>
            <p className="text-[11px] font-mono text-muted-foreground tabular-nums">
              {conversations.length} room tersedia
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNewCampOpen((v) => !v)}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{newCampOpen ? "Tutup" : "Room Baru"}</span>
          </button>
        </div>

        {newCampOpen && (
          <form
            onSubmit={handleSubmitNew}
            className="rounded-[2px] border border-border-strong bg-surface-subtle/50 p-3 space-y-2.5 text-xs"
          >
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] uppercase text-muted-foreground">
                Template Cepat UMKM
              </p>
              <div className="flex flex-wrap gap-1.5">
                {UMKM_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setNewTitle(tpl.title);
                      setNewBrief(tpl.brief);
                      setNewBudget(tpl.budget);
                    }}
                    className="rounded-[2px] border border-border-strong bg-surface px-2 py-1 text-[11px] font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="new-room-title" className="block font-medium text-foreground">
                Nama Room Campaign
              </label>
              <input
                id="new-room-title"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Mis. Promo Gajian Kopi Susu"
                className="w-full min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-base sm:text-sm text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="new-room-brief" className="block font-medium text-foreground">
                Brief Awal
              </label>
              <textarea
                id="new-room-brief"
                rows={2}
                required
                value={newBrief}
                onChange={(e) => setNewBrief(e.target.value)}
                placeholder="Produk, target audiens, promo, kuota"
                className="w-full rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-base sm:text-sm text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="new-room-budget" className="block font-medium text-foreground">
                Estimasi Budget (IDR)
              </label>
              <input
                id="new-room-budget"
                type="number"
                inputMode="numeric"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                placeholder="400000"
                className="w-full min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 font-mono text-base sm:text-sm text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <button
              type="submit"
              disabled={creatingCamp}
              className="neo-btn w-full min-h-[44px] sm:min-h-[38px] bg-primary py-2 font-bold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {creatingCamp ? "Membuat Room..." : "Buat Room & Mulai"}
            </button>
          </form>
        )}

        {conversations.length > 0 && (
          <div className="relative">
            <label htmlFor="chat-room-search" className="sr-only">
              Cari room campaign
            </label>
            <Search
              className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="chat-room-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari room atau status..."
              className="w-full min-h-[44px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-input pl-8 pr-8 py-1.5 text-base sm:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian room"
                onClick={() => setSearchQuery("")}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Room Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 min-h-0">
        {conversations.length === 0 ? (
          <div className="rounded-[2px] border border-dashed border-border-strong bg-background p-4 text-xs text-muted-foreground space-y-2">
            <p className="font-semibold text-foreground">Belum ada room campaign</p>
            <p className="leading-relaxed">
              Klik tombol Room Baru di atas untuk membuka ruang diskusi campaign pertama.
            </p>
          </div>
        ) : sections.length === 0 ? (
          <div className="rounded-[2px] border border-border bg-background p-4 text-xs text-muted-foreground space-y-2">
            <p className="font-semibold text-foreground">Room tidak ditemukan</p>
            <p>Tidak ada room campaign yang cocok dengan &quot;{searchQuery}&quot;.</p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="font-mono font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
            >
              Reset pencarian
            </button>
          </div>
        ) : (
          sections.map((section) => (
            <div key={section.key} className="space-y-1.5">
              <div className="px-1 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                <span>{section.title}</span>
                <span className="tabular-nums">{section.items.length}</span>
              </div>

              <div className="space-y-1.5">
                {section.items.map((item) => {
                  const isSelected = activeConversationId === item.conversation.id;
                  const initials = getInitials(item.conversation.title);
                  const statusDotColor =
                    item.statusTone === "ok"
                      ? "bg-success"
                      : item.statusTone === "warn"
                        ? "bg-signal"
                        : "bg-muted-foreground";

                  return (
                    <button
                      key={item.conversation.id}
                      type="button"
                      onClick={() => onSelectConversation(item.conversation.id)}
                      aria-current={isSelected ? "true" : undefined}
                      className={`w-full min-h-[56px] text-left rounded-[2px] border p-2.5 transition-colors flex items-start gap-2.5 focus-visible:outline-2 focus-visible:outline-ring ${
                        isSelected
                          ? "border-border-strong border-l-[3px] border-l-primary bg-surface-subtle"
                          : "border-border bg-background hover:border-border-strong hover:bg-surface-subtle/40"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-7 w-7 shrink-0 rounded-[2px] border text-[11px] font-mono font-bold flex items-center justify-center mt-0.5 ${
                          isSelected
                            ? "border-ink bg-primary text-primary-foreground"
                            : "border-border-strong bg-surface text-foreground"
                        }`}
                      >
                        {initials}
                      </span>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs truncate ${
                              isSelected
                                ? "font-bold text-foreground"
                                : "font-semibold text-foreground"
                            }`}
                          >
                            {item.conversation.title}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                            {item.messageCount}
                          </span>
                        </div>

                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.lastSenderName
                            ? `${item.lastSenderName}: ${item.lastMessagePreview}`
                            : item.lastMessagePreview}
                        </p>

                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
                          <span
                            className={`h-1.5 w-1.5 rounded-full shrink-0 ${statusDotColor}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.statusLabel}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Compact Brand Context Footer */}
      <div className="border-t border-border bg-surface-subtle/30 px-3.5 py-3 space-y-2 shrink-0 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono uppercase text-[11px] text-muted-foreground">
            Batas Margin
          </span>
          <span className="font-mono font-bold tabular-nums text-foreground">
            Min {fmtPercent(brand.minMarginPct ?? 30)}
          </span>
        </div>

        {connectedAccounts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {connectedAccounts.map((acc) => (
              <span
                key={acc.id}
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] ${
                  acc.mode === "LIVE" || acc.mode === "TESTER"
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-border-strong bg-surface text-muted-foreground"
                }`}
              >
                <ChannelLogo platform={acc.platform} size="xs" />
                <span className="capitalize">{acc.platform}</span>
                <span>{acc.mode}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
