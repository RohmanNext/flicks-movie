# Flicks Movie

Aplikasi streaming dan manajemen katalog film berbasis monorepo dengan **Next.js (App Router)** di `apps/web` serta backend **Express OOP + Prisma** di `apps/api`. Seluruh permintaan `/api/*` dan `/uploads/*` dari frontend diteruskan secara aman melalui proxy rewrite ke backend.

## Struktur Proyek 

- `apps/web` — Antarmuka frontend Next.js (tanpa folder `app/api`).
- `apps/api` — Backend OOP Express dengan lapisan `controllers`, `services`, `routers`, `middlewares`, `utils`, dan skema Prisma.
- `scripts/DevRunner.mjs` — Menjalankan frontend (port `3000`) dan backend (port `8001`) secara bersamaan saat pengembangan lokal.

## Menjalankan Lokal 

Pastikan **Node.js >= 20** (disarankan Node 22) dan **npm** sudah terpasang.

1. Pasang dependensi di folder utama:
   ```bash
   npm install
   ```
2. Salin contoh variabel lingkungan untuk frontend dan backend:
   ```bash
   cp apps/web/.env.example apps/web/.env
   cp apps/api/.env.example apps/api/.env
   ```
3. Jalankan mode pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000`. Frontend berjalan di port `3000` dan backend di port `8001` terhubung ke Supabase sesuai variabel di `.env`.

## Skrip Tersedia

- `npm run dev` — Menjalankan frontend dan backend dalam mode pengembangan.
- `npm run start` / `npm run serve` — Menjalankan server produksi.
- `npm run lint` — Pemeriksaan TypeScript ketat (`tsc --noEmit`) pada kedua workspace.
- `npm test` — Menjalankan pengujian keamanan backend (`BackendSecurity.test.ts`).

## Integrasi Supabase

Agar data tersimpan permanen dan URL aplikasi terasa hidup di produksi maupun Vercel, isi variabel berikut di file `.env` lokal atau **Settings -> Environment Variables** di dashboard Vercel.

**Penting:** Jangan pernah menuliskan kunci rahasia (`Secret key` / `sb_secret_...`) ke dalam `README.md`, kode sumber, atau repositori Git publik. Simpan hanya di variabel lingkungan server.

### Project URL

- **URL:** `https://bjzsgdjvriapdbnqbejq.supabase.co`

### Publishable Key

- **API Key:** `sb_publishable_7-kR8DVBS0T7Vu-wIiuD2g_4Dp52wnf`
- **Catatan:** Aman digunakan di sisi *client* / frontend.

### Secret Key

- **API Key:** `<simpan-hanya-di-apps/api/.env>`
- **Catatan:** Memberikan akses penuh ke API proyek. Hanya gunakan di server backend.

### Variabel Frontend

Atur di `apps/web/.env` atau Vercel Project `apps/web`:

```env
NEXT_PUBLIC_API_URL="/api"
BACKEND_URL="https://<domain-backend-anda>"
NEXT_PUBLIC_SUPABASE_URL="https://bjzsgdjvriapdbnqbejq.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<supabase-publishable-key>"
```

### Variabel Backend

Atur di `apps/api/.env` atau Vercel Project `apps/api`:

```env
PORT="8001"
JWT_SECRET="<random-secret-minimal-32-karakter>"
FE_URL="https://<domain-frontend-anda>"
SUPABASE_URL="https://bjzsgdjvriapdbnqbejq.supabase.co"
SUPABASE_ANON_KEY="<supabase-publishable-key>"
SUPABASE_SERVICE_ROLE_KEY="<supabase-secret-key>"
```

### Catatan Kunci

- Gunakan **Publishable Key** untuk `NEXT_PUBLIC_SUPABASE_ANON_KEY` dan `SUPABASE_ANON_KEY`.
- Gunakan **Secret Key** hanya untuk `SUPABASE_SERVICE_ROLE_KEY` di server backend.
- Bila kunci rahasia pernah dibagikan di obrolan atau log, segera rotasi di dashboard Supabase.

### Aktifkan OAuth

Di dashboard Supabase buka **Authentication -> Providers**, lalu aktifkan **Google**, **GitHub**, atau **Azure**. Tambahkan URL pengalihan berikut pada **Redirect URLs**:

- `http://localhost:3000/login`
- `http://localhost:3000/register`
- `https://<domain-frontend-anda>/login`
- `https://<domain-frontend-anda>/register`

## Deploy Vercel

1. Buat project Vercel untuk **backend** dengan **Root Directory** `apps/api` (menggunakan `apps/api/vercel.json`) lalu isi seluruh variabel backend di atas.
2. Buat project Vercel untuk **frontend** dengan **Root Directory** `apps/web` (menggunakan `apps/web/vercel.json`) lalu isi `BACKEND_URL` ke URL deployment backend beserta variabel Supabase publik.
3. Lakukan deploy ulang agar rewrite `/api/*` terhubung ke backend aktif.

## Akun Demo

Tersedia saat berjalan dengan mode penyimpanan lokal sementara (`MemoryStore`), masing-masing dengan saldo awal **Rp 4.000.000**:

- `superadmin@superadmin.com` — `superadmin123`
- `admin@admin.com` — `admin123`
- `user@user.com` — `user123`
- `user2@user.com` — `user2-123`

## Dokumentasi Terkait

- `rule.md` — Aturan teknis, penamaan, tipografi, dan standar bahasa proyek.
- `rumus.md` — Rumus ringkas tata letak UI tiap halaman.
