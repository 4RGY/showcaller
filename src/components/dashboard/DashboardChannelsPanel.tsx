"use client";

import React, { useState } from "react";
import { Radio, ShieldAlert } from "lucide-react";
import { ChannelLogo } from "@/components/ChannelLogo";
import type { ConnectedAccountRecord, IntegrationMode } from "@/lib/types";

export type ChannelPlatform = "instagram" | "threads" | "tiktok" | "whatsapp";

const PLATFORM_LABELS: Record<ChannelPlatform, string> = {
  instagram: "Instagram",
  threads: "Threads",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
};

interface DashboardChannelsPanelProps {
  brandName: string;
  connectedAccounts: ConnectedAccountRecord[];
  showAddChannel: boolean;
  onToggleAddChannel: () => void;
  canAddChannel: boolean;
  canToggleChannel: boolean;
  channelBusy: boolean;
  togglingId: string | null;
  channelFeedback: { ok: boolean; text: string } | null;
  onAddChannel: (payload: {
    platform: ChannelPlatform;
    accountHandle: string;
    mode: Exclude<IntegrationMode, "UNCONNECTED">;
    accessScope: string;
  }) => Promise<boolean>;
  onToggleAccount: (accountId: string, connect: boolean) => Promise<void>;
}

export function DashboardChannelsPanel({
  brandName,
  connectedAccounts,
  showAddChannel,
  onToggleAddChannel,
  canAddChannel,
  canToggleChannel,
  channelBusy,
  togglingId,
  channelFeedback,
  onAddChannel,
  onToggleAccount,
}: DashboardChannelsPanelProps) {
  const [platform, setPlatform] = useState<ChannelPlatform>("instagram");
  const [accountHandle, setAccountHandle] = useState("");
  const [integrationMode, setIntegrationMode] =
    useState<Exclude<IntegrationMode, "UNCONNECTED">>("SANDBOX");
  const [accessScope, setAccessScope] = useState("");
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);

  const connectedCount = connectedAccounts.filter((a) => a.isConnected).length;
  const totalChannels = connectedAccounts.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddChannel) return;
    const saved = await onAddChannel({
      platform,
      accountHandle,
      mode: integrationMode,
      accessScope,
    });
    if (saved) {
      setAccountHandle("");
      setAccessScope("");
    }
  };

  return (
    <section id="kanal-brand-panel" className="editorial-frame bg-surface flex flex-col h-full">
      <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Kanal Brand
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-[2px] border border-ink bg-signal px-2 py-0.5 font-mono text-xs font-bold text-signal-foreground tabular-nums">
            {connectedCount}/{totalChannels} AKTIF
          </span>
          <button
            type="button"
            onClick={onToggleAddChannel}
            className="min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-surface px-3 py-1 font-mono text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
          >
            {showAddChannel ? "Tutup" : "+ Tambah"}
          </button>
        </div>
      </div>

      <div className="p-5 space-y-4 flex-1">
        {channelFeedback && (
          <div
            role="status"
            className={`rounded-[2px] border px-3 py-2 text-xs ${
              channelFeedback.ok
                ? "border-success/40 bg-success/10 text-foreground"
                : "border-destructive/40 bg-destructive/10 text-destructive"
            }`}
          >
            {channelFeedback.text}
          </div>
        )}

        {showAddChannel && (
          <div className="rounded-[2px] border border-border bg-surface-subtle/50 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="font-mono text-xs font-bold uppercase text-foreground">
                Tambah Kanal Brand Baru
              </span>
              <span className="text-xs font-mono text-muted-foreground">{brandName}</span>
            </div>

            {!canAddChannel ? (
              <div className="rounded-[2px] border border-warning/40 bg-warning/10 p-3 text-xs text-warning flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Peran Designer hanya dapat melihat daftar kanal. Ganti ke Marketer atau Owner untuk menambah kanal baru.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="kanal-platform" className="block font-medium text-foreground mb-1">
                      Platform
                    </label>
                    <select
                      id="kanal-platform"
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value as ChannelPlatform)}
                      className="w-full min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-foreground focus:outline-none focus:border-primary"
                    >
                      <option value="instagram">{PLATFORM_LABELS.instagram}</option>
                      <option value="threads">{PLATFORM_LABELS.threads}</option>
                      <option value="tiktok">{PLATFORM_LABELS.tiktok}</option>
                      <option value="whatsapp">{PLATFORM_LABELS.whatsapp}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="kanal-mode" className="block font-medium text-foreground mb-1">
                      Mode Integrasi
                    </label>
                    <select
                      id="kanal-mode"
                      value={integrationMode}
                      onChange={(e) =>
                        setIntegrationMode(
                          e.target.value as Exclude<IntegrationMode, "UNCONNECTED">
                        )
                      }
                      className="w-full min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-foreground focus:outline-none focus:border-primary"
                    >
                      <option value="SANDBOX">SANDBOX</option>
                      <option value="TESTER">TESTER</option>
                      <option value="LIVE">LIVE</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="kanal-handle" className="block font-medium text-foreground mb-1">
                    Handle / Nomor Kanal
                  </label>
                  <input
                    id="kanal-handle"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={accountHandle}
                    onChange={(e) => setAccountHandle(e.target.value)}
                    placeholder={platform === "whatsapp" ? "+6281234567890" : "@brandkamu.id"}
                    className="w-full min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 font-mono text-foreground focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label htmlFor="kanal-scope" className="block font-medium text-foreground mb-1">
                    Scope Akses (opsional)
                  </label>
                  <input
                    id="kanal-scope"
                    type="text"
                    maxLength={120}
                    value={accessScope}
                    onChange={(e) => setAccessScope(e.target.value)}
                    placeholder="Kosongkan untuk scope standar platform"
                    className="w-full min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-foreground focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onToggleAddChannel}
                    className="min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-border-strong bg-surface px-3.5 py-1.5 font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={channelBusy}
                    className="min-h-[44px] sm:min-h-[40px] rounded-[2px] border border-ink bg-primary px-4 py-1.5 font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {channelBusy ? "Menyimpan..." : "Simpan Kanal"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {connectedAccounts.length === 0 ? (
          <div className="rounded-[2px] border border-dashed border-border-strong bg-background p-4 text-xs text-muted-foreground">
            Belum ada kanal terhubung di workspace ini. Klik Tambah untuk menghubungkan Instagram, Threads, TikTok, atau WhatsApp.
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border max-h-80 overflow-y-auto">
            {connectedAccounts.map((acc) => (
              <div
                key={acc.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ChannelLogo platform={acc.platform} size="sm" />
                    <span className="font-mono font-bold uppercase px-1.5 py-0.5 rounded-[2px] border border-border-strong bg-surface-subtle text-foreground">
                      {acc.platform}
                    </span>
                    <span className="font-mono font-semibold text-foreground truncate">
                      {acc.accountHandle}
                    </span>
                    <span
                      className={`font-mono px-1.5 py-0.5 rounded-[2px] border text-xs ${
                        acc.mode === "LIVE"
                          ? "border-success/40 text-success bg-success/10"
                          : acc.mode === "TESTER"
                            ? "border-warning/40 text-warning bg-warning/10"
                            : "border-border-strong text-muted-foreground bg-background"
                      }`}
                    >
                      {acc.mode}
                    </span>
                  </div>
                  <p className="text-muted-foreground truncate">
                    Scope: {acc.accessScope || "Standar"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono text-xs font-bold ${
                      acc.isConnected ? "text-success" : "text-muted-foreground"
                    }`}
                  >
                    {acc.isConnected ? "AKTIF" : "NONAKTIF"}
                  </span>

                  {acc.isConnected && confirmDisconnectId === acc.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canToggleChannel || togglingId === acc.id}
                        onClick={async () => {
                          await onToggleAccount(acc.id, false);
                          setConfirmDisconnectId(null);
                        }}
                        className="min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-destructive bg-destructive px-2.5 py-1 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {togglingId === acc.id ? "..." : "Ya, Putuskan"}
                      </button>
                      <button
                        type="button"
                        disabled={togglingId === acc.id}
                        onClick={() => setConfirmDisconnectId(null)}
                        className="min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canToggleChannel || togglingId === acc.id}
                      title={
                        canToggleChannel
                          ? "Ubah status koneksi kanal"
                          : "Khusus Owner/Admin untuk memutus atau menghubungkan kanal"
                      }
                      onClick={() => {
                        if (acc.isConnected) {
                          setConfirmDisconnectId(acc.id);
                        } else {
                          void onToggleAccount(acc.id, true);
                        }
                      }}
                      className="min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-surface px-3 py-1 text-xs font-medium text-foreground hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {togglingId === acc.id
                        ? "..."
                        : acc.isConnected
                          ? "Putuskan"
                          : "Hubungkan"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
