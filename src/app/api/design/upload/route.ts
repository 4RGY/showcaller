import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { DEMO_IDS } from "@/lib/demo-seed";
import {
  createMinimalJpegBuffer,
  createMinimalPngBuffer,
  parseImageDimensions,
} from "@/lib/qc/image-dimensions";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles, uploadDesignAssetAndRunQc } from "@/lib/store";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
const DEMO_ASSETS_DIR = path.join(process.cwd(), "public", "demo-assets");

async function loadDemoFixtureBuffer(isPass: boolean): Promise<Buffer> {
  const fileName = isPass ? "kopi-senja-valid-4x5.jpg" : "kopi-senja-wrong-1x1.png";
  try {
    return await fs.readFile(path.join(DEMO_ASSETS_DIR, fileName));
  } catch {
    return isPass ? createMinimalJpegBuffer(1080, 1350) : createMinimalPngBuffer(1080, 1080);
  }
}

export async function POST(req: Request) {
  const contentType = req.headers.get("content-type") || "";
  await fs.mkdir(UPLOAD_DIR, { recursive: true });

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    const designTaskId = String(formData.get("designTaskId") || "");
    const roleParam = formData.get("role") ? String(formData.get("role")) : null;

    if (!(file instanceof File) || !designTaskId) {
      return NextResponse.json(
        { error: "File gambar dan designTaskId wajib disertakan." },
        { status: 400 }
      );
    }

    const allowedMime = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedMime.includes(file.type)) {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan JPEG atau PNG." },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const dims = parseImageDimensions(buf, file.type);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const safeName = `${nanoid(12)}.${ext}`;
    await fs.writeFile(path.join(UPLOAD_DIR, safeName), buf);

    const actor = await resolveActiveActor(roleParam);
    const res = await uploadDesignAssetAndRunQc({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      designTaskId,
      fileName: file.name,
      fileUrl: `/api/uploads/${safeName}`,
      mimeType: file.type,
      width: dims.width,
      height: dims.height,
      sizeBytes: buf.length,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });

    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });

    return NextResponse.json({
      ok: true,
      assetId: res.assetId,
      qc: res.qc,
      claimCheck: res.claimCheck,
      nextStatus: res.nextStatus,
      snapshot: await getWorkspaceSnapshotForRoles(
        actor.actorRoles,
        actor.workspaceId,
        actor.brandId
      ),
    });
  }

  let body: { designTaskId?: string; fixture?: string; role?: string } = {};
  try {
    body = (await req.json()) as { designTaskId?: string; fixture?: string; role?: string };
  } catch {
    return NextResponse.json({ error: "Body request tidak valid." }, { status: 400 });
  }

  if (!body.designTaskId || !body.fixture) {
    return NextResponse.json(
      { error: "designTaskId dan fixture wajib diisi." },
      { status: 400 }
    );
  }

  const actor = await resolveActiveActor(body.role ?? null);
  if (actor.workspaceId !== DEMO_IDS.workspaceId) {
    return NextResponse.json(
      {
        error:
          "Fixture uji QC hanya tersedia di mode Demo Sandbox. Unggah file gambar asli di Live Workspace.",
      },
      { status: 403 }
    );
  }

  const isPass = body.fixture === "pass_4x5_jpeg";
  const buf = await loadDemoFixtureBuffer(isPass);
  const mimeType = isPass ? "image/jpeg" : "image/png";
  const ext = isPass ? "jpg" : "png";
  const safeName = `${nanoid(12)}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, safeName), buf);
  const dims = parseImageDimensions(buf, mimeType);

  const res = await uploadDesignAssetAndRunQc({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    designTaskId: body.designTaskId,
    fileName: isPass ? "kopi-senja-bundle-4x5.jpg" : "kopi-senja-draft-1x1.png",
    fileUrl: `/api/uploads/${safeName}`,
    mimeType,
    width: dims.width,
    height: dims.height,
    sizeBytes: buf.length,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
  });

  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });

  return NextResponse.json({
    ok: true,
    assetId: res.assetId,
    qc: res.qc,
    claimCheck: res.claimCheck,
    nextStatus: res.nextStatus,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
