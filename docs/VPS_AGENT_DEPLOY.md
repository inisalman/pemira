# Panduan Deploy & Operasi PEMIRA untuk AI Agent VPS

Dokumen ini adalah runbook operasional khusus untuk **AI Agent yang mengelola deployment PEMIRA di VPS produksi (Docker Swarm / EasyPanel)**. Ikuti dokumen ini bersama [AGENTS.md](../AGENTS.md) dan [OPERATIONS.md](OPERATIONS.md).

> **PERINGATAN KEAMANAN:** Jangan pernah mencetak, mencatat ke log, atau menyimpan nilai rahasia (`NUXT_DATABASE_URL`, `DATABASE_URL`, `NUXT_SESSION_SECRET`, password admin, token) maupun IP produksi ke repository Git.

---

## 1. Aturan Keselamatan Mutlak (Hard Guardrails)

Sebelum menjalankan perintah apa pun di VPS, patuhi aturan berikut:

1. **DILARANG deploy atau menjalankan migrasi saat ada periode berstatus `OPEN`.**
   Jika perlu pemeliharaan mendesak, minta panitia menjeda periode (`PAUSED`) terlebih dahulu.
2. **DILARANG menjalankan `database/seed.ts` di database produksi.**
   Seed hanya untuk data sintetis dev/staging.
3. **DILARANG menghapus/reset volume PostgreSQL atau volume foto kandidat produksi.**
4. **DILARANG menjalankan `nuxt build` / `docker build` di dalam VPS bila RAM tersedia tipis atau swap penuh** — lakukan build di mesin luar/CI lalu pull image ke VPS agar tidak memicu OOM killer pada layanan lain di node yang sama.
5. **DILARANG membaca atau mengekspor pasangan identitas pemilih dengan pilihan suara (`ballots`).**

---

## 2. Profil Runtime Kode Saat Ini

Deployment harus disesuaikan dengan perilaku aplikasi terbaru:

| Komponen | Perilaku Aktual di Kode | Implikasi Deploy |
| :--- | :--- | :--- |
| **Voting lock** (`server/services/voting/ballots.ts`) | `FOR SHARE OF e` (periode) + `FOR UPDATE OF vr` (hak pilih), `lock_timeout=3000ms`, `statement_timeout=5000ms`. Timeout dipetakan ke `503 SERVICE_UNAVAILABLE`. | Pemilih paralel tidak saling mengunci; transaksi macet dilepas cepat tanpa menumpuk RAM. |
| **DB Connection Pool** (`database/db.ts`) | Default `max: 5` (dapat diatur via `PG_POOL_MAX`, rentang aman `1–20`), dilengkapi `pool.on('error')`. | Pertahankan `PG_POOL_MAX=5` (atau maks. `8` jika Postgres khusus PEMIRA) dan pastikan `max_connections` Postgres ≥ `20`. |
| **Argon2id Login** (`server/utils/password.ts`) | 19 MiB RAM × maks. 2 paralel (`HashSemaphore(2, 25)`). Antrean login > 25 langsung mengembalikan `503 SERVICE_UNAVAILABLE`. | Penggunaan RAM hashing stabil (~38 MiB), aman untuk VPS berbagi dengan margin RAM ketat. |
| **Quick Count Cache** (`server/api/v1/public/quick-count/[electionId].get.ts`) | Single-flight cache 5 detik (cold miss & stale refresh), eviction otomatis pada `STATE_INVALID`/`NOT_FOUND`, header `Cache-Control: public, max-age=5`. | 600 penonton bersamaan tidak memicu stampede query ke Postgres. |
| **Foto Kandidat** (`server/services/elections/photos.ts`) | Re-encode ke WebP via `sharp`, disimpan ke `NUXT_UPLOAD_DIR` (default `/app/storage/candidate-photos`). | Wajib mount volume persisten dan dapat ditulis oleh user non-root `app` di container. |

---

## 3. Pre-Flight Check di VPS (Wajib Sebelum Deploy)

