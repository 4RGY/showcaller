import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
const DEMO_ASSETS_DIR = path.join(process.cwd(), "public", "demo-assets");

async function readAssetBuffer(cleanName: string): Promise<Buffer> {
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, cleanName));
  } catch (err) {
    if (cleanName === "ig-bundle-4x5.jpg") {
      return await fs.readFile(path.join(DEMO_ASSETS_DIR, "kopi-senja-valid-4x5.jpg"));
    }
    throw err;
  }
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const cleanName = path.basename(filename);
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(cleanName)) {
    return NextResponse.json({ error: "Nama file tidak valid." }, { status: 400 });
  }

  try {
    const buffer = await readAssetBuffer(cleanName);
    const ext = path.extname(cleanName).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : "image/jpeg";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Asset tidak ditemukan." }, { status: 404 });
  }
}
