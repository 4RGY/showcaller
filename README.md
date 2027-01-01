# Showcaller

**Showcaller: the campaign agent that calls the shots, humans make the show.**

Campaign agent untuk UMKM dan bisnis lokal yang menggabungkan penalaran AI, guardrail bisnis deterministik, kolaborasi designer manusia lewat QC teknis, dan gerbang persetujuan (human-in-the-loop) terikat versi. Dibangun oleh tim **Let My Gemi Cook** (Ubi, Argy Anggara, Fazri Aziz Siregar) untuk **GDGoC IPB Tech League 2026 (Software Development)**.

---

## 1. Project Header

- **Nama Produk:** Showcaller
- **Tagline:** The campaign agent that calls the shots, humans make the show.
- **Kategori Kompetisi:** GDGoC IPB Tech League 2026, Cabang Software Development (*Agentic Era: Human-AI Collaboration in the Digital Economy*)
- **Tim:** Let My Gemi Cook (Ubi, Argy Anggara, Fazri Aziz Siregar)
- **Status:** MVP P0 Lengkap (SQLite + Prisma, siap self-host di server Linux/Homedroid ARM64 maupun lokal)

---

## 2. Key Features

1. **AI Chatbot Kolaboratif 3-Kolom & Live Trace Panel**
   - Thread percakapan bersama per campaign yang memisahkan pesan Marketer, Owner/Approver, Designer, dan Showcaller.
   - Panel **Showcaller Live Trace** menampilkan pemecahan tugas (*task decomposition*), setiap tool call (input JSON, ringkasan hasil, durasi ms, estimasi biaya token), dan status gerbang Human-in-the-Loop (HITL) secara real-time.
   - Deteksi konflik otomatis (`ProposedChange` berstatus `CONFLICT`) saat dua peran mengusulkan nilai berbeda pada field yang sama.
2. **Guardrail Bisnis Deterministik & Claim Checker**
   - Perhitungan margin unit, batas minimum margin brand, stok, kapasitas produksi harian, serta peringatan total margin vs budget dijalankan oleh kode TypeScript deterministik (`src/lib/guardrails/engine.ts`), bukan opini LLM.
   - Menolak nilai `HPP`/`stok`/`kapasitas` kosong dengan status `TIDAK_BISA_DINILAI` dan memeriksa inkonsistensi harga serta klaim terlarang (`src/lib/guardrails/claims.ts`).
3. **Alur Produksi Designer Manusia & QC Teknis Otomatis**
   - Showcaller menyusun design brief terstruktur dan storyboard video, sedangkan aset visual dibuat dan diunggah oleh designer manusia (`src/app/workspace/design`).
   - Validator murni TypeScript (`src/lib/qc/image-dimensions.ts` dan `src/lib/qc/asset-qc.ts`) memeriksa rasio aspek, resolusi minimum, ukuran file, dan format wajib API (misal JPEG untuk Instagram) tanpa dependensi native `sharp`.
4. **Approval Gate Terikat Versi & Anti Dobel-Post Idempotent**
   - Setiap persetujuan diikat ke `version_hash` SHA-256 atas aset, copy, akun tujuan, jadwal WIB, landing page, dan batas biaya (`src/lib/security/rbac.ts`). Mengubah copy atau jadwal otomatis membatalkan approval lama.
   - Publish memakai `idempotencyKey` unik dan mengunci retry bila terjadi timeout (`TIDAK_PASTI`) sampai status platform diverifikasi.
5. **Landing Page Promo Publik, QR/UTM, Leads & Simulasi 7 Hari**
   - Halaman promo publik tanpa login di `/p/[slug]` lengkap dengan kode voucher, tombol WhatsApp, QR Code SVG otomatis, dan formulir lead capture dengan checkbox persetujuan dihubungi (`consent`).
   - Dashboard analytics memisahkan metrik tidak tersedia (`"Tidak tersedia"`, bukan `0`), menjalankan simulasi 7 hari berlabel `SIMULASI`, dan mengusulkan iterasi (`propose_replan`) yang kembali berhenti di approval gate.
6. **Keamanan RBAC Server-Side & 1-Click Demo Mode**
   - Data sensitif seperti HPP, margin, dan kontak lead disembunyikan di server bagi peran Designer, termasuk disaring sebelum konteks dikirim ke model AI.
   - Juri dapat langsung menguji seluruh alur tanpa akun pribadi melalui **1-Click Demo Mode** dengan **Instant Role Switcher** (Marketer, Owner/Approver, Designer) dan tombol **Reset Demo**.

---

## 3. Tech Stack

| Lapisan | Teknologi |
|---|---|
| Framework Web & API | Next.js 15 (App Router), React 19, TypeScript 5 |
| Styling & Ikon | Tailwind CSS v4, Lucide React |
| Database & ORM | SQLite + Prisma ORM 6 (`prisma/schema.prisma`, portabel ke PostgreSQL) |
| AI Agent & Validasi | Google Gemini API (`@google/genai`) + Zod + Engine Deterministik TypeScript |
| Autentikasi & Keamanan | Signed HTTP-only Cookie (HMAC-SHA256) + `bcryptjs` |
| Utilitas & Testing | `qrcode`, `nanoid`, Vitest 3 |

