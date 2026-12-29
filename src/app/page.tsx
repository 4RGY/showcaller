import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { LandingGuardrailWidget } from "@/components/LandingGuardrailWidget";

const CUE_SHEET = [
  {
    cue: "01",
    owner: "AI + MARKETER",
    title: "Brief & Klarifikasi",
    desc: "Ekstrak tujuan, produk, kuota, dan periode. Jika data kurang, Showcaller bertanya sebelum merancang.",
  },
  {
    cue: "02",
    owner: "DETERMINISTIK",
    title: "Guardrail Margin & Stok",
    desc: "Diskon di bawah batas margin (<30%) atau melebihi stok dan kapasitas otomatis ditolak dengan angka DB.",
  },
  {
    cue: "03",
    owner: "DESIGNER MANUSIA",
    title: "Design Brief & Visual",
    desc: "AI menyusun brief 4:5, storyboard, dan shot list. Visual final tetap dibuat dan diunggah oleh manusia.",
  },
  {
    cue: "04",
    owner: "VALIDATOR QC",
    title: "QC Asset & Claim Checker",
    desc: "Cek rasio aspek, resolusi, format JPEG wajib API, harga katalog, dan klaim terlarang sebelum review.",
  },
  {
    cue: "05",
    owner: "OWNER (HITL)",
    title: "Approval Terikat Versi",
    desc: "Setiap persetujuan terikat hash SHA-256. Ubah copy atau jadwal? Approval lama otomatis dibatalkan.",
  },
  {
    cue: "06",
    owner: "CONTROL ROOM",
    title: "Publish, QR & Iterasi",
    desc: "Publish idempotent, halaman promo publik + QR, simulasi 7 hari berlabel, dan usulan replan.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Swiss-Minimal Topbar */}
      <header className="border-b border-ink bg-surface px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center bg-primary text-primary-foreground font-display text-sm font-bold border border-ink">
            SC
          </span>
          <div>
            <p className="font-display text-base font-bold tracking-tight leading-none">
              SHOWCALLER
            </p>
            <p className="text-xs font-mono text-muted-foreground mt-0.5">
              LET MY GEMI COOK // GDGoC IPB 2026
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-2.5 text-xs">
          <Link
            href="/masuk"
            className="border border-border-strong bg-surface px-3 py-2 font-medium hover:border-ink"
          >
            Masuk
          </Link>
          <Link
            href="/daftar"
            className="border border-ink bg-background px-3 py-2 font-semibold hover:bg-secondary"
          >
            Buat Workspace
          </Link>
          <Link
            href="/workspace/chat"
            className="neo-btn inline-flex items-center gap-1.5 bg-signal px-3.5 py-2 font-bold text-signal-foreground"
          >
            <span>Buka Demo Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        {/* Constructivism-Editorial + Neo-Brutalist Hero */}
        <section className="swiss-grid-bg border-b border-ink">
          <div className="mx-auto max-w-6xl px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 border-2 border-ink bg-signal px-3 py-1 text-xs font-mono font-bold text-signal-foreground">
                <span className="h-2 w-2 bg-primary" />
                <span>RUANG KENDALI CAMPAIGN UMKM</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold uppercase leading-[0.98] tracking-tight text-foreground">
                The campaign agent that calls the shots.{" "}
                <span className="inline-block bg-primary text-primary-foreground px-2.5 py-1 mt-1 border-2 border-ink">
                  Humans make the show.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                Showcaller menjaga bisnis lokal tetap waras: AI merancang ide dan memeriksa margin, stok, serta kapasitas secara deterministik, sementara rasa visual dan tombol go-live tetap di tangan manusia.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/daftar"
                  className="neo-btn inline-flex items-center gap-2 bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
                >
                  <span>Buat Workspace Brand</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/workspace/chat"
                  className="neo-btn inline-flex items-center gap-2 bg-surface px-5 py-2.5 text-sm font-bold text-foreground"
                >
                  <span>Uji 1-Click Demo Mode</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-border-strong text-xs">
                <div className="border-l-2 border-primary pl-3 space-y-1">
                  <p className="font-display font-bold uppercase">Tugas Showcaller (AI + Kode)</p>
                  <p className="text-muted-foreground">
                    Klarifikasi brief kurang, hitung guardrail margin/stok deterministik, susun design brief, dan jalankan QC rasio/JPEG.
                  </p>
                </div>
                <div className="border-l-2 border-ink pl-3 space-y-1">
                  <p className="font-display font-bold uppercase">Kendali Tim Manusia</p>
                  <p className="text-muted-foreground">
                    Buat visual final (tanpa AI generatif), putuskan konflik budget, dan tekan tombol approve terikat hash versi.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <LandingGuardrailWidget />
            </div>
          </div>
        </section>

        {/* Constructivist Numbered Rundown */}
        <section className="mx-auto max-w-6xl px-6 py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-primary font-bold">
                PRODUCTION RUNDOWN
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight mt-1">
                Enam Gerbang Kolaborasi AI &amp; Manusia
              </h2>
            </div>
            <Link
              href="/workspace/demo"
              className="text-xs font-mono uppercase underline text-foreground hover:text-primary"
            >
              Panduan Smoke Test (3 Menit)
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0 border-t border-l border-ink bg-surface">
            {CUE_SHEET.map((item) => (
              <div
                key={item.cue}
                className="border-r border-b border-ink p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-3xl font-bold leading-none text-primary">
                      {item.cue}
                    </span>
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 border border-ink bg-background">
                      {item.owner}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold uppercase tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="border-2 border-ink bg-surface p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div>
                <p className="font-display text-sm font-bold uppercase">
                  Siap untuk Workspace Nyata maupun Demo Tanpa Login
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Daftarkan brand Anda di SQLite persisten atau uji langsung alur Kopi Senja Bogor lewat Role Switcher instan.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link
                href="/p/promo-akhir-tahun-senja"
                className="border border-ink bg-background px-3.5 py-2 text-xs font-semibold hover:bg-secondary"
              >
                Contoh Landing Promo
              </Link>
              <Link
                href="/workspace/chat"
                className="neo-btn bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground"
              >
                Masuk Control Room
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink bg-surface px-6 py-4 text-xs font-mono text-muted-foreground flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>Showcaller v1.0 | SQLite + Prisma</span>
        </div>
        <span>Tim Let My Gemi Cook (Ubi, Argy Anggara, Zri)</span>
      </footer>
    </div>
  );
}
