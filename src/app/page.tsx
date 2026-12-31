import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LandingApprovalPreview } from "@/components/LandingApprovalPreview";
import { LandingGuardrailWidget } from "@/components/LandingGuardrailWidget";
import { LandingHeader } from "@/components/LandingHeader";

const WORKFLOW_STEPS = [
  {
    num: "01",
    role: "Marketer + AI",
    title: "Rapikan brief yang belum lengkap",
    desc: "Showcaller menanyakan produk, kuota voucher, dan periode jika brief awal belum lengkap.",
  },
  {
    num: "02",
    role: "Guardrail Server",
    title: "Cek margin, stok, dan kapasitas",
    desc: "Promo yang memakan margin atau melewati kapasitas harian otomatis ditahan dengan hitungan asli.",
  },
  {
    num: "03",
    role: "Designer Manusia",
    title: "Susun brief visual & storyboard",
    desc: "AI menyiapkan detail rasio dan pesan gambar; foto serta desain final tetap dibuat manusia.",
  },
  {
    num: "04",
    role: "Validator Teknis",
    title: "QC format & cek konsistensi harga",
    desc: "Setiap unggahan desain diperiksa rasio, resolusi, format JPEG, serta kecocokan harga sebelum review.",
  },
  {
    num: "05",
    role: "Owner (HITL)",
    title: "Persetujuan terikat versi konten",
    desc: "Approval dikunci ke hash konten aktif. Jika copy atau jadwal berubah, owner wajib cek ulang.",
  },
  {
    num: "06",
    role: "Control Room",
    title: "Landing page, QR, dan evaluasi",
    desc: "Buat halaman promo dengan UTM dan QR code, lalu pantau klik serta leads masuk.",
  },
];

const SHOWCALLER_TASKS = [
  "Menanyakan klarifikasi saat produk, kuota, atau periode brief belum jelas.",
  "Menghitung margin unit, stok, dan kapasitas harian dengan rumus deterministik dari database.",
  "Menyiapkan draf copy, design brief, serta mengecek rasio dan format JPEG sebelum review.",
];

const HUMAN_TASKS = [
  "Pembuatan foto produk dan visual final sepenuhnya oleh designer manusia.",
  "Keputusan kompromi saat usulan budget atau kuota tim bertabrakan di thread campaign.",
  "Tombol Approve sebelum landing page tayang, konten terbit, atau rencana diiterasi ulang.",
];

