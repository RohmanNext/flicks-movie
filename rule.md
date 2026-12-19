# Aturan Proyek

## 1. Tiga Kata

Berlaku untuk nama file, identifier logika, dan judul markdown:

- `HalloDataBaikTerbaru` → salah
- `HalloDataTerbaru` → benar
- `HalloDataBaikTerbaru.ts` → salah
- `HalloDataTerbaru.ts` → benar

## 2. Larangan Build

Dilarang menjalankan perintah `npm run build` atau `compile_applet`.

## 3. Kunci Desain

Dilarang menambah atau mengubah desain UI tanpa izin eksplisit.

## 4. Estetika Minimalis

Pertahankan tata letak minimalis modern setara senior dengan ruang kosong luar (_margin_ dan _padding_) yang seimbang.

## 5. Batas Tipografi

Ketebalan huruf (_font weight_) tidak boleh melebihi `font-semibold`.

## 6. Batas Baris

Maksimal **1800–2100 baris** per file; pecah kode berlebih ke komponen terpisah.

## 7. Folder Backend

Dilarang membuat folder `app/api`. Struktur `backend` berisi `index.ts`, `app.ts`, `prisma.ts`, dan `config.ts`, serta folder `router`, `controller`, `services`, `utils`, `middleware`, dan lainnya. Semua file dan folder tersebut wajib menerapkan konsep OOP yang robust serta dipanggil melalui `app.ts`.

## 8. Garis Pemisah

Dilarang menambahkan tag `<hr>` atau border pemisah bagian (`border-t`, `border-b`) tanpa izin, kecuali pada `HomeView`, `Footer`, dan `FaqView` yang secara eksplisit diizinkan; bagian lainnya wajib dipisahkan murni menggunakan ruang kosong (_whitespace_).

## 9. Standar Komunikasi

- **Bahasa File:** Seluruh dokumentasi `.md` wajib menggunakan Bahasa Indonesia; selain `.md` (kode, komentar, teks website) wajib menggunakan Bahasa Inggris.
- **Kejelasan Niche:** Jelaskan secara singkat, ringkas, dan fokus.
- **Nada Natural:** Gunakan bahasa yang natural (_human_), ramah (_friendly_), dan tetap profesional.
- **Tuntas Penuh:** Setiap instruksi wajib selesai 100% tuntas.
- **Kunci Konfigurasi:** Jangan mengganggu konfigurasi atau kode lain tanpa izin.

## 10. Tinggi Halaman

Setiap halaman wajib memiliki tinggi minimumnya sendiri agar tidak menyusut saat daftar item terbatas, kosong, atau sedang disaring.

## 11. Ukuran Tombol

Ukuran tombol wajib menyesuaikan setiap perangkat secara proporsional antara ponsel, tablet, dan komputer tanpa mengubah ukuran tombol versi komputer yang sudah sesuai.

## 12. Batas Update

Dilarang mengubah atau memperbarui kode maupun dokumen secara berulang pada bagian yang sudah konsisten, tepat, dan berjalan baik karena berisiko merusak aplikasi.
