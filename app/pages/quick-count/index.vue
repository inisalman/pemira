<script setup lang="ts">
import type { PublicElection } from '~/utils/elections'

useHead({ title: 'Quick Count | PEMIRA' })
const elections = ref<PublicElection[]>([])
const loading = ref(true)
const error = ref('')
const available = computed(() => elections.value.filter(election => ['OPEN', 'PAUSED', 'CLOSED', 'PUBLISHED'].includes(election.status)))

async function load() {
  loading.value = true
  error.value = ''
  try { elections.value = (await $fetch<{ elections: PublicElection[] }>('/api/v1/public/elections')).elections }
  catch { error.value = 'Daftar quick count belum dapat dimuat. Periksa koneksi lalu coba lagi.' }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <section class="page-stack" aria-labelledby="quick-count-list-title">
    <PageHeader title-id="quick-count-list-title" title="Quick Count PEMIRA" lead="Pilih periode untuk melihat partisipasi dan perolehan suara setiap kandidat." icon="chart" />
    <AppAlert kind="warning" message="Quick count selama pemungutan suara masih bersifat sementara. Hasil resmi hanya berlaku setelah ditetapkan dan dipublikasikan panitia." />
    <p v-if="loading" role="status">Memuat periode pemilihan…</p>
    <div v-else-if="error" class="page-stack">
      <AppAlert kind="error" :message="error" />
      <AppButton class="retry" variant="secondary" @click="load">Coba lagi</AppButton>
    </div>
    <AppEmptyState
      v-else-if="!available.length"
      icon="inbox"
      title="Quick count belum tersedia"
      description="Hasil sementara akan tampil setelah panitia membuka pemungutan suara."
    >
      <NuxtLink to="/" class="action-link">Kembali ke beranda</NuxtLink>
    </AppEmptyState>
    <PublicPeriodList v-else :elections="available" />
  </section>
</template>

<style scoped>
.retry { justify-self: start; }
</style>
