import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, Palette, ShieldCheck, Sliders } from "lucide-react";
import { LandingGuardrailWidget } from "@/components/LandingGuardrailWidget";

const CUE_SHEET = [
  {
    cue: "CUE 01",
    owner: "AI + Marketer",
    title: "Brief & Klarifikasi",
    desc: "Ekstrak tujuan, produk, kuota, dan periode. Jika data kurang, Showcaller bertanya sebelum merancang.",
  },
  {
    cue: "CUE 02",
    owner: "Kode Deterministik",
    title: "Guardrail Margin & Stok",
    desc: "Diskon merusak margin (<30%) atau melebihi stok dan kapasitas harian otomatis ditolak dengan angka DB.",
  },
  {
    cue: "CUE 03",
    owner: "Designer Manusia",
    title: "Design Brief & Visual",
    desc: "AI menyusun brief 4:5, storyboard, dan shot list. Visual final tetap dikerjakan dan diunggah manusia.",
  },
  {
    cue: "CUE 04",
    owner: "Validator Teknis",
    title: "QC Asset & Claim Checker",
    desc: "Cek rasio, resolusi, format JPEG wajib API, harga katalog, dan kata terlarang sebelum review.",
  },
  {
    cue: "CUE 05",
    owner: "Owner (HITL Gate)",
    title: "Approval Terikat Versi",
    desc: "Setiap keputusan terikat hash SHA-256. Ubah copy atau jadwal? Approval lama otomatis gugur.",
  },
  {
    cue: "CUE 06",
    owner: "Control Room",
    title: "Publish, QR Leads & Iterasi",
    desc: "Publish idempotent, halaman promo publik + QR, simulasi 7 hari berlabel, dan usulan replan.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border bg-surface px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded border border-primary/50 bg-primary/10 text-primary font-mono text-xs font-bold">
            SC
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight leading-none">Showcaller</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Let My Gemi Cook | GDGoC IPB Tech League 2026
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-2.5 text-xs">
          <Link
            href="/masuk"
            className="rounded border border-border-strong bg-surface px-3 py-2 font-medium hover:border-primary/60"
          >
            Masuk
          </Link>
          <Link
            href="/daftar"
            className="rounded border border-border-strong bg-secondary px-3 py-2 font-semibold text-secondary-foreground hover:border-primary/60"
          >
            Buat Workspace
          </Link>
          <Link
            href="/workspace/chat"
            className="inline-flex items-center gap-1.5 rounded bg-primary px-3.5 py-2 font-semibold text-primary-foreground hover:opacity-90"
          >
            <span>Buka Demo Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        <section className="studio-grid border-b border-border">
          <div className="mx-auto max-w-6xl px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3 py-1 text-xs font-mono">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span>HUMAN-IN-THE-LOOP CAMPAIGN CONTROL ROOM</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.04] tracking-tight text-foreground">
                The campaign agent that calls the shots,{" "}
                <span className="italic text-primary">humans make the show.</span>
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                Showcaller mengelola rundown campaign UMKM dari brief hingga leads: menghitung margin dan stok secara deterministik, menjaga peran designer manusia lewat QC teknis, dan mengunci setiap aksi eksternal di gerbang approval berversi.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/daftar"
                  className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <span>Buat Workspace Brand Anda</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/workspace/chat"
                  className="inline-flex items-center gap-2 rounded border border-border-strong bg-surface px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/60"
                >
                  <span>Uji 1-Click Demo Mode</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border text-xs">
                <div className="flex items-start gap-2">
                  <Sliders className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Guardrail Kode Murni</p>
                    <p className="text-muted-foreground">Bukan perkiraan LLM.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Palette className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Visual Karya Manusia</p>
                    <p className="text-muted-foreground">QC rasio & format otomatis.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Lock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">RBAC & Audit Trace</p>
                    <p className="text-muted-foreground">HPP tersembunyi untuk Designer.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <LandingGuardrailWidget />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-primary">
                Broadcast Rundown
              </p>
              <h2 className="font-display text-3xl tracking-tight mt-1">
                Enam Gerbang Kolaborasi AI dan Manusia
              </h2>
            </div>
            <Link
              href="/workspace/demo"
              className="text-xs font-mono underline text-muted-foreground hover:text-foreground"
            >
              Lihat Panduan Smoke Test (3 Menit)
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CUE_SHEET.map((item) => (
              <div
                key={item.cue}
                className="rounded border border-border bg-surface p-4 space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-semibold text-primary">{item.cue}</span>
                    <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground">
                      {item.owner}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold">{item.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded border border-border bg-surface p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">
                  Siap untuk Workspace Nyata maupun Demo Tanpa Login
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Daftarkan brand Anda sendiri di database SQLite persisten atau langsung putar alur Kopi Senja Bogor dengan Role Switcher instan.
                </p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link
                href="/p/promo-akhir-tahun-senja"
                className="rounded border border-border-strong bg-background px-3.5 py-2 text-xs font-medium hover:border-primary/60"
              >
                Cek Contoh Landing Promo
              </Link>
              <Link
                href="/workspace/chat"
                className="rounded bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
              >
                Masuk Control Room
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface px-6 py-4 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>Showcaller v1.0 | SQLite + Prisma | Zero-Em-Dash Studio UI</span>
        </div>
        <span>Tim Let My Gemi Cook (Ubi, Argy Anggara, Zri)</span>
      </footer>
    </div>
  );
}
