import crypto from "crypto";
import type { DemoPersonaKey, LeadRecord, MemberRole, ProductRecord } from "@/lib/types";

export function personaToRoles(persona: DemoPersonaKey): MemberRole[] {
  switch (persona) {
    case "OWNER":
      return ["ADMIN", "APPROVER"];
    case "MARKETER":
      return ["MARKETER"];
    case "DESIGNER":
      return ["DESIGNER"];
  }
}

export function personaDisplayName(persona: DemoPersonaKey): { name: string; title: string } {
  switch (persona) {
    case "OWNER":
      return { name: "Raka (Owner)", title: "Owner / Approver" };
    case "MARKETER":
      return { name: "Nadia (Marketer)", title: "Marketer" };
    case "DESIGNER":
      return { name: "Bima (Designer)", title: "Designer Manusia" };
  }
}

export function canViewSensitiveFinance(roles: MemberRole[]): boolean {
  return roles.some((r) => r === "ADMIN" || r === "APPROVER" || r === "MARKETER");
}

export function canApprove(roles: MemberRole[]): boolean {
  return roles.some((r) => r === "ADMIN" || r === "APPROVER");
}

export function canPublish(roles: MemberRole[]): boolean {
  return roles.some((r) => r === "ADMIN" || r === "APPROVER");
}

export function canUploadDesign(roles: MemberRole[]): boolean {
  return roles.some((r) => r === "DESIGNER" || r === "ADMIN");
}

export function canManageWorkspace(roles: MemberRole[]): boolean {
  return roles.includes("ADMIN");
}

export function sanitizeProductForRole(product: ProductRecord, roles: MemberRole[]): ProductRecord {
  if (canViewSensitiveFinance(roles)) {
    return product;
  }
  return {
    ...product,
    hppIdr: null,
    transactionFeeIdr: 0,
  };
}

export function sanitizeLeadsForRole(leads: LeadRecord[], roles: MemberRole[]): LeadRecord[] {
  if (canViewSensitiveFinance(roles)) {
    return leads;
  }
  return [];
}

export function computeContentVersionHash(payload: {
  assetVersion: number;
  copyText: string;
  targetAccountId: string | null;
  scheduledAt: string | null;
  landingPageId: string | null;
  maxBudgetIdr: number;
}): string {
  const canonical = JSON.stringify({
    assetVersion: payload.assetVersion,
    copyText: payload.copyText.trim(),
    targetAccountId: payload.targetAccountId ?? "",
    scheduledAt: payload.scheduledAt ?? "",
    landingPageId: payload.landingPageId ?? "",
    maxBudgetIdr: payload.maxBudgetIdr,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex").slice(0, 16);
}

export function assertTenantIsolation(
  resourceWorkspaceId: string,
  resourceBrandId: string,
  activeWorkspaceId: string,
  activeBrandId: string
): boolean {
  return resourceWorkspaceId === activeWorkspaceId && resourceBrandId === activeBrandId;
}
