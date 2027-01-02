import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  createCampaignWithStarterItems,
  deleteProduct,
  getWorkspaceSnapshotForRoles,
  inviteMember,
  listUserWorkspaces,
  registerUserWithWorkspace,
  updateCampaignStatus,
  upsertProduct,
} from "@/lib/store";

describe("Workspace Operations: Product Delete, Campaign Archive & Multi-Workspace", () => {
  it("supports deleting product with Designer RBAC guard, archiving/restoring campaign, and listing multiple workspaces", async () => {
    const ts = Date.now();
    const owner1Email = `ops-owner1-${ts}@showcaller.test`;
    const owner2Email = `ops-owner2-${ts}@showcaller.test`;

    const reg1 = await registerUserWithWorkspace({
      email: owner1Email,
      password: "Password123",
      fullName: "Owner Satu",
      workspaceName: "Workspace Satu",
      brandName: "Brand Satu",
    });
    expect(reg1.ok).toBe(true);
    if (!reg1.ok) return;

    const reg2 = await registerUserWithWorkspace({
      email: owner2Email,
      password: "Password123",
      fullName: "Owner Dua",
      workspaceName: "Workspace Dua",
      brandName: "Brand Dua",
    });
    expect(reg2.ok).toBe(true);
    if (!reg2.ok) return;

    const ws1 = reg1.user.workspaceId;
    const brand1 = reg1.user.brandId;
    const ws2 = reg2.user.workspaceId;
    const brand2 = reg2.user.brandId;

    try {
      // 1. Add and delete product
      const addProd = await upsertProduct({
        workspaceId: ws1,
        brandId: brand1,
        name: "Produk Uji Hapus",
        priceIdr: 25000,
        hppIdr: 10000,
        stock: 20,
        dailyCapacity: 10,
        promoTerms: "Uji",
        actorName: reg1.user.fullName,
        actorRoles: reg1.user.roles,
      });
      expect(addProd.ok).toBe(true);

      const snapBeforeDel = await getWorkspaceSnapshotForRoles(reg1.user.roles, ws1, brand1);
      const prod = snapBeforeDel.products.find((p) => p.name === "Produk Uji Hapus");
      expect(prod).toBeDefined();
      if (!prod) return;

      // Designer cannot delete product
      const delDenied = await deleteProduct({
        workspaceId: ws1,
        brandId: brand1,
        productId: prod.id,
        actorName: "Desainer",
        actorRoles: ["DESIGNER"],
      });
      expect(delDenied.ok).toBe(false);
      if (!delDenied.ok) expect(delDenied.statusCode).toBe(403);

      // Owner deletes product
      const delOk = await deleteProduct({
        workspaceId: ws1,
        brandId: brand1,
        productId: prod.id,
        actorName: reg1.user.fullName,
        actorRoles: reg1.user.roles,
      });
      expect(delOk.ok).toBe(true);

      const snapAfterDel = await getWorkspaceSnapshotForRoles(reg1.user.roles, ws1, brand1);
      expect(snapAfterDel.products.some((p) => p.id === prod.id)).toBe(false);
      expect(snapAfterDel.auditLogs.some((l) => l.action === "PRODUCT_DELETED")).toBe(true);

      // 2. Archive and restore campaign room
      const camp = await createCampaignWithStarterItems({
        workspaceId: ws1,
        brandId: brand1,
        title: "Campaign Uji Arsip",
        briefText: "Promo akhir pekan 20%",
        budgetIdr: 300000,
        quota: 25,
        periodDays: 3,
        actorName: reg1.user.fullName,
        actorRoles: reg1.user.roles,
      });
      expect(camp.ok).toBe(true);
      if (!camp.ok) return;

      const archiveRes = await updateCampaignStatus({
        workspaceId: ws1,
        brandId: brand1,
        campaignId: camp.campaignId,
        status: "SELESAI",
        actorName: reg1.user.fullName,
        actorRoles: reg1.user.roles,
      });
      expect(archiveRes.ok).toBe(true);

      const snapArchived = await getWorkspaceSnapshotForRoles(reg1.user.roles, ws1, brand1);
      expect(snapArchived.campaigns.find((c) => c.id === camp.campaignId)?.status).toBe("SELESAI");

      const restoreRes = await updateCampaignStatus({
        workspaceId: ws1,
        brandId: brand1,
        campaignId: camp.campaignId,
        status: "DRAFT_BRIEF",
        actorName: reg1.user.fullName,
        actorRoles: reg1.user.roles,
      });
      expect(restoreRes.ok).toBe(true);

      const snapRestored = await getWorkspaceSnapshotForRoles(reg1.user.roles, ws1, brand1);
      expect(snapRestored.campaigns.find((c) => c.id === camp.campaignId)?.status).toBe("DRAFT_BRIEF");

      // 3. Multi-workspace membership listing
      const invToWs2 = await inviteMember({
        workspaceId: ws2,
        brandId: brand2,
        email: owner1Email,
        fullName: reg1.user.fullName,
        roles: ["MARKETER"],
        actorName: reg2.user.fullName,
        actorRoles: reg2.user.roles,
      });
      expect(invToWs2.ok).toBe(true);

      const list = await listUserWorkspaces(reg1.user.id);
      expect(list.length).toBe(2);
      expect(list.map((w) => w.workspaceId)).toEqual(expect.arrayContaining([ws1, ws2]));
    } finally {
      for (const workspaceId of [ws1, ws2]) {
        await prisma.auditLog.deleteMany({ where: { workspaceId } });
        await prisma.message.deleteMany({ where: { workspaceId } });
        await prisma.conversation.deleteMany({ where: { workspaceId } });
        await prisma.agentRun.deleteMany({ where: { workspaceId } });
        await prisma.designTask.deleteMany({ where: { workspaceId } });
        await prisma.contentItem.deleteMany({ where: { workspaceId } });
        await prisma.landingPage.deleteMany({ where: { workspaceId } });
        await prisma.campaign.deleteMany({ where: { workspaceId } });
        await prisma.connectedAccount.deleteMany({ where: { workspaceId } });
        await prisma.product.deleteMany({ where: { workspaceId } });
        await prisma.membership.deleteMany({ where: { workspaceId } });
        await prisma.brand.deleteMany({ where: { workspaceId } });
        await prisma.workspace.deleteMany({ where: { id: workspaceId } });
      }
      await prisma.user.deleteMany({ where: { email: { in: [owner1Email, owner2Email] } } });
    }
  });
});
