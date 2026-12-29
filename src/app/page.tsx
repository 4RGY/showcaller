import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, ShieldAlert, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border bg-surface px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded border border-primary/40 bg-primary/10 text-primary font-mono text-sm font-semibold">
            SC
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight leading-none">Showcaller</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Let My Gemi Cook | GDGoC IPB Tech League 2026
            </p>
          </div>
        </div>
        <Link
          href="/workspace/chat"
          className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <span>Buka Control Room Demo</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-6 py-12 space-y-10">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-mono uppercase tracking-widest text-primary">
              Agentic Era: Human-AI Collaboration
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Showcaller: the campaign agent that calls the shots, humans make the show.
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
              Agen campaign untuk UMKM dan bisnis lokal yang menyatukan alur brief, guardrail margin dan stok deterministik, koordinasi designer manusia melalui QC teknis, gerbang approval terikat versi, hingga pelacakan konversi landing page.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/workspace/chat"
                className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <span>Masuk 1-Click Demo Mode</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/workspace/demo"
                className="inline-flex items-center gap-2 rounded border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:border-primary/60"
              >
                <span>Panduan Smoke Test Juri</span>
              </Link>
            </div>
            <p className="text-xs text-muted-foreground">
              Akses publik tanpa login. Ganti peran secara instan antara Marketer, Owner/Approver, dan Designer dari topbar.
            </p>
          </div>

          <div className="lg:col-span-5 rounded border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Studi Kasus Demo Sintetis
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/30">
                Kopi Senja Bogor
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-muted-foreground">Produk Utama</span>
                <span className="font-medium">Kopi Susu Gula Aren</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60 tabular-nums">
                <span className="text-muted-foreground">Harga Jual / HPP</span>
                <span className="font-mono font-medium">Rp20.000 / Rp9.000</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60 tabular-nums">
                <span className="text-muted-foreground">Batas Margin Minimum</span>
                <span className="font-mono font-medium">30,0%</span>
              </div>
              <div className="flex justify-between py-1 tabular-nums">
                <span className="text-muted-foreground">Stok / Kapasitas Harian</span>
                <span className="font-mono font-medium">80 cup / 30 cup per hari</span>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-border pt-8">
          <div className="rounded border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 text-primary">
              <ShieldAlert className="h-4 w-4" />
              <h2 className="text-sm font-semibold">Guardrail Deterministik</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Perhitungan margin, stok, kapasitas produksi, dan peringatan budget dijalankan fungsi TypeScript deterministik, bukan opini model AI.
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" />
              <h2 className="text-sm font-semibold">Karya Visual oleh Manusia</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Showcaller menyusun design brief, storyboard, dan QC teknis rasio/format, sementara visual final dibuat dan diunggah oleh designer manusia.
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-4 space-y-2">
            <div className="flex items-center gap-2 text-primary">
              <Lock className="h-4 w-4" />
              <h2 className="text-sm font-semibold">Approval Terikat Versi</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Setiap publish dikunci server dengan hash versi konten dan idempotency key. Perubahan copy atau jadwal otomatis membatalkan approval lama.
            </p>
          </div>
        </section>

        <section className="rounded border border-border bg-surface p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Transparansi Live Trace & Kejujuran Integrasi</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Setiap pemecahan tugas dan tool call dapat diaudit real-time di panel Live Trace. Kanal Sandbox dan data Simulasi selalu diberi label eksplisit.
              </p>
            </div>
          </div>
          <Link
            href="/workspace/chat"
            className="shrink-0 rounded border border-border-strong bg-secondary px-3.5 py-2 text-xs font-semibold text-secondary-foreground hover:border-primary/60"
          >
            Mulai Uji Loop
          </Link>
        </section>
      </main>
    </div>
  );
}
