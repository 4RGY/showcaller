import { NextResponse } from "next/server";

export async function bacaJson<T = Record<string, unknown>>(
  req: Request
): Promise<{ ok: true; data: T } | { ok: false; res: NextResponse }> {
  try {
    const parsed = (await req.json()) as T;
    if (parsed === null || typeof parsed !== "object") {
      return {
        ok: false,
        res: NextResponse.json({ error: "Payload JSON harus berupa objek" }, { status: 400 }),
      };
    }
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      res: NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 }),
    };
  }
}
