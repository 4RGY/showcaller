import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { capturePublicLead } from "@/lib/store";

const LeadSchema = z.object({
  slug: z.string().min(1),
  name: z.string().trim().min(2, "Nama wajib diisi").max(80),
  contact: z.string().trim().min(6, "Kontak WhatsApp/Email wajib diisi").max(80),
  productInterest: z.string().trim().min(1).max(120),
  utmSource: z.string().default("direct"),
  utmContent: z.string().default("landing-form"),
  consentContacted: z.boolean(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = LeadSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Data lead tidak valid" },
      { status: 400 }
    );
  }

  const res = await capturePublicLead(validated.data);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  return NextResponse.json({
    ok: true,
    leadId: res.leadId,
    message: "Voucher berhasil diklaim! Tim Kopi Senja Bogor akan menghubungi Anda sesuai persetujuan.",
  });
}
