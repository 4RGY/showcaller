import type { MemberRole } from "@/lib/types";

export type UiRoleKey = "ADMIN" | "MARKETER" | "DESIGNER";

export interface RoleCapabilities {
  isAdmin: boolean;
  isApprover: boolean;
  isMarketer: boolean;
  isDesigner: boolean;
  isDesignerOnly: boolean;
  canViewSensitiveFinance: boolean;
  canApprove: boolean;
  canPublish: boolean;
  canUploadDesign: boolean;
  canManageWorkspace: boolean;
}

export function getRoleCapabilities(roles: MemberRole[]): RoleCapabilities {
  const isAdmin = roles.includes("ADMIN");
  const isApprover = roles.includes("APPROVER");
  const isMarketer = roles.includes("MARKETER");
  const isDesigner = roles.includes("DESIGNER");

  return {
    isAdmin,
    isApprover,
    isMarketer,
    isDesigner,
    isDesignerOnly: isDesigner && !isAdmin && !isApprover && !isMarketer,
    canViewSensitiveFinance: isAdmin || isApprover || isMarketer,
    canApprove: isAdmin || isApprover,
    canPublish: isAdmin || isApprover,
    canUploadDesign: isAdmin || isDesigner,
    canManageWorkspace: isAdmin,
  };
}

export function toUiRoleKey(roles: MemberRole[]): UiRoleKey {
  if (roles.includes("ADMIN") || roles.includes("APPROVER")) return "ADMIN";
  if (roles.includes("DESIGNER")) return "DESIGNER";
  return "MARKETER";
}

export function uiRoleKeyToMemberRoles(role: UiRoleKey): MemberRole[] {
  switch (role) {
    case "ADMIN":
      return ["ADMIN", "APPROVER"];
    case "DESIGNER":
      return ["DESIGNER"];
    case "MARKETER":
      return ["MARKETER"];
  }
}

export function formatRoleBadge(roles: MemberRole[]): string {
  const isAdmin = roles.includes("ADMIN");
  const isApprover = roles.includes("APPROVER");
  const isMarketer = roles.includes("MARKETER");
  const isDesigner = roles.includes("DESIGNER");

  if (isAdmin || isApprover) return "Owner / Admin";
  if (isMarketer) return "Marketer";
  if (isDesigner) return "Designer";
  return roles.join(", ") || "Anggota";
}
