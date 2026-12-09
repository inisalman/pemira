<script setup lang="ts">
import type { VoterElection, VoterContest } from '~~/shared/types/voter'
const { request } = useApi()
const session = useSession()
const elections = ref<(VoterElection & { contests: VoterContest[] })[]>([])
const loading = ref(true)
const error = ref('')
async function load() {
  loading.value = true
  error.value = ''
  try { elections.value = (await request<{ elections: typeof elections.value }>('/api/v1/voting/elections')).elections }
  catch (cause) {
    if (isUnauthorized(cause)) await session.expire()
    else error.value = apiErrorMessage(cause)
  } finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <section class="page-stack">
    <PageHeader
      kicker="Portal pemilih"
      title="Hak pilih saya"
      lead="Kenali calon, tentukan pilihan, lalu konfirmasi suara Anda."
      icon="vote"
    >
      <template #actions>
        <AppButton variant="secondary" :loading="loading" @click="load">
          <AppIcon name="refresh" :size="18" /> Perbarui
        </AppButton>
      </template>
    </PageHeader>
    <AppAlert v-if="error" kind="error" :message="error" />
    <p v-if="loading" :class="$style.loading" role="status">Memuat periode dan hak pilih…</p>
    <AppEmptyState v-else-if="!elections.length && !error" icon="inbox" title="Belum ada periode" description="Belum ada periode yang tersedia untuk akun ini. Hubungi panitia jika Anda seharusnya terdaftar." />
    <section v-for="election in elections" :key="election.id" :class="$style.period">
      <div :class="$style.periodHeader">
        <div><span class="status-label" :class="{ 'status-label--warning': election.status === 'PAUSED' }">{{ electionStatus(election.status) }}</span><h2>{{ election.name }}</h2></div>
        <div v-if="election.contests.length" :class="$style.progress">
          <label :for="`progress-${election.id}`">{{ election.contests.filter(contest => contest.hasVoted).length }} dari {{ election.contests.length }} suara tercatat</label>
          <progress :id="`progress-${election.id}`" :value="election.contests.filter(contest => contest.hasVoted).length" :max="election.contests.length" />
        </div>
      </div>
      <dl :class="$style.dates"><div><dt><AppIcon name="calendar" :size="14" /> Mulai</dt><dd>{{ electionDate(election.startsAt) }}</dd></div><div><dt><AppIcon name="calendar" :size="14" /> Selesai</dt><dd>{{ electionDate(election.endsAt) }}</dd></div></dl>
      <AppAlert v-if="!election.contests.length" message="Anda terdaftar pada periode ini, tetapi belum memiliki hak pilih. Hubungi panitia untuk pemeriksaan." />
      <div :class="$style.grid">
        <article v-for="contest in election.contests" :key="contest.id" :class="$style.card">
          <div :class="$style.cardTop">
            <span :class="$style.orgMark" aria-hidden="true">{{ contestMark(contest.title).mark }}</span>
            <span class="status-label" :class="contest.hasVoted ? 'status-label--success' : 'status-label--neutral'">
              <AppIcon :name="contest.hasVoted ? 'check-circle' : 'clock'" :size="14" />
              {{ contest.hasVoted ? 'Sudah memilih' : 'Belum memilih' }}
            </span>
          </div>
          <small :class="$style.cardGroup">{{ contestMark(contest.title).group }}</small>
          <h3>{{ contest.title }}</h3>
          <p :class="$style.description">{{ contest.hasVoted ? 'Tanda terima tersedia. Terima kasih sudah menggunakan hak pilih Anda.' : 'Baca profil dan program calon sebelum menentukan pilihan.' }}</p>
          <NuxtLink class="action-link" :class="{ 'action-link--primary': !contest.hasVoted }" :to="`/voter/contests/${contest.id}`">{{ contest.hasVoted ? 'Lihat tanda terima' : 'Buka surat suara' }}</NuxtLink>
        </article>
      </div>
    </section>
  </section>
</template>

<style module>
.loading { margin: 0; color: var(--color-text-muted); }
.periodHeader { display: flex; justify-content: space-between; align-items: center; gap: 1.5rem; flex-wrap: wrap; }
.periodHeader h2 { margin: 0.75rem 0 0; font-size: clamp(1.4rem, 3vw, 1.8rem); overflow-wrap: anywhere; }
.progress { display: grid; gap: 0.5rem; font-size: 0.875rem; color: var(--color-text-muted); }
.progress progress { width: 100%; height: 0.5rem; accent-color: var(--color-primary); }
.dates { display: flex; flex-wrap: wrap; gap: 1rem 3rem; margin-block: 1.5rem; font-size: 0.875rem; }
.dates dt { display: inline-flex; align-items: center; gap: 0.35rem; color: var(--color-text-muted); margin-bottom: 0.25rem; }
.dates dd { margin: 0; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: var(--space-4);
  margin-top: var(--space-4);
}
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: var(--card-padding);
}
.cardTop { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-3); }
.orgMark {
  display: grid; place-items: center; width: 2.75rem; height: 2.75rem; flex-shrink: 0;
  border-radius: 0.7rem; background: var(--color-primary-tint); color: var(--color-primary-strong);
  font-weight: 800; font-size: 0.78rem; letter-spacing: 0.02em;
}
.cardGroup { color: var(--color-text-muted); font-size: 0.75rem; font-weight: 650; }
.period { padding-block: var(--space-4); min-width: 0; }
.period + .period { border-top: 1px solid var(--color-border); }
.card h3 { font-size: 1.3rem; margin: 0.25rem 0 0; overflow-wrap: anywhere; }
.description { flex: 1; color: var(--color-text-muted); font-size: 0.875rem; margin: 0.75rem 0 1.5rem; }
@media (max-width: 34rem) { .dates { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }.card { min-height: 0; } }
</style>
