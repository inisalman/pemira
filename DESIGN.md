# Arahan desain PEMIRA

## Landing page PEMIRA 2026/2027

Landing page memakai referensi Wonder `design/landing-page` dengan Plus Jakarta Sans, tombol biru tua `#00475E`, tautan hijau `#03754C`, dan gradasi biru muda ke oranye pada hero. Implementasinya menjadi acuan visual untuk penyelarasan halaman publik, pemilih, dan panitia. [Landing page](app/pages/index.vue) · [Rencana penerapan](docs/REDESIGN_PLAN.md)

Portal publik memakai kontainer 1120 px dan margin minimum 20 px. Header halaman dalam memakai permukaan `#F1F6F7` dan batas biru `#2498B4` yang mengikuti kartu jadwal pemungutan. Judul dan tindakan utama mendapat ruang paling besar. Panel yang berisi formulir, surat suara, dan tabel memakai permukaan sederhana dan garis pemisah. Aksen emas tetap dipakai pada grafik suara. [Token dan gaya bersama](app/assets/css/main.css)

## Palet logo PEMIRA sebelum penerapan desain beranda

Logo resmi obor PEMIRA (`public/logo-pemira.webp` dan `public/logo-mark.webp`) menjadi dasar palet 8 Desember 2026. Tabel ini mencatat palet sebelum warna antarmuka mengikuti desain beranda.

| Peran | Token CSS | Nilai | Sumber logo |
| --- | --- | --- | --- |
| Primary (aksi utama, tautan, fokus) | `--color-primary` | `#0B5E7D` | Api luar biru-teal |
| Primary strong (hover, penekanan, gradien gelap) | `--color-primary-strong` | `#073E54` | Inti & ujung atas api |
| Flame cyan (kicker/ikon pada panel gelap) | `--color-primary-sky` | `#7CCAE5` | Api dalam biru cerah |
| Accent (CTA bantuan, tanda BEM, batang suara) | `--color-accent` / `--color-accent-strong` | `#E5980A` / `#CC8204` | Obor & huruf emas PEMIRA |
| Permukaan terang | `--color-bg` / `--color-surface-muted` | `#F8FBFD` / `#F0F6F9` | Latar porselen sejuk |
| Teks & batas | `--color-text` / `--color-text-muted` / `--color-border` | `#0F222D` / `#4E6775` / `#DBE7EE` | Tinta marine selaras inti api |

## Referensi portal publik, 16 September 2026

Pemilik proyek memilih desain `stitch_pemira_modern_portal_redesign/code.html` dan `screen.png` sebagai referensi landing page. Portal mengikuti susunan section, foto hero, font Plus Jakarta Sans, hijau `#005D42`, latar terang `#FAF8FF`, section lavender `#F2F3FF`, dan aksen amber dari referensi tersebut.

Landing page memakai layout penuh dengan container 1216 px, header navigasi, pengumuman, hero dua kolom, pengenalan MPM/BEM/HIMA, enam kategori organisasi, tata tertib, panduan, bantuan, dan footer. Hijau menandai aksi utama; amber membedakan BEM dan bantuan. Foto memakai aset dari referensi. Jadwal berasal dari API; langkah panduan mengikuti alur akun dan konfirmasi suara yang tersedia di aplikasi.

Perubahan ini khusus portal publik; arahan sebelumnya di bawah tetap menjadi dasar halaman lain.

Versi 1.0 · 14 September 2026

Sumber arahan: pemilik proyek. Dokumen ini mencatat pilihan visual yang diberikan pengguna; belum ada implementasi antarmuka.

| Elemen | Arahan |
| --- | --- |
| Gaya | Modern light |
| Warna hijau utama | `#2A6B5C` |
| Warna putih hangat | `#FFF9F2` |
| Font | Inter |

Arahan berlaku untuk halaman publik, login, dashboard pemilih, surat suara, quick count, dan halaman admin. Tema gelap tidak termasuk permintaan saat ini.

Detail komponen, ukuran, jarak, status interaksi, dan tampilan ponsel akan diterapkan serta diperiksa pada fase antarmuka. Kebutuhan keyboard, pembaca layar, dan indikator status mengikuti NFR-05 di [PRD](docs/PRD.md). Warna status tambahan, jika diperlukan, harus membantu menjelaskan keadaan seperti gagal atau berhasil tanpa mengganti palet utama.

Urutan pelaksanaan terdapat di [rencana implementasi](docs/IMPLEMENTATION_PLAN.md), dengan checklist di [TASKLIST](docs/TASKLIST.md).
