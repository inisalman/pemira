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

## Verifikasi penerapan ke seluruh halaman

9 Desember 2026. Safari merender 18 rute dengan respons API sintetis. Sebanyak 54 pemeriksaan rute pada lebar 320, 390, dan 1440 px lolos. Tidak ditemukan gulir horizontal pada dokumen. Tabel DPT bergulir di dalam kontainernya dan matriks hak pilih beralih ke kartu pada layar kecil.

| Pemeriksaan | Hasil |
| --- | --- |
| 17 skenario antarmuka | Lolos. Mencakup percobaan ulang API, label hasil resmi, hasil sementara yang belum diperbarui, login pemilih dan panitia, validasi ganti password, surat suara dijeda, konfirmasi dan tanda terima, pemulihan setelah respons kiriman terputus, dialog DPT dan kandidat, edit jadwal, penyimpanan perubahan hak, persetujuan, serta permintaan ekspor hasil resmi. |
| Navigasi dan fokus | Escape menutup menu publik dan panitia serta mengembalikan fokus ke tombol Menu. Pada dialog edit jadwal, Tab dan Shift+Tab berpindah antara Batal dan Simpan perubahan. Escape mengembalikan fokus ke Edit jadwal. |
| Perbandingan tampilan | Hero desktop dan mobile diperiksa berdampingan dengan referensi Wonder. Galeri lokal menampilkan semua rute dalam ukuran 1440 dan 390 px. |
| Kontras token | Teks pendukung pada permukaan lembut 5,18:1. Teks tombol utama 10,18:1. Tautan footer 5,35:1 dan garis kontrol pada permukaan putih 3,61:1. |
| Build dan unit | Pemeriksaan tipe, build produksi, dan 7 tes unit lulus pada Node 24.19.0. |
| Integrasi PostgreSQL | Tujuh suite berhenti sebelum skenario integrasi berjalan. Sandbox menolak koneksi ke PostgreSQL lokal dengan `Operation not permitted` dan percobaan menjalankan Nuxt lokal gagal saat membuka port dengan `EPERM`. |
