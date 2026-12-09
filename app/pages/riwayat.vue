<script setup lang="ts">
import riwayat from '~/data/riwayat.json'

type Period = {
  id: string
  name: string
  organizer: string
  year: string
  votingStart: string
  votingEnd: string
  stats: { validVotes: number; uniqueVoters: number; votingDays: number }
  notes: string
  results: unknown | null
}

useHead({ title: 'Riwayat Pemira | PEMIRA' })
const periods = (riwayat as { periods: Period[] }).periods

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function tanggalID(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${MONTHS_ID[m - 1] ?? ''} ${y}`.trim()
}
</script>

<template>
  <section class="page-stack" aria-labelledby="riwayat-title">
    <PageHeader
      title-id="riwayat-title"
      title="Riwayat PEMIRA"
      lead="Lihat periode pemilihan sebelumnya dan data yang tercatat di arsip panitia."
      icon="calendar"
    />

    <AppEmptyState v-if="!periods.length" icon="calendar" title="Belum ada periode yang diarsipkan">
      <NuxtLink to="/" class="action-link">Kembali ke beranda</NuxtLink>
    </AppEmptyState>

    <article v-for="period in periods" :key="period.id" class="period-card">
      <header class="card-head">
        <div class="head-text">
          <span class="status-label">{{ period.year }}</span>
          <h2>{{ period.name }}</h2>
          <p class="meta">{{ period.organizer }} · {{ tanggalID(period.votingStart) }} – {{ tanggalID(period.votingEnd) }}</p>
        </div>
      </header>

      <dl class="key-stats">
        <div><dt>Total suara</dt><dd>{{ period.stats.validVotes }}</dd></div>
        <div><dt>Pemilih unik</dt><dd>{{ period.stats.uniqueVoters }}</dd></div>
        <div><dt>Masa voting</dt><dd>{{ period.stats.votingDays }} hari</dd></div>
      </dl>

      <p v-if="!period.results" class="results-strip">Data hasil belum diarsipkan.</p>

      <footer class="card-notes">{{ period.notes }}</footer>
    </article>
  </section>
</template>

<style scoped>
.period-card { display: grid; gap: var(--space-5); padding: var(--card-padding); border: 1px solid var(--color-border); border-radius: var(--radius-xl); background: var(--color-surface); }
.head-text { min-width: 0; }
.head-text h2 { margin: var(--space-2) 0; font-size: var(--text-xl); overflow-wrap: anywhere; }
.meta { margin: 0; color: var(--color-text-muted); font-size: var(--text-sm); }
.key-stats { display: flex; flex-wrap: wrap; gap: var(--space-4) var(--space-8); margin: 0; padding: var(--card-padding); border-radius: var(--radius-lg); background: var(--color-surface-muted); }
.key-stats dt { color: var(--color-text-muted); font-size: var(--text-sm); }
.key-stats dd { margin: .15rem 0 0; font-size: clamp(1.15rem, 2.5vw, 1.5rem); font-weight: 800; color: var(--color-primary); }
.results-strip { margin: 0; }
.results-strip, .card-notes { color: var(--color-text-muted); font-size: var(--text-sm); }
.card-notes { border-top: 1px solid var(--color-border); padding-top: var(--space-4); }
</style>
