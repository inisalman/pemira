# QA landing page PEMIRA

Perbandingan di Safari memakai agenda 8 Desember 2026 saat masa kampanye. Referensi berasal dari `design/landing-page/screenshots/` di worktree Wonder `inisalman/landing-page-pemira-ideas`. Preview merender komponen Vue dan CSS halaman yang sama dengan respons API simulasi.

| Tampilan | Referensi | Preview |
| --- | --- | --- |
| Desktop 1440 px | `desktop.jpg`, 576 × 1016 px | Kedua sisi dibandingkan pada lebar 576 px |
| Mobile 390 px | `mobile.jpg`, 199 × 2047 px | Kedua sisi dibandingkan pada lebar 199 px |
| Hero mobile 390 px | `mobile-hero.jpg`, 390 × 700 px | Kedua sisi dibandingkan pada ukuran asli dengan header di luar area perbandingan |

Pada render awal, rentang tanggal lintas bulan terlipat di desktop. Jadwal, daftar organisasi, dan panduan mobile juga terlihat lebih rapat. Format singkat untuk rentang lintas bulan, penyesuaian jarak baris, dan pembatasan lebar judul organisasi menyelaraskan perbandingan akhir. Tipografi Plus Jakarta Sans, gradasi hero, penanda status, susunan bagian, dan keenam logo sudah diperiksa. Tinggi baris mengikuti panjang teks dan kondisi status API.

Ketujuh skenario browser lolos dengan data simulasi. Pemeriksaan mencakup lebar 320, 390, dan 1440 px, 12 agenda, tautan ke jadwal, CTA saat pemilihan dibuka, dijeda, dan dipublikasikan, serta percobaan ulang saat API gagal. Pengujian manual di Safari memastikan Escape menutup menu mobile dan mengembalikan fokus ke tombol Menu.

Preview Nuxt dengan PostgreSQL belum bisa dijalankan karena sandbox memblokir akses port dan koneksi lokal.

final result: passed
