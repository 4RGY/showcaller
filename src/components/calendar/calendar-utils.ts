import type {
  ConnectedAccountRecord,
  ContentItemRecord,
  ContentStatus,
  DesignTaskRecord,
} from "@/lib/types";

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export const WEEKDAY_SHORT_MON_FIRST = [
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
  "Min",
] as const;

export type AgendaTone = "signal" | "primary" | "success" | "ink";

export type PlatformFilter = "all" | "instagram" | "tiktok" | "whatsapp" | "threads";

export interface WibParts {
  year: number;
  month: number; // 0-indexed (0..11)
  day: number; // 1..31
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0=Sun..6=Sat
  dateKey: string; // YYYY-MM-DD
}

export interface CalendarCell {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  inCurrentMonth: boolean;
}

export interface CalendarAgendaItem {
  id: string;
  sourceId: string;
  kind: "CONTENT" | "DESIGN_DEADLINE";
  title: string;
  platform: string;
  subtitle: string;
  iso: string | null;
  dateKey: string | null;
  timeLabel: string;
  sortMinutes: number;
  status: ContentStatus;
  tone: AgendaTone;
  versionLabel?: string;
  accountMode?: string;
}

export const AGENDA_LEGEND: Array<{
  tone: AgendaTone;
  label: string;
  description: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    tone: "signal",
    label: "Design & Draft",
    description: "Draf konten, produksi visual, dan QC",
    dotClass: "bg-signal border border-ink",
    badgeClass: "border-ink bg-signal/25 text-foreground",
  },
  {
    tone: "primary",
    label: "Menunggu Approval",
    description: "Butuh persetujuan Owner sebelum tayang",
    dotClass: "bg-primary border border-ink",
    badgeClass: "border-primary/40 bg-primary/10 text-primary",
  },
  {
    tone: "success",
    label: "Terjadwal / Tayang",
    description: "Terkunci hash dan siap atau sudah terbit",
    dotClass: "bg-success border border-ink",
    badgeClass: "border-success/40 bg-success/10 text-success",
  },
  {
    tone: "ink",
    label: "Revisi / Tertahan",
    description: "Perlu revisi, ditunda, atau gagal",
    dotClass: "bg-ink",
    badgeClass: "border-destructive/40 bg-destructive/10 text-destructive",
  },
];

export function getToneForStatus(status: ContentStatus): AgendaTone {
  if (status === "MENUNGGU_APPROVAL") return "primary";
  if (
    status === "TERJADWAL" ||
    status === "PUBLISHING" ||
    status === "TAYANG" ||
    status === "SANDBOX"
  ) {
    return "success";
  }
  if (
    status === "PERLU_REVISI" ||
    status === "DITOLAK" ||
    status === "DITUNDA" ||
    status === "GAGAL" ||
    status === "TIDAK_PASTI"
  ) {
    return "ink";
  }
  return "signal";
}

export function getToneMeta(tone: AgendaTone) {
  return AGENDA_LEGEND.find((l) => l.tone === tone) ?? AGENDA_LEGEND[0];
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toWibParts(date: Date): WibParts {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const year = wib.getUTCFullYear();
  const month = wib.getUTCMonth();
  const day = wib.getUTCDate();
  const hour = wib.getUTCHours();
  const minute = wib.getUTCMinutes();
  const second = wib.getUTCSeconds();
  const weekday = wib.getUTCDay();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateKey: `${year}-${pad2(month + 1)}-${pad2(day)}`,
  };
}

export function parseIsoToWib(iso: string | null | undefined): WibParts | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return toWibParts(parsed);
}

export function formatWibClock(parts: WibParts | null): string {
  if (!parts) return "--:--:-- WIB";
  return `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)} WIB`;
}

export function formatWibDateShort(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return `${pad2(d)} ${MONTH_SHORT_ID[m - 1] ?? ""} ${y}`;
}

export function formatWibDateLong(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return `${d} ${MONTH_NAMES_ID[m - 1] ?? ""} ${y}`;
}

export function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDayUtc = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  // Monday-first index: Sun(0) -> 6, Mon(1) -> 0, ... Sat(6) -> 5
  const startOffset = (firstDayUtc.getUTCDay() + 6) % 7;
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarCell[] = [];
  for (let idx = 0; idx < totalCells; idx++) {
    const cellDate = new Date(Date.UTC(year, month, 1 - startOffset + idx));
    const cy = cellDate.getUTCFullYear();
    const cm = cellDate.getUTCMonth();
    const cd = cellDate.getUTCDate();
    cells.push({
      dateKey: `${cy}-${pad2(cm + 1)}-${pad2(cd)}`,
      year: cy,
      month: cm,
      day: cd,
      inCurrentMonth: cy === year && cm === month,
    });
  }
  return cells;
}

export function buildCalendarAgendaItems(params: {
  contentItems: ContentItemRecord[];
  designTasks: DesignTaskRecord[];
  connectedAccounts: ConnectedAccountRecord[];
}): CalendarAgendaItem[] {
  const accountMap = new Map(params.connectedAccounts.map((a) => [a.id, a]));
  const items: CalendarAgendaItem[] = [];

  for (const item of params.contentItems) {
    const wib = parseIsoToWib(item.scheduledAt);
    const acc = item.targetAccountId ? accountMap.get(item.targetAccountId) : undefined;
    items.push({
      id: `content-${item.id}`,
      sourceId: item.id,
      kind: "CONTENT",
      title: item.title,
      platform: item.platform,
      subtitle: `${acc?.accountHandle ?? item.platform.toUpperCase()} · ${acc?.mode ?? "SANDBOX"}`,
      iso: item.scheduledAt,
      dateKey: wib?.dateKey ?? null,
      timeLabel: wib ? `${pad2(wib.hour)}:${pad2(wib.minute)} WIB` : "Belum diatur",
      sortMinutes: wib ? wib.hour * 60 + wib.minute : 9999,
      status: item.status,
      tone: getToneForStatus(item.status),
      versionLabel: `v${item.version}`,
      accountMode: acc?.mode ?? "SANDBOX",
    });
  }

  for (const task of params.designTasks) {
    if (!task.deadline) continue;
    const wib = parseIsoToWib(task.deadline);
    if (!wib) continue;
    items.push({
      id: `design-${task.id}`,
      sourceId: task.id,
      kind: "DESIGN_DEADLINE",
      title: `Deadline Design: ${task.brief.keyMessage}`,
      platform: task.targetPlatform,
      subtitle: `PIC: ${task.assignedToName} · Rasio ${task.targetRatio}`,
      iso: task.deadline,
      dateKey: wib.dateKey,
      timeLabel: `${pad2(wib.hour)}:${pad2(wib.minute)} WIB`,
      sortMinutes: wib.hour * 60 + wib.minute,
      status: task.status,
      tone: getToneForStatus(task.status),
      versionLabel: `v${task.currentVersion}`,
    });
  }

  return items.sort((a, b) => {
    if (a.dateKey && b.dateKey && a.dateKey !== b.dateKey) {
      return a.dateKey.localeCompare(b.dateKey);
    }
    if (a.dateKey && !b.dateKey) return -1;
    if (!a.dateKey && b.dateKey) return 1;
    return a.sortMinutes - b.sortMinutes;
  });
}