export default function HomePage() {
  return (
    <div className="paper-grain min-h-screen bg-background text-foreground flex flex-col">
      <LandingHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-16 sm:py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-7 space-y-6">
              <h1 className="font-display text-[clamp(2.35rem,4.1vw,3.65rem)] font-bold tracking-[-0.025em] text-foreground leading-[1.06]">
                Susun promo tanpa bikin margin bocor.{" "}
                <span className="text-primary">AI bantu hitung, keputusan tetap di tangan tim.</span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                Showcaller menyatukan brief marketer, desain dari designer manusia, dan approval owner dalam satu ruang kendali. Hitungan margin dan QC teknis dicek otomatis sebelum konten minta izin tayang.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  href="/demo/dashboard"
                  className="neo-btn inline-flex min-h-[46px] items-center gap-2 bg-primary px-6 py-3 text-sm sm:text-[15px] font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span>Coba Demo Sandbox</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/daftar"
                  className="neo-btn inline-flex min-h-[46px] items-center bg-surface px-6 py-3 text-sm sm:text-[15px] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Buat Workspace Tim
                </Link>
              </div>

              <p className="text-xs sm:text-sm font-mono text-muted-foreground pt-1">
                0% auto-post tanpa approval · 20/20 kasus uji guardrail · Kunci SHA-256
              </p>
            </div>

            <div className="lg:col-span-5">
              <LandingGuardrailWidget />
            </div>
          </div>
        </section>

        {/* Tentang Showcaller + Simulasi Interaktif Approval Lock */}
        <section id="tentang" className="scroll-mt-20 border-b border-border bg-surface">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-16 sm:py-20 lg:py-24 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
              <div className="lg:col-span-5 space-y-2">
                <p className="text-xs font-mono uppercase tracking-wider text-primary font-semibold">
                  Tentang Showcaller
                </p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground">
                  Kenapa Showcaller dibuat?
                </h2>
              </div>
              <p className="lg:col-span-7 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                Di banyak bisnis lokal, rencana promo sering tercecer di chat, diskon dipasang tanpa mengecek HPP, dan brief ke designer kurang lengkap sehingga revisi berulang. Showcaller membatasi AI supaya tidak menebak angka bisnis atau menggantikan designer. AI menjaga hitungan dan alur kerja, sementara manusia memegang kendali kreatif dan persetujuan.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
                <div className="border-t border-border pt-5 space-y-4">
                  <div className="space-y-1">
                    <span className="block text-xs font-mono uppercase tracking-wider text-primary font-semibold">
                      AI + Server
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-bold text-foreground">
                      Yang dikerjakan Showcaller
                    </h3>
                  </div>
                  <ol className="space-y-3.5 text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
                    {SHOWCALLER_TASKS.map((task, idx) => (
                      <li key={task} className="flex gap-3">
                        <span className="font-mono text-xs sm:text-sm font-semibold text-primary pt-0.5 shrink-0">
                          0{idx + 1}
                        </span>
                        <span>{task}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="border-t border-border pt-5 space-y-4">
                  <div className="space-y-1">
                    <span className="block text-xs font-mono uppercase tracking-wider text-warm font-semibold">
                      Kendali Tim
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-bold text-foreground">
                      Yang tetap dipegang manusia
                    </h3>
                  </div>
                  <ol className="space-y-3.5 text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
                    {HUMAN_TASKS.map((task, idx) => (
                      <li key={task} className="flex gap-3">
                        <span className="font-mono text-xs sm:text-sm font-semibold text-warm pt-0.5 shrink-0">
                          0{idx + 1}
                        </span>
                        <span>{task}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="lg:col-span-5">
                <LandingApprovalPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Cara Kerja: Open Editorial Grid */}
        <section id="cara-kerja" className="scroll-mt-20 border-b border-border">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-16 sm:py-20 lg:py-24 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-mono uppercase tracking-wider text-primary font-semibold">
                  Alur Kerja
                </p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground">
                  Enam tahap dari brief ke evaluasi
                </h2>
              </div>
              <Link
                href="/demo/guide"
                className="inline-flex min-h-[44px] items-center text-sm font-mono font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                Lihat panduan uji 3 menit
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.num} className="border-t border-border pt-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-bold text-primary tabular-nums">{item.num}</span>
                    <span className="text-muted-foreground">{item.role}</span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dua Pintu: Demo vs Live */}
        <section id="akses" className="scroll-mt-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-16 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="rounded-[2px] border border-border-strong bg-surface-subtle p-7 sm:p-9 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-mono uppercase tracking-wider text-warm font-semibold">
                    01 · Demo Sandbox
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-foreground">
                    Uji alur lengkap tanpa bikin akun
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    Memakai data simulasi Kopi Senja Bogor lengkap dengan pengalih peran Owner, Marketer, dan Designer dalam mode sandbox.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href="/demo/dashboard"
                    className="neo-btn inline-flex min-h-[44px] items-center bg-signal px-5 py-2.5 text-sm font-bold text-signal-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Buka Demo Sandbox
                  </Link>
                  <Link
                    href="/demo/guide"
                    className="inline-flex min-h-[44px] items-center text-sm font-mono font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Panduan Uji 3 Menit
                  </Link>
                </div>
              </div>

              <div className="rounded-[2px] border border-ink bg-surface p-7 sm:p-9 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-mono uppercase tracking-wider text-primary font-semibold">
                    02 · Live Workspace
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-foreground">
                    Ruang kerja bersih untuk tim kamu
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    Terpisah dari data demo. Daftarkan workspace, isi katalog produk beserta HPP asli, dan undang marketer serta designer.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href="/daftar"
                    className="neo-btn inline-flex min-h-[44px] items-center bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Buat Workspace
                  </Link>
                  <Link
                    href="/masuk"
                    className="inline-flex min-h-[44px] items-center text-sm font-mono font-medium text-muted-foreground hover:text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Sudah punya akun? Masuk
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-6 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-mono text-muted-foreground">
          <span className="font-semibold text-foreground">Showcaller · SQLite + Prisma</span>
          <span>Tim Let My Gemi Cook (Ubi, Argy Anggara, Zri) · GDGoC IPB Tech League 2026</span>
        </div>
      </footer>
    </div>
  );
}