**Catatan Deployment Homedroid / ARM64:** Aplikasi menghindari modul C++ native seperti `sharp` atau `better-sqlite3` agar mudah dijalankan di perangkat ARM64/Termux/Homedroid maupun server Linux/Windows standar. File unggahan disimpan lokal pada `data/uploads/` dan disajikan via `/api/uploads/[filename]`.

---

## 4. System Prerequisites

- **Node.js:** v20.x atau v22.x / v24.x (diuji pada Node `v24.13.1`)
- **npm:** v10+ (diuji pada `11.17.0`)
- **Git:** v2.40+
- **Opsional:** Google Gemini API Key (`GEMINI_API_KEY`) untuk narasi LLM aktif (jika kosong, agent tetap berjalan penuh menggunakan orchestrator tool-calling deterministik).

---

## 5. Environment Variables

Salin `.env.example` menjadi `.env` di root proyek:

```env
DATABASE_URL="file:./showcaller.db"
SESSION_SECRET="replace-with-random-secret"
APP_URL="http://localhost:3000"
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
# Callback URL untuk Google Cloud Console: http://localhost:3000/api/auth/google/callback
GEMINI_API_KEY=""
# Meta Business / Instagram Graph API (IG_USER_ID opsional, bisa auto-discover via /api/integrations/meta)
META_ACCESS_TOKEN=""
IG_USER_ID=""
META_GRAPH_VERSION="v21.0"
DISCORD_WEBHOOK_URL=""
TELEGRAM_BOT_TOKEN=""
TELEGRAM_CHAT_ID=""
```

- `DATABASE_URL`: Lokasi file SQLite (`file:./showcaller.db`) atau connection string PostgreSQL jika dipindah ke produksi Postgres.
- `SESSION_SECRET`: Kunci penandatangan cookie sesi autentikasi.
- `APP_URL`: URL publik aplikasi (dipakai untuk QR Code landing page, OAuth callback, dan URL gambar publik). Live publish Instagram lewat Meta Business wajib memakai `APP_URL` HTTPS publik karena server Meta menarik `image_url` dari internet.
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` *(opsional)*: Kredensial Google OAuth 2.0 untuk login/registrasi lewat `/masuk` dan `/daftar`.
- `GEMINI_API_KEY` *(opsional)*: API key Google Gemini untuk narasi respons agent.
- `META_ACCESS_TOKEN`, `IG_USER_ID` *(opsional)*, `META_GRAPH_VERSION` *(default `v21.0`)*: Kredensial Meta Business / Instagram Graph API. Status koneksi dan auto-discovery `IG_USER_ID` bisa dicek lewat `GET /api/integrations/meta`.
- `DISCORD_WEBHOOK_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` *(opsional)*: Kanal alternatif live publish ke Discord Webhook atau Telegram Bot API.

---

## 6. Getting Started

```bash
# 1. Clone repositori
git clone https://github.com/4RGY/showcaller.git
cd showcaller

# 2. Salin konfigurasi environment
cp .env.example .env

# 3. Install dependensi dan sinkronisasi database SQLite
npm install
npx prisma generate
npx prisma db push

# 4. Jalankan mode development
npm run dev

# Atau jalankan production build
npm run build
npm run start
```

Buka `http://localhost:3000` di browser. Database demo (`Kopi Senja Bogor`) akan otomatis terisi saat akses pertama.

Untuk menjalankan seluruh suite uji (46 test di 4 file: `all-20-cases.test.ts`, `security-harness.test.ts`, `google-auth.test.ts`, dan `meta.test.ts`):

```bash
npm test
```

---

## 7. Usage Example

Alur uji cepat (< 3 menit) melalui **Mode Demo Interaktif**:

1. Buka `http://localhost:3000` dan klik **Masuk 1-Click Demo Mode** (`/workspace/chat`).
2. Pastikan peran aktif di topbar adalah **Nadia (Marketer)**, lalu klik prompt cepat:
   `"Promo akhir tahun kopi susu diskon 50%, budget Rp500 ribu, target mahasiswa Bogor."`
   Showcaller meminta klarifikasi kuota dan periode serta memberi peringatan awal bahwa diskon 50% ditolak (margin 10% di bawah batas 30%).
3. Kirim `"Bundle 2 cup Rp32.000, 30 voucher, periode 3 hari."`. Guardrail lolos margin 43,8% dan kapasitas, lalu menampilkan `PERINGATAN` karena proyeksi margin Rp420.000 masih di bawah budget Rp500.000.
4. Kirim `"Turunkan budget ke Rp400 ribu"`, lalu switch peran ke **Raka (Owner / Approver)** untuk menyetujui kartu `ProposedChange`.
5. Switch peran ke **Bima (Designer)**, buka tab **Tugas Design**, uji **Uji Gagal QC (1:1 PNG)** (ditolak) lalu **Uji Lolos QC (4:5 JPEG)** (lolos ke `MENUNGGU_APPROVAL`), sekaligus cek tab **Brand & Katalog** untuk memastikan kolom HPP disembunyikan dari Designer.
6. Switch kembali ke **Raka (Owner / Approver)**, buka **Approval**, klik **Approve** lalu **Publish**, dan buka tab **Landing & Leads** untuk mengakses `/p/promo-akhir-tahun-senja` serta **Analytics** untuk simulasi 7 hari.

