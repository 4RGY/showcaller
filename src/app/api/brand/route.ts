import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import {
  createConnectedAccount,
  deleteProduct,
  getWorkspaceSnapshotForRoles,
  toggleConnectedAccount,
  updateBrandProfile,
  upsertProduct,
} from "@/lib/store";

const BrandActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("updateBrand"),
    role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
    name: z.string().trim().min(2).max(100).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    region: z.string().trim().min(2).max(100).optional(),
    audience: z.string().trim().min(2).max(200).optional(),
    tone: z.string().trim().min(2).max(120).optional(),
    minMarginPct: z.number().min(0).max(95).optional(),
    maxBudgetIdr: z.number().min(0).optional(),
    forbiddenClaims: z.array(z.string()).optional(),
  }),
  z.object({
    action: z.literal("upsertProduct"),
    role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
    productId: z.string().optional(),
    name: z.string().trim().min(1),
    priceIdr: z.number().int().positive(),
    hppIdr: z.number().int().min(0).nullable(),
    stock: z.number().int().min(0).nullable(),
    dailyCapacity: z.number().int().min(0).nullable(),
    promoTerms: z.string().default(""),
  }),
  z.object({
    action: z.literal("deleteProduct"),
    role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
    productId: z.string().min(1),
  }),
  z.object({
    action: z.literal("toggleAccount"),
    role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
    accountId: z.string().min(1),
    connect: z.boolean(),
  }),
  z.object({
    action: z.literal("addAccount"),
    role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
    platform: z.enum(["instagram", "threads", "tiktok", "whatsapp"]),
    accountHandle: z.string().trim().min(2, "Handle kanal minimal 2 karakter").max(80),
    mode: z.enum(["LIVE", "TESTER", "SANDBOX"]).default("SANDBOX"),
    accessScope: z.string().trim().max(120).optional(),
    isConnected: z.boolean().optional(),
  }),
]);

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = BrandActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Payload brand tidak valid" },
      { status: 400 }
    );
  }

  const data = validated.data;
  const actor = await resolveActiveActor(data.role ?? null);

  if (data.action === "updateBrand") {
    const res = await updateBrandProfile({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      name: data.name,
      category: data.category,
      region: data.region,
      audience: data.audience,
      tone: data.tone,
      minMarginPct: data.minMarginPct,
      maxBudgetIdr: data.maxBudgetIdr,
      forbiddenClaims: data.forbiddenClaims,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });
  } else if (data.action === "upsertProduct") {
    const res = await upsertProduct({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      productId: data.productId,
      name: data.name,
      priceIdr: data.priceIdr,
      hppIdr: data.hppIdr,
      stock: data.stock,
      dailyCapacity: data.dailyCapacity,
      promoTerms: data.promoTerms,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });
  } else if (data.action === "deleteProduct") {
    const res = await deleteProduct({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      productId: data.productId,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });
  } else if (data.action === "addAccount") {
    const res = await createConnectedAccount({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      platform: data.platform,
      accountHandle: data.accountHandle,
      mode: data.mode,
      accessScope: data.accessScope,
      isConnected: data.isConnected,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });
  } else {
    const res = await toggleConnectedAccount({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      accountId: data.accountId,
      connect: data.connect,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  return NextResponse.json({
    ok: true,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
