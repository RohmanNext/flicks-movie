# Rumus UI

Panduan singkat tampilan dan alur tiap halaman sesuai `rule.md`.

## 1. Global Rules

### 1.1 Shared Components

- **BrandMark**
  - Logo ungu (`bg-purple-600/20`, `border-purple-500/30`, `text-purple-400`)
  - Dipakai konsisten di seluruh halaman
- **ShaderBg**
  - Latar animasi global di balik konten
- **AppToaster**
  - Notifikasi toast global (`sonner`)
- **Modal**
  - Dialog overlay gelap dengan animasi buka dan tutup
- **Avatar**
  - Gambar lokal `notion-avatar-*.png`
  - Memakai `loading="eager"` dan `sizes="40px"`

### 1.2 Visual Rules

- **Tipografi**
  - Tebal huruf maksimal `font-semibold`
  - Tanpa `font-bold` atau `font-black`
- **Tombol**
  - Ukuran proporsional pada mobile
  - Ukuran proporsional pada tablet
  - Ukuran proporsional pada desktop
- **Tinggi Halaman**
  - Seluruh halaman memakai `min-h-screen`
  - Tidak menyusut saat data kosong
- **Pemisah Bagian**
  - Tanpa `<hr>` baru
  - Tanpa `border-t` atau `border-b` baru
  - Pemisah memakai ruang kosong
- **Pemuatan Gambar**
  - Gambar langsung tampil tanpa loading saat website dibuka
  - Memakai aset lokal
  - Memakai `loading="eager"`
  - Memakai `decoding="sync"`
- **Efek Kartu**
  - Hover memperbesar kartu (`scale-105`)
  - Overlay judul dan rating muncul saat hover
  - Sudut `rounded-2xl` tetap utuh (`pt-4` pada `MovieRow`, `isolate transform-gpu`)

### 1.3 Auth Sync

- **Token**
  - `JWT_SECRET` permanen di `apps/api/.env`
  - Error `401` otomatis menghapus `token`
  - Error `401` otomatis menghapus `flicks_user_session`
- **Wishlist**
  - `fetchWishlist` hanya dipanggil saat `token` aktif
  - Saat error `401`, sesi langsung diarahkan ke `logout()`

## 2. Public Pages

### 2.1 Home Page

url: `/`

- **Navbar Section**
  - Latar berubah saat scroll (`scrollY > 20`)
  - Menampilkan `BrandMark` ungu
  - Menyediakan dropdown akun
  - Menyediakan menu mobile
  - Avatar memakai `loading="eager"`
  - Modal pencarian lokal dengan debounce 500 ms
  - Hasil pencarian maksimal 12 film
  - Thumbnail hasil pencarian memakai `loading="eager"`
  - Memanggil `fetchWishlist` saat `user && token && mounted`
- **Hero Section**
  - Poster lokal resolusi tinggi (`loading="eager"`, `fetchPriority="high"`)
  - Preview YouTube di-crop (`scale-[1.15]`) agar judul dan ikon YT tersembunyi
  - Gambar tampil 7 detik sebelum video diputar
  - Video preview berjalan 17 detik lalu bergeser otomatis ke slide berikutnya
  - Scroll melewati Hero (`< 50%`) langsung menjeda video
  - Modal trailer terbuka langsung menjeda video latar
  - Mendukung geser manual dengan drag
  - Status mute tersimpan di `localStorage`
- **Popular Series Section**
  - `MovieRow` maksimal 10 item dari `GET /movies`
  - Mendukung drag mouse dan layar sentuh
  - Menyediakan tombol panah kiri dan kanan
  - Efek pudar tepi memakai `maskImage`
- **New Releases Section**
  - `MovieRow` maksimal 8 item
  - Disaring berdasarkan `isNewEpisode`
- **My List Section**
  - `MovieRow` dari daftar `myList`
  - Bersumber dari `GET /wishlist` atau `localStorage`
- **Trending Now Section**
  - `MovieRow` dari `GET /movies/trending`
- **Footer Section**
  - Penutup halaman dengan `BrandMark` ungu

### 2.2 Movie Detail Page

url: `/list-movie/[id]`

- **Detail Section**
  - Kontainer `max-w-6xl` dengan grid 1–3 kolom
  - Data diambil via `GET /movie/:id`
  - Jumlah tontonan dicatat via `POST /movie/:id/view`
  - Mendukung toggle simpan ke `My List`
  - Sudut poster `rounded-3xl` tetap utuh saat hover
  - Poster tampil 5 detik sebelum preview trailer diputar
  - Video terjeda saat modal trailer terbuka
  - Status mute dan pause tersimpan di `localStorage`
- **Related Section**
  - `MovieRow` berisi rekomendasi film terkait
  - Dilengkapi `Navbar` dan `Footer`

