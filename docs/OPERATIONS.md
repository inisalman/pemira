# Panduan Operator & Panitia PEMIRA (P8-07)

Referensi: PRD bagian 11, SDD bagian 11. Terakhir diperbarui: 2026-09-16.

## 1. Operasi harian

- Login dashboard admin: `POST /api/v1/auth/login` dengan jenis akun Panitia.
- Monitoring: `GET /api/v1/admin/elections/:id` untuk status periode; log
  aplikasi berada di stdout container aplikasi EasyPanel (rotasi oleh Log
  Rotate bawaan; retensi mengikuti D-09 setelah disahkan).
- Health check: EasyPanel HTTP probe ke `GET /` (200). DB liveness via
  panel service Postgres.

## 2. Alur panitia end-to-end (P8-06 checklist)

1. Masukkan jurusan/kontes/calons saat periode DRAFT (edit terkunci setelahnya).
2. Impor DPT: unduh template `GET /api/v1/admin/voters/template`, isi sheet
   DATA (VOTER_TYPE/IDENTIFIER_TYPE/IDENTIFIER_VALUE/NAME/DEPARTMENT_CODE),
   unggah `POST /api/v1/admin/voters/import` → tinjau error → COMMIT.
3. Distribusi password awal: `POST /api/v1/admin/voters/:id/issue` (kredensial
   dicetak sekali; tidak tersimpan plaintext).
4. Hak pilih: `GET/POST /api/v1/admin/elections/:id/rights` (DEFAULT otomatis;
   ADMIN untuk pengecualian).
5. READY → dua akun panitia berbeda menyetujui OPEN (alur actions approve).
6. Voting: pemilih login → dashboard kontes → kirim → simpan kuitansi.
7. Jeda (PAUSED) tidak menghapus suara; pulihkan via approve dua akun.
8. Closed → snapshot resmi (rekonsiliasi otomatis) → PUBLISHED.
9. Gangguan: jangan buka ulang periode CLOSED (D-13); eskalasi ke pj. teknis.

### Koreksi pemilih yang terlewat saat voting

Gunakan koreksi bila NIM, jurusan, dan hak pilih dasar mahasiswa sesuai dengan
DPT yang disahkan sebelum voting dibuka serta mahasiswa belum tercatat di DPT aplikasi.

1. Jeda voting melalui **Operasional**. Cocokkan NIM, jurusan, dan hak pilih dasar dengan DPT awal.
2. Pastikan mahasiswa punya akun aktif di menu **Pemilih**. Buat akun bila belum ada.
3. Di **Operasional → Koreksi DPT**, cari mahasiswa berdasarkan NIM atau nama.
   Hasil menampilkan akun aktif yang belum masuk DPT periode ini, beserta jurusan
   dan NIM tersamarkan. Pilih mahasiswa yang cocok, isi rujukan dokumen DPT awal
   dan alasan, lalu konfirmasi pencocokan data. Hindari nama atau NIM dalam
   rujukan dan alasan.
4. Setelah tersimpan, periksa jumlah hak yang ditambahkan dan lanjutkan voting
   melalui alur pemulihan. Ajukan ulang usulan pemulihan yang dibuat sebelum
   koreksi karena versi konfigurasi sudah berubah.

Koreksi berlaku untuk satu mahasiswa per pengajuan sampai jadwal voting
berakhir. Jika mahasiswa sudah terdaftar dan hanya kehilangan akses, gunakan
reset password di menu **Pemilih**. Panitia menangani kasus di luar DPT awal
melalui prosedur insiden.

## 3. Impor bermasalah

- `POST .../voters/import` menolak file > 2 MB, non-xlsx, formula, > 2000 baris.
- Baris CONTOH di template dilewati otomatis.
- Kegagalan VALIDATED → kirim ulang file baru; batch lama tetap terpisah.
- Re-import mempertahankan `password_hash` lama (jangan reset tanpa sengaja).

## 4. Backup / restore (P8-04)

- Tujuan luar VPS: DISKUSI — jadwal, retensi, dan penanggung jawab di D-09
  (wajib disahkan sebelum data riil).
- Restore hanya di lingkungan terisolasi. Larangan: meneruskan restore yang
  menghilangkan suara terkonfirmasi tanpa keputusan panitia.
- `scripts/nfr02-restart.ts` membuktikan suara tetap selamat setelah restart
  aplikasi/DB.

## 5. Reset akses

- Reset password admin: `POST /api/v1/admin/users/:id/reset-password`
  (memerlukan autentikasi ulang password petugas).
- Pemilih: issue ulang password via import pipeline tanpa menyentuh hash.

## 6. Eskalasi insiden

1. Cek status & audit: dashboard admin → audit page.
2. Selisih suara → jalankan rekonsiliasi (action SNAPSHOT membantu lapor).
3. Keputusan mengulang pemilihan = wewenang panitia (D-13), bukan operator.

## 7. Catatan deploy (P8-02/P8-03)

- **Build image di luar VPS** (laptop/CI) lalu push ke registry, terutama pada VPS berbagi dengan margin RAM/swap tipis agar `nuxt build` tidak memicu OOM pada layanan lain.
- Runtime Node: **≥ 22.19 / ≥ 24.11** diperlukan (`require(esm)` untuk `oxc-parser` yang dipakai tree-shake Nuxt).
- Secrets memakai env-namespace `NUXT_*` (plus `DATABASE_URL` untuk migrasi dan `PG_POOL_MAX` opsional); jangan dicetak ke log atau disimpan di repo.
- **Anggaran resource container (VPS berbagi 4 vCPU / ~8 GiB RAM):**
  - App Nuxt/Nitro: limit `512 MiB` RAM, `1 vCPU`, `PG_POOL_MAX=5` (maks. `8` bila Postgres khusus).
  - PostgreSQL: limit `512 MiB` RAM, `0.5–1 vCPU`, `shared_buffers=128MB`, `work_mem=2MB`, `max_connections>=20`.
- **Volume persisten wajib:** data PostgreSQL dan `NUXT_UPLOAD_DIR` (pastikan writable oleh `USER app` di container).
- **Reverse proxy:** set `NUXT_TRUSTED_PROXY_COUNT` sesuai topologi (`1` di belakang EasyPanel/Traefik langsung; `2` jika melalui Cloudflare orange-cloud → Traefik).
- **Perintah ops di dalam container produksi:**
  - Migrasi: `node .output/server/ops/database/migrate.js` (hanya saat tidak ada voting `OPEN`).
  - Buat/reset admin: `node .output/server/ops/database/create-admin.js <identifier> <password>`.
- Untuk prosedur langkah demi langkah khusus AI Agent di VPS, lihat [docs/VPS_AGENT_DEPLOY.md](VPS_AGENT_DEPLOY.md).