Jalankan pemeriksaan ringan ini sebelum menarik image atau me-restart service:

1. **Cek RAM & Swap:**
   ```bash
   free -h
   ```
   - Jika swap penuh (`100%`) atau RAM tersedia < `1.5 GiB`, **jangan build di VPS** dan pastikan tidak ada container lain yang bocor memori sebelum membuka voting.
2. **Cek Disk & Docker Image Reclaimable:**
   ```bash
   df -h /
   docker system df
   ```
   - Jika image lama menumpuk dan disk > 70%, bersihkan image tak terpakai dengan aman:
     ```bash
     docker image prune -f
     ```
     *(Jangan gunakan `docker system prune --volumes` karena bisa menghapus volume yang tidak sedang ter-mount.)*
3. **Pastikan Tidak Ada Pemilihan `OPEN`:**
   Periksa via `GET /api/v1/public/elections` bahwa tidak ada periode berstatus `OPEN` sebelum rollout/migrasi.

---

## 4. Konfigurasi Environment Variable Produksi

Setel variabel berikut di panel EasyPanel / secret store VPS (bukan di file `.env` dalam Git):

| Variable | Wajib | Nilai / Panduan |
| :--- | :---: | :--- |
| `NODE_ENV` | Ya | `production` |
| `NITRO_HOST` | Ya | `0.0.0.0` |
| `NITRO_PORT` | Ya | `3000` |
| `NUXT_DATABASE_URL` | Ya | Connection string PostgreSQL produksi (rahasia). |
| `DATABASE_URL` | Ya | Sama dengan `NUXT_DATABASE_URL` (dipakai script `migrate.js` & `create-admin.js`). |
| `NUXT_SESSION_SECRET` | Ya | String acak kuat (`openssl rand -base64 48`, rahasia). |
| `NUXT_PUBLIC_APP_NAME` | Opsional | `PEMIRA` |
| `NUXT_TRUSTED_PROXY_COUNT` | **Ya** | `1` jika langsung di belakang Traefik/EasyPanel; **`2`** jika lewat Cloudflare orange-cloud → Traefik/EasyPanel; `0` hanya bila tanpa proxy. |
| `NUXT_UPLOAD_DIR` | **Ya** | Path volume persisten di dalam container, mis. `/data/candidate-photos` (atau `/app/storage/candidate-photos`). |
| `PG_POOL_MAX` | Opsional | `5` (default; naikkan maksimal ke `8` hanya bila Postgres didedikasikan dan `max_connections >= 30`). |

---

## 5. Anggaran Resource Container & PostgreSQL

Untuk single-node VPS berbagi (4 vCPU, ~8 GiB RAM, banyak service Swarm aktif), terapkan resource limit berikut pada service PEMIRA di EasyPanel/Docker Swarm:

| Service | Memory Limit | CPU Limit | Konfigurasi Tambahan |
| :--- | :--- | :--- | :--- |
| **App (`pemira`)** | **`512 MiB`** (reservation `256 MiB`) | **`1.0 vCPU`** | Health check `GET /` (HTTP 200), port `3000` |
| **DB (`pemira-postgres`)** | **`512 MiB`** (reservation `256 MiB`) | **`0.5–1.0 vCPU`** | PostgreSQL 17, `shared_buffers=128MB`, `work_mem=2MB`, `maintenance_work_mem=32MB`, `max_connections=20` (atau `30`) |

### Volume Persisten Wajib
1. **PostgreSQL data** → `/var/lib/postgresql/data`
2. **Foto kandidat** → path yang sama dengan `NUXT_UPLOAD_DIR` (mis. `/data/candidate-photos`).  
   **Penting:** Container app berjalan sebagai user non-root `app`. Pastikan direktori volume `NUXT_UPLOAD_DIR` dapat ditulis oleh UID/GID user `app` (atau siapkan init/chown sebelum upload foto pertama).

---

## 6. Prosedur Build, Deploy, & Migrasi

