# Aplikasi Frontend

Ini adalah proyek [Next.js](https://nextjs.org/) untuk antarmuka utama Flicks Movie.

## Mulai Cepat

Jalankan server pengembangan dari folder root monorepo agar frontend dan backend Express berjalan bersamaan:

```bash
npm run dev
```

Atau jalankan langsung di folder `apps/web`:

```bash
npm run dev
```

Buka `http://localhost:3000` di browser Anda. Halaman utama berada di `src/app/page.tsx` dan akan diperbarui otomatis saat Anda menyunting berkas.

## Dokumentasi Terkait

- [Dokumentasi Next.js](https://nextjs.org/docs) — informasi fitur dan API Next.js.
- [Belajar Next.js](https://nextjs.org/learn) — tutorial interaktif Next.js.

## Deploy Vercel

Atur **Root Directory** pada project Vercel ke `apps/web`, kemudian lengkapi variabel lingkungan `BACKEND_URL`, `NEXT_PUBLIC_SUPABASE_URL`, dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Panduan lengkap tersedia di `README.md` utama.