---

## 8. Demo Credentials

Mode Demo dapat langsung dicoba **tanpa login** menggunakan **Instant Role Switcher** di topbar aplikasi:

| Peran Demo | Nama Tampilan | Hak Akses Utama |
|---|---|---|
| `MARKETER` | Nadia (Marketer) | Buat brief, chat agent, lihat margin/leads, usul perubahan |
| `OWNER` | Raka (Owner / Approver) | Seluruh akses Admin + Approve/Tolak konten & budget + Publish + Kelola Tim |
| `DESIGNER` | Bima (Designer) | Lihat design brief, upload asset & cek QC (HPP & kontak lead disembunyikan) |

Pengguna juga dapat mendaftar workspace dan brand baru secara mandiri melalui `/daftar` atau masuk melalui `/masuk`.

---

## 9. Handoff & Checklist Lanjutan (untuk Paik)

### Status Core yang Sudah Oke
Bagian backend, guardrail, dan keamanan di bawah ini sudah selesai dan terverifikasi lewat unit/integration test (`46/46` passed via `npm test`, `0` TypeScript error via `npx tsc --noEmit`):
- Core agent orchestrator (`src/lib/agent/orchestrator.ts`) dan live trace panel.
- Guardrail bisnis deterministik & claim checker (`src/lib/guardrails/engine.ts`, `src/lib/guardrails/claims.ts`).
- QC aset visual tanpa native dependency (`src/lib/qc/image-dimensions.ts`, `src/lib/qc/asset-qc.ts`).
- Approval gate terikat `version_hash` SHA-256 & idempotent publish (`src/lib/security/rbac.ts`, `src/lib/store.ts`).
- RBAC server-side & multi-layer security harness (`src/lib/agent/security-harness.ts`).
- Google OAuth helper & provisioning (`src/lib/security/google-oauth.ts`).
- Adapter Meta Business / Instagram Graph API (`src/lib/integrations/meta.ts` + `GET /api/integrations/meta`) dengan container polling dan fetch `permalink` asli.

### Smoke Check yang Belum Dilakukan (Live / Manual)
- [ ] **Live publish Meta Business (Instagram Graph API)**: isi `META_ACCESS_TOKEN` (opsional `IG_USER_ID`) dan `APP_URL` HTTPS publik (misalnya via `cloudflared`, `ngrok`, atau deployment staging), cek `GET /api/integrations/meta` sampai keluar `ok: true`, `configured: true`, `publicHttpsReady: true`, dan akun IG terdeteksi, lalu uji publish konten Instagram (`LIVE`/`TESTER`) sampai mendapatkan `permalink` asli.
- [ ] **Live publish Telegram Bot / Discord Webhook**: isi `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` dan/atau `DISCORD_WEBHOOK_URL` di `.env`, lalu uji publish live. *(Catatan: di `src/lib/store.ts` saat ini cabang Telegram dan Discord masih menggunakan `else if`; ubah ke blok terpisah jika ingin mengirim ke keduanya sekaligus.)*
- [ ] **Smoke check Google OAuth**: uji login dan registrasi di `/masuk` dan `/daftar` dengan kredensial Google Cloud aktif.
- [ ] **Smoke check production build & alur browser E2E**: jalankan `npm run build && npm run start`, lalu cek alur register brand baru, upload aset, QC, approve, publish, halaman publik `/p/[slug]`, form lead, dan analytics langsung di browser.

### Catatan UI/UX
- Tampilan dan struktur UI/UX di `src/app/` dan `src/components/` **bebas diubah oleh Paik** (termasuk dibuat lebih minimalis atau disederhanakan lagi), selama kontrak API, RBAC server-side, dan alur QC/Approval tetap terjaga.
- Sebelum commit/push perubahan, pastikan `npm test` dan `npx tsc --noEmit` tetap lolos.

---

## 10. License & Acknowledgments

- **Lisensi:** MIT License (lihat kode sumber repositori; karya hak cipta milik tim Let My Gemi Cook).
- **Pustaka Utama:** Next.js (MIT), React (MIT), Prisma (Apache-2.0), Tailwind CSS (MIT), Lucide React (ISC), Zod (MIT), `@google/genai` (Apache-2.0), `qrcode` (MIT), `bcryptjs` (MIT), Vitest (MIT).
- **Deklarasi Alat Bantu AI & Data:** Pengembangan perangkat lunak memanfaatkan asisten pemrograman AI dan Google Gemini API untuk orkestrasi agent. Seluruh data produk, transaksi simulasi, dan lead pada demo bersifat 100% sintetis.
