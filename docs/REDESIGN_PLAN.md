# Rencana penerapan desain PEMIRA ke seluruh halaman

8 Desember 2026 · Rencana implementasi

Penerapan antarmuka untuk 18 rute tersedia di workspace sejak 9 Desember 2026. Verifikasi database uji masih menunggu lingkungan yang mengizinkan koneksi PostgreSQL lokal. [Hasil verifikasi penerapan](../design-qa.md#verifikasi-penerapan-ke-seluruh-halaman)

Landing page PEMIRA 2026/2027 menjadi acuan untuk warna, tipografi, navigasi publik, dan hierarki aksi. Desain Wonder mencakup halaman `/`. Halaman dalam akan mengadopsi pola visualnya dengan tata letak yang sesuai untuk formulir, surat suara, tabel, dan laporan. Landing page sudah diperiksa di desktop dan mobile dengan data simulasi. [Implementasi landing page](../app/pages/index.vue) · [Catatan QA](../design-qa.md)

Pekerjaan mencakup seluruh rute halaman yang ada dan komponen bersama. Gunakan rute, API, izin, data, dan alur persetujuan yang sudah tersedia. Pemungutan suara memakai status dari API dan alur konfirmasi serta tanda terima yang berlaku. [Aturan proyek](../AGENTS.md) · [Rancangan sistem](SDD.md)

## Fondasi desain

| Peran | Acuan landing page | Penerapan |
| --- | --- | --- |
| Tipografi | Plus Jakarta Sans | Gunakan tumpukan font global. Terapkan hierarki judul yang konsisten melalui `PageHeader` dan ukuran yang sesuai untuk formulir dan tabel. |
| Teks dan batas | `#14201B` untuk teks, `#5A6B63` untuk teks pendukung, `#DFE7E2` untuk garis pemisah | Petakan ke token teks dan batas yang sudah ada. Periksa kontras teks, kontrol, dan indikator fokus. |
| Aksi dan navigasi | `#00475E` untuk tombol solid dan label biru, `#03754C` untuk tautan teks | Gunakan token sesuai fungsi. Terapkan pada tombol, tautan, dan fokus, termasuk keadaan hover, loading, dan disabled. |
| Permukaan | Putih untuk permukaan utama, `#F1F6F7` untuk bagian pendukung | Gunakan latar lembut untuk pengelompokan konten. Pertahankan garis baris untuk tabel dan daftar yang padat. |
| Penanda status | `#D5EAF1` untuk tint biru, `#2498B4` untuk batas pemungutan, `#FDF3DD` dan `#DD6A03` untuk agenda berjalan | Pakai label teks untuk status. Pertahankan peran semantik sukses, peringatan, dan gagal pada komponen yang sama. |
| Spasi dan bentuk | Kontainer publik 1120 px, margin mobile 20 px, tombol utama berbentuk pil | Samakan header, footer, dan margin halaman publik. Gunakan lebar yang sesuai untuk form dan dashboard serta ruang yang cukup untuk matriks panitia. |

Terapkan token di `app/assets/css/main.css` dan gunakan kembali `AppButton`, `AppInput`, `AppAlert`, `AppDialog`, `AppTable`, `AppPagination`, serta kontrol pilihan. Ganti warna lokal yang punya peran sama dengan token. Pertahankan gradasi biru dan oranye sebagai ciri hero beranda. [CSS global](../app/assets/css/main.css)

## Urutan pengerjaan

1. **Token dan komponen bersama.** Catat tampilan awal tiga layout dan halaman utama di desktop dan mobile. Selaraskan warna, fokus, ukuran tombol, permukaan, dan tipografi. Sambungkan token landing page yang dapat dipakai ulang, lalu bandingkan ulang halaman `/` dengan mockup Wonder.
2. **Portal publik dan akses akun.** Selaraskan `default.vue` dengan header dan footer beranda. Samakan navigasi publik dan menu mobile, kemudian terapkan pola yang sama ke Quick Count, Hasil Resmi, Riwayat, login, dan akun.
3. **Alur pemilih.** Selaraskan `voter.vue`, dashboard, dan surat suara dalam satu tahap agar status hak pilih, pemilihan calon, konfirmasi, dan tanda terima dapat diuji berurutan.
4. **Alur panitia.** Selaraskan `admin.vue` dan dashboard. Terapkan komponen yang sama ke periode, calon, DPT, hak pilih, operasi, dan laporan. Periksa semua tabel, filter, dialog, dan persetujuan setelah perubahan komponen bersama.
5. **Verifikasi menyeluruh.** Periksa setiap rute dan kondisi pada tabel di bawah. Simpan screenshot desktop dan mobile serta hasil pengujian per alur.

## Cakupan halaman

| Rute | Perubahan visual | Alur yang diperiksa |
| --- | --- | --- |
| `/` | Jadikan hero, agenda, navigasi, dan footer sebagai pembanding saat token dibagikan | Urutan kartu di desktop dan mobile, tautan jadwal, CTA sesuai status API, tampilan gagal dan coba lagi |
| `/quick-count`, `/quick-count/[electionId]`, `/results` | Satukan judul, daftar periode, label status, dan gaya rekap | Pilih periode, lihat hasil sementara atau resmi, periksa keadaan kosong, gagal, dan data belum diperbarui |
| `/riwayat` | Selaraskan pembuka, permukaan statistik, dan daftar periode | Baca judul, rentang tanggal, statistik, dan catatan untuk setiap periode dari layar kecil |
| `/login`, `/admin/login`, `/account` | Samakan gaya form, label, bantuan, dan pesan status. Pertahankan konteks pemilih dan panitia pada judul dan navigasi. | Login NIM/NIP dan login panitia, kredensial gagal, sesi berakhir, ganti password |
| `/voter`, `/voter/contests/[id]` | Selaraskan status hak pilih, kartu calon, pilihan, dialog konfirmasi, dan tanda terima | Kontes aktif dan sudah dipilih, pembatalan dialog, pengiriman, status setelah respons gagal atau sesi habis |
| `/admin` | Terapkan hierarki baru pada navigasi, ringkasan periode, dan tugas panitia | Periode kosong atau aktif, tautan ke fungsi terkait, akses menurut peran |
| `/admin/elections`, `/admin/candidates` | Selaraskan filter, tabel, formulir, dan dialog operasi | Buat dan edit periode, kandidat pasangan atau individu, unggah foto, konfirmasi hapus |
| `/admin/voters` | Samakan gaya pencarian, tabel DPT, pagination, dan dialog impor/reset | Tambah dan edit pemilih, validasi lalu simpan impor, reset password, tampilkan error per tahap |
| `/admin/rights`, `/admin/rights/matrix` | Selaraskan ringkasan kesiapan, tabel matriks desktop, kartu mobile, dan aksi simpan | Pilih periode, ubah beberapa hak, tampilkan perubahan tertunda, simpan dengan alasan |
| `/admin/operations`, `/admin/reports` | Selaraskan status periode, antrean persetujuan, tabel agregat, ekspor, dan audit | Ikuti alur persetujuan yang ada, tampilkan label resmi sesuai status publikasi, periksa data agregat dan ekspor |

## Kriteria penerimaan

- Setiap rute memiliki tampilan desktop dan mobile yang diperiksa pada lebar 1440 dan 390 px. Pada 320 px, pastikan navigasi dan alur utama tetap dapat digunakan. Bila tabel memang memerlukan gulir horizontal, batasi gulir ke area tabel.
- Tab dan Shift+Tab mengikuti urutan interaksi. Fokus terlihat. Escape dan pengembalian fokus bekerja pada menu atau dialog yang mendukungnya. Periksa kontras sesuai target aksesibilitas proyek.
- Cek status memuat, kosong, gagal, berhasil, dan tidak memiliki akses sesuai fungsi halaman. Gunakan teks untuk membedakan status. Gunakan data sintetis saat mengambil screenshot akun, DPT, dan surat suara.
- Jalankan `npm run typecheck`, `npm run build`, dan `npm test -- --run`. Pengujian integrasi memerlukan PostgreSQL uji. Ulangi alur login, pemberian suara, hasil publik, dan operasi panitia pada aplikasi yang terhubung ke database uji. [Panduan menjalankan proyek](../README.md)
