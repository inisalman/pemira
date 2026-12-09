# Dokumentasi PEMIRA

Versi 0.5 · 14 September 2026 · Draft untuk ditinjau

PEMIRA adalah aplikasi pemilihan raya Poltekkes Jakarta 1 dengan pemilih mahasiswa dan dosen.

| Dokumen | Isi |
| --- | --- |
| [PRD](PRD.md) | Cakupan, pengguna, aturan pemilihan, kebutuhan, kriteria penerimaan |
| [SDD](SDD.md) | Nuxt 4, PostgreSQL, data, API, transaksi, quick count, deployment dan pengujian |
| [Fase implementasi](IMPLEMENTATION_PLAN.md) | Urutan fase, dependensi, hasil, dan kriteria rilis |
| [Tasklist](TASKLIST.md) | Checklist pekerjaan per fase dengan ID dan acuan penerimaan |
| [Desain](../DESIGN.md) | Acuan visual landing page PEMIRA 2026/2027 dan riwayat arahan desain |
| [Rencana penerapan desain](REDESIGN_PLAN.md) | Token, urutan penerapan, cakupan rute, dan kriteria penerimaan |
| [Keputusan](DECISIONS.md) | Keputusan yang dikonfirmasi dan aturan operasional yang masih terbuka |
| [Panduan operasi](OPERATIONS.md) | Runbook harian panitia, koreksi DPT, backup/restore, dan catatan deploy |
| [Deploy AI Agent VPS](VPS_AGENT_DEPLOY.md) | Panduan deploy & verifikasi langkah demi langkah untuk AI Agent di VPS |
| [Verifikasi](VERIFICATION.md) | Hasil uji beban NFR-01, restart NFR-02, dan catatan hardening |
| [Catatan AI Agent](../AGENTS.md) | Aturan integritas suara dan konvensi kerja agent AI |

## Rancangan saat ini

- BEM dan MPM masing-masing satu pemilihan pasangan ketua/wakil.
- Setiap Hima memiliki pemilihan ketua dan wakil secara terpisah: Keperawatan, Kebidanan, Kesehatan Gigi, Ortotik Prostetik.
- Total sepuluh kontes; default empat hak suara per pemilih, bisa diatur admin.
- Calon diinput melalui website dengan foto pasangan/individu, moto, visi, dan misi.
- Pemilih diinput manual atau lewat Excel/CSV; login NIM/NIP lokal + password dari panitia, tanpa OTP/email/SSO.
- Halaman quick count menampilkan rekap sementara selama voting; hasil resmi ditetapkan terpisah.
- Stack disetujui Nuxt 4 full-stack. Database dipilih PostgreSQL 17. Target sekitar 600 pemilih pada VPS 4 core/8 GB dengan EasyPanel, bersama project lain.

> **Status implementasi:** Fitur inti MVP sudah diimplementasikan (lihat ringkasan dan cara menjalankan di [README.md](../README.md) serta panduan deploy di [VPS_AGENT_DEPLOY.md](VPS_AGENT_DEPLOY.md)). Dokumen PRD/SDD/DECISIONS di folder ini tetap menjadi acuan kontrak spesifikasi.

## Istilah

| Istilah | Makna |
| --- | --- |
| Periode | Satu penyelenggaraan PEMIRA |
| Kontes | Satu surat suara, misalnya pasangan BEM atau ketua Hima Keperawatan |
| Opsi calon | Satu pasangan untuk BEM/MPM atau satu individu untuk kontes Hima |
| DPT | Daftar pemilih tetap yang ditetapkan panitia |
| Hak suara | Izin seorang pemilih untuk menggunakan satu suara pada satu kontes |
| Partisipasi | Catatan penggunaan hak tanpa calon pilihan |
| Surat suara | Pilihan diterima, tanpa identitas pemilih pada record-nya |
| Quick count | Nama halaman rekap berjalan atas seluruh suara aplikasi yang sudah diterima; bukan estimasi sampel atau hasil resmi |
| PRD | Product Requirements Document |
| SDD | Software Design Document |