### A. Build Image (Disarankan di Luar VPS / CI)
1. Pastikan branch `main` sudah up to date dan lolos:
   ```bash
   pnpm run typecheck
   pnpm test tests/unit
   ```
2. Build image Linux (`linux/amd64` untuk VPS x86_64) di mesin luar/CI dan push ke registry:
   ```bash
   docker build --platform linux/amd64 -t <registry>/pemira:<tag> .
   docker push <registry>/pemira:<tag>
   ```
   > **Catatan penting jika build gagal `ERR_PNPM_UNSUPPORTED_PLATFORM`:** pastikan `package.json` tidak mencantumkan binding spesifik macOS (`@oxc-parser/binding-darwin-arm64`) di `devDependencies` sebelum build Linux.

### B. Rollout Service di EasyPanel / Swarm
1. Perbarui image tag service `pemira` ke `<registry>/pemira:<tag>`.
2. Pastikan seluruh env var (§4), volume persisten (§5), dan resource limit (§5) terpasang.
3. Jalankan deploy/update service dan tunggu health check `GET /` berstatus healthy.

### C. Migrasi Database (Hanya Saat Tidak Ada Voting `OPEN`)
Jalankan di dalam container aplikasi produksi yang baru:
```bash
node .output/server/ops/database/migrate.js
```
Script bersifat idempotent (mencatat migrasi yang sudah berjalan di tabel `schema_migrations`).

### D. Bootstrap Akun Admin Awal (Jika Belum Ada)
Jalankan interaktif/aman tanpa mencatat password ke log publik:
```bash
node .output/server/ops/database/create-admin.js <admin_identifier> "<strong_password>"
```
Disarankan membuat minimal **2 akun admin berbeda** untuk alur persetujuan dua petugas (D-10).

---

## 7. Checklist Verifikasi Pasca-Deploy

Jalankan verifikasi berikut segera setelah deploy selesai:

1. **Health check aplikasi:** `GET /` mengembalikan HTTP `200`.
2. **API publik & koneksi DB:** `GET /api/v1/public/elections` mengembalikan HTTP `200` dengan JSON `{"elections":[...]}` dan header `cache-control: no-store`.
3. **Header keamanan:** Pastikan respons mengandung `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, dan `Strict-Transport-Security` (di HTTPS produksi).
4. **Proxy IP & Rate Limit:** Pastikan `NUXT_TRUSTED_PROXY_COUNT` sesuai topologi proxy (jangan `0` jika di belakang Traefik/Cloudflare).
5. **Persistensi foto kandidat:** Uji upload 1 foto pada periode `DRAFT`, restart container app, lalu pastikan `GET /api/v1/public/candidate-photos/<key>` tetap mengembalikan HTTP `200` (`image/webp`).
6. **Cek log container:** Pastikan tidak ada error koneksi DB, `EACCES`, atau crash loop (`docker service logs --tail 100 <service_pemira>`).

---

## 8. Monitoring & Penanganan Insiden

- **Lonjakan `503 SERVICE_UNAVAILABLE`:**
  - Bisa berasal dari antrean Argon2id > 25 (`HashSemaphore`) saat lonjakan login bersamaan, atau `lock_timeout`/`statement_timeout` saat transaksi voting.
  - Ini perilaku proteksi normal agar VPS tidak OOM; pemilih cukup mencoba ulang beberapa detik kemudian. Jika berlangsung > 2 menit, cek beban CPU/RAM node (`docker stats --no-stream`) dan status Postgres.
- **Swap penuh / OOM risk:**
  - Cek `docker stats --no-stream` dan `dmesg -T | grep -i oom`. Jangan jalankan proses build atau backup berat bersamaan dengan jam sibuk voting.
- **Rollback:**
  - Rollback aplikasi dilakukan dengan mengembalikan image tag ke versi stabil sebelumnya.
  - **Jangan** melakukan rollback skema DB secara destruktif (migrasi bersifat forward-only); selalu backup Postgres sebelum migrasi besar.
