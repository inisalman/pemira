<script setup lang="ts">
import type { PublicElection } from '~/utils/elections'

useHead({ title: 'Hasil Pemilihan | PEMIRA' })

const elections = ref<PublicElection[]>([])
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    elections.value = (await $fetch<{ elections: PublicElection[] }>('/api/v1/public/elections')).elections
  } catch (cause) {
    error.value = apiErrorMessage(cause)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="page-stack" aria-labelledby="results-title">
    <PageHeader title-id="results-title" title="Hasil pemilihan" lead="Lihat quick count periode berjalan dan hasil resmi yang telah ditetapkan panitia." icon="shield-check" />
    <p v-if="loading" role="status">Memuat periode publik…</p>
    <div v-else-if="error" class="page-stack">
      <AppAlert kind="error" :message="error" />
      <AppButton class="retry" variant="secondary" @click="load">Coba lagi</AppButton>
    </div>
    <AppEmptyState v-else-if="!elections.length" icon="chart" title="Belum ada periode yang dapat dilihat" />
    <PublicPeriodList v-else :elections="elections" />
  </section>
</template>

<style scoped>
.retry { justify-self: start; }
</style>
