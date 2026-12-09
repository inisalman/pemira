<script setup lang="ts">
import type { PublicElection } from '~/utils/elections'

defineProps<{ elections: PublicElection[] }>()
</script>

<template>
  <ul class="period-list" role="list">
    <li v-for="election in elections" :key="election.id" class="period-row">
      <div class="period-details">
        <span
          class="status-label"
          :class="{
            'status-label--success': election.status === 'PUBLISHED',
            'status-label--warning': election.status === 'PAUSED',
          }"
        >{{ election.status === 'PUBLISHED' ? 'Hasil resmi' : electionStatus(election.status) }}</span>
        <h2>{{ election.name }}</h2>
        <dl>
          <div><dt>Mulai</dt><dd>{{ electionDate(election.startsAt) }}</dd></div>
          <div><dt>Selesai</dt><dd>{{ electionDate(election.endsAt) }}</dd></div>
        </dl>
      </div>
      <NuxtLink v-if="election.status === 'READY'" to="/#jadwal-voting" class="action-link">Lihat jadwal</NuxtLink>
      <NuxtLink v-else :to="`/quick-count/${election.id}`" class="action-link">
        {{ election.status === 'PUBLISHED' ? 'Lihat hasil resmi' : 'Lihat quick count' }}
      </NuxtLink>
    </li>
  </ul>
</template>

<style scoped>
.period-list {
  display: grid;
  padding: 0;
  margin: 0;
  list-style: none;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}
.period-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-6);
  padding: var(--card-padding);
}
.period-row + .period-row { border-top: 1px solid var(--color-border); }
.period-details { min-width: 0; overflow-wrap: anywhere; }
.period-row h2 { margin: var(--space-2) 0; font-size: clamp(1.1rem, 2vw, 1.45rem); }
.period-row dl { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-6); margin: 0; }
.period-row dt { color: var(--color-text-muted); font-size: .75rem; }
.period-row dd { margin: 0; font-size: var(--text-sm); font-weight: 650; }
.period-row .action-link { flex-shrink: 0; }
@media (max-width: 40rem) {
  .period-row { align-items: stretch; flex-direction: column; gap: var(--space-4); }
  .period-row .action-link { align-self: flex-start; }
}
</style>