### 2.3 Movie Redirect Page

url: `/movie/[id]`

- **Redirect Section**
  - Otomatis mengarahkan ke `/list-movie/[id]` via `router.replace`

### 2.4 Subscribe Page

url: `/subscribe`

- **Packages Section**
  - Grid 3 kolom (`max-w-6xl`, `pt-52 pb-48`)
  - Data paket diambil dari `GET /packages`
  - Menampilkan state loading saat mengambil data
  - Menampilkan `No Data` bila data kosong
  - Pembelian paket via `POST /payment/balance`
  - Dilengkapi `Navbar` dan `Footer`

## 3. Auth Pages

### 3.1 Login Page

url: `/login`

- **Form Section**
  - Grid 12 kolom (`max-w-6xl`) dengan form `max-w-md`
  - Menampilkan `BrandMark` ungu
  - Menyediakan toggle lihat sandi
  - Login email via `POST /login`
  - Login Google via `POST /auth/google`
  - Login Supabase via `POST /auth/supabase`
  - Dilengkapi `Navbar` dan `Footer`

### 3.2 Register Page

url: `/register`

- **Form Section**
  - Grid 12 kolom dengan form 2 kolom
  - Menampilkan `BrandMark` ungu
  - Menyediakan toggle lihat sandi
  - Pendaftaran via `POST /register`
  - Mendukung opsi login OAuth
  - Dilengkapi `Navbar` dan `Footer`

### 3.3 Forgot Password

url: `/forgot-password`

- **Form Section**
  - Grid 12 kolom dengan form ringkas
  - Menampilkan `BrandMark` ungu
  - Kirim tautan reset via `POST /forgot-password`
  - Dilengkapi `Navbar` dan `Footer`

### 3.4 Reset Password

url: `/reset-password`

- **Form Section**
  - Kontainer terpusat (`max-w-md`)
  - Menampilkan `BrandMark` ungu
  - Menyediakan toggle lihat sandi
  - Simpan sandi baru via `POST /reset-password`
  - Redirect otomatis setelah 3 detik

## 4. Dashboard Pages

### 4.1 Dashboard Layout

url: `/dashboard/*`

- **Sidebar Section**
  - Tetap di kiri pada desktop (`lg:pl-72`)
  - Berubah menjadi drawer pada mobile
  - Menampilkan `BrandMark` ungu
  - Menampilkan badge `Pro` untuk pelanggan aktif
  - Avatar memakai `loading="eager"`
- **Content Section**
  - Menggunakan `flex-1 flex flex-col min-h-screen`
  - Tanpa padding luar ganda agar footer rapat

### 4.2 Dashboard Page

url: `/dashboard`

- **Guide Section**
  - Memakai `min-h-screen`
  - Teks panduan terpusat
  - Dilindungi `withAdmin`

### 4.3 Profile Page

url: `/dashboard/profile`

- **Identity Section**
  - Subjudul: *Manage your profile and account.*
  - Grid 2–3 kolom (`max-w-6xl`)
  - Tanpa box blur luar di belakang kartu
  - Menyediakan toggle mode edit dan simpan
  - Ubah profil dan sandi via `PATCH /profile`
  - Menampilkan status langganan
  - Menampilkan lama bergabung
  - Avatar memakai `loading="eager"`
  - `Footer` rapat di bawah

### 4.4 Balance Page

url: `/dashboard/saldo`

- **Summary Section**
  - Header saldo dan grid 2 kolom (`max-w-6xl`)
  - Top up saldo via `POST /payment/topup`
  - Tarik saldo via `POST /payment/withdraw`
- **History Section**
  - Tabel riwayat transaksi berpaginasi
  - Data dari `GET /payment/transactions?page={page}&limit=6`
  - Dilengkapi `Footer`

### 4.5 Film Page

url: `/dashboard/kelola-film`

- **Catalog Section**
  - Subjudul: *Monitor and update Flicks catalog in real time.*
  - Menyediakan kolom pencarian
  - Menyediakan dropdown filter genre
  - Menyediakan paginasi
  - Tabel penuh pada desktop
  - Kartu grid 1–2 kolom pada mobile
  - Klik poster membuka modal pratinjau zoom
- **Modal Section**
  - Tambah data via `POST /movie`
  - Ubah data via `PATCH /movie/:id`
  - Hapus data via `DELETE /movie/:id`
  - Unggah poster via `POST /upload`
  - Dilindungi `withAdmin`
  - Dilengkapi `Footer`

### 4.6 Movie Page

url: `/dashboard/kelola-movie`

- **Catalog Section**
  - Tampilan dan alur identik dengan `/dashboard/kelola-film`
  - Mendukung paginasi dan zoom poster
  - Dilindungi `withAdmin`
  - Memakai endpoint dan modal yang sama
