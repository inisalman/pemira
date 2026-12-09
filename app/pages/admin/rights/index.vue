<script setup lang="ts">
type Election = { id: string; name: string; status: string; configVersion: number }
type RightRow = { code: string; title: string; office: string; granted: string; rolled: string; refused: string }
const { request } = useApi()
const elections = ref<Election[]>([])
const electionId = ref('')
const rights = ref<RightRow[]>([])
const readiness = ref<{ ready: boolean; problems: string[] } | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const reviseOpen = ref(false)
const reviseReason = ref('')
const reviseError = ref('')
const currentElection = computed(() => elections.value.find(e => e.id === electionId.value) ?? null)

async function loadElections() {
  try {
    const result = await request<{ elections: Election[] }>('/api/v1/admin/elections')
    elections.value = result.elections.filter(election => ['DRAFT', 'READY'].includes(election.status))
    if (!elections.value.some(e => e.id === electionId.value)) {
      electionId.value = elections.value[0]?.id ?? ''
    }
    if (electionId.value) await loadData()
  } catch (cause) { error.value = apiErrorMessage(cause) }
}
async function loadData() {
  if (!electionId.value) return
  loading.value = true; error.value = ''
  try {
    const [rightResult, readinessResult] = await Promise.all([
      $fetch<RightRow[]>(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/rights`, { retry: 0 }),
      $fetch<{ ready: boolean; problems: string[] }>(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/readiness`, { retry: 0 }),
    ])
    rights.value = rightResult; readiness.value = readinessResult
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { loading.value = false }
}
async function buildDefaults() {
  if (!electionId.value) return
  saving.value = true; error.value = ''; notice.value = ''
  try {
    const result = await request<{ rolled: number; rights: number }>(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/rights`, { action: 'BUILD_DEFAULT' })
    notice.value = `${result.rolled} pemilih dimasukkan ke DPT dan ${result.rights} hak pilih dibentuk.`
    await loadData()
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { saving.value = false }
}
async function markReady() {
  if (!electionId.value || !readiness.value?.ready || currentElection.value?.status !== 'DRAFT') return
  saving.value = true; error.value = ''; notice.value = ''
  try { await request(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/ready`, {}); notice.value = 'Periode dikunci sebagai READY.'; await loadElections() }
  catch (cause) { error.value = apiErrorMessage(cause) }
  finally { saving.value = false }
}
function openRevise() {
  reviseReason.value = ''
  reviseError.value = ''
  reviseOpen.value = true
}
async function submitRevise() {
  if (!electionId.value || currentElection.value?.status !== 'READY') return
  reviseError.value = ''
  if (reviseReason.value.trim().length < 3) {
    reviseError.value = 'Alasan revisi wajib diisi minimal 3 karakter.'
    return
  }
  saving.value = true; error.value = ''; notice.value = ''
  try {
    await request(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/revise`, { reason: reviseReason.value.trim() })
    reviseOpen.value = false
    notice.value = 'Periode dikembalikan ke DRAFT agar konfigurasi dapat direvisi.'
    await loadElections()
  } catch (cause) { reviseError.value = apiErrorMessage(cause) }
  finally { saving.value = false }
}
watch(electionId, () => { if (electionId.value) void loadData() })
onMounted(loadElections)
</script>

<template>
  <section class="admin-page page-stack admin-rights">
    <PageHeader kicker="Hak pilih" title="DPT dan kesiapan" lead="Periksa cakupan hak pilih sebelum periode dibuka." icon="id-card"><template #actions><label class="period-select">Periode<select v-model="electionId"><option value="" disabled>Pilih periode</option><option v-for="election in elections" :key="election.id" :value="election.id">{{ election.name }} · {{ election.status }}</option></select></label></template></PageHeader>
    <AppAlert v-if="error" kind="error" :message="error" /><AppAlert v-if="notice" kind="success" :message="notice" />
    <div v-if="loading" class="state" role="status">Memuat ringkasan…</div>
    <template v-else-if="electionId">
      <section class="actions"><div><h2>Bangun hak dasar</h2><p>Masukkan pemilih aktif ke DPT dan beri hak BEM/MPM serta Hima sesuai jurusan. Proses ini aman dijalankan ulang.</p></div><div class="action-group"><NuxtLink class="action-link" :to="`/admin/rights/matrix?election=${electionId}`">Atur per pemilih</NuxtLink><AppButton :loading="saving" :disabled="currentElection?.status !== 'DRAFT'" @click="buildDefaults">Bangun hak dasar</AppButton></div></section>
      <section class="readiness" :class="readiness?.ready ? 'ready' : 'not-ready'"><div><h2>{{ currentElection?.status === 'READY' ? 'Terkunci (READY)' : readiness?.ready ? 'Siap dikunci' : 'Belum siap dikunci' }}</h2><p>{{ currentElection?.status === 'READY' ? 'Periode siap dibuka di menu Operasional, atau kembalikan ke DRAFT bila perlu revisi.' : readiness?.ready ? 'Semua syarat periode terpenuhi.' : 'Perbaiki item berikut sebelum mengubah status ke READY.' }}</p></div><AppButton v-if="currentElection?.status === 'READY'" variant="secondary" :loading="saving" @click="openRevise">Kembalikan ke DRAFT</AppButton><AppButton v-else-if="readiness?.ready" :loading="saving" @click="markReady">Kunci sebagai READY</AppButton><ul v-else><li v-for="problem in readiness?.problems" :key="problem">{{ problem }}</li></ul></section>
      <div class="table-heading"><h2>Ringkasan per kontes</h2><span>{{ rights.length }} kontes</span></div>
      <AppEmptyState v-if="!rights.length" icon="list" title="Belum ada kontes" description="Belum ada kontes pada periode ini." /><div v-else class="table-wrap" tabindex="0" role="region" aria-label="Hak pilih per kontes"><table><thead><tr><th scope="col">Kontes</th><th scope="col">Masuk DPT</th><th scope="col">Hak diberikan</th><th scope="col">Belum punya hak</th></tr></thead><tbody><tr v-for="row in rights" :key="row.code"><th scope="row">{{ row.title }}</th><td>{{ row.rolled }}</td><td>{{ row.granted }}</td><td>{{ row.refused }}</td></tr></tbody></table></div>
    </template>
    <AppEmptyState v-else icon="calendar" title="Belum ada periode" description="Belum ada periode berstatus DRAFT atau READY untuk diperiksa." />
    <AppDialog :open="reviseOpen" title="Kembalikan periode ke DRAFT" confirm-label="Kembalikan ke DRAFT" :loading="saving" danger @cancel="reviseOpen = false" @confirm="submitRevise">
      <form class="revise-form" @submit.prevent="submitRevise">
        <p class="intro">Status READY akan dikembalikan ke DRAFT agar jadwal, kontes, atau kandidat dapat direvisi.</p>
        <AppAlert v-if="reviseError" kind="error" :message="reviseError" />
        <AppInput v-model="reviseReason" label="Alasan revisi" required hint="Dicatat di log audit (minimal 3 karakter)." />
      </form>
    </AppDialog>
  </section>
</template>

<style scoped>
.admin-rights { display:grid; gap:var(--space-6); }.page-header { display:flex; justify-content:space-between; align-items:end; gap:var(--space-6); flex-wrap:wrap; }.eyebrow { margin:0 0 var(--space-2); color:var(--color-primary); font-size:.75rem; font-weight:700; letter-spacing:.08em; }.page-header h1 { margin-bottom:var(--space-2); }.intro,.actions p,.readiness p,.table-heading span { margin:0; color:var(--color-text-muted); }.period-select { display:grid; gap:var(--space-1); font-size:var(--text-sm); font-weight:600; }.period-select select { min-width:18rem; min-height:2.75rem; padding:var(--space-2) var(--space-3); border:1px solid var(--color-control-border); border-radius:var(--radius); background:var(--color-surface); color:var(--color-text); font:inherit; }.actions,.readiness { display:flex; align-items:center; justify-content:space-between; gap:var(--space-6); padding:var(--card-padding); border:1px solid var(--color-border); border-radius:var(--radius-xl); background:var(--color-surface); box-shadow:var(--shadow-sm); }.action-group { display:flex; align-items:center; gap:var(--space-3); flex-wrap:wrap; }.actions h2,.readiness h2,.table-heading h2 { margin:0 0 var(--space-1); font-size:var(--text-lg); }.readiness.ready { border-color:var(--color-success); background:var(--color-success-bg); box-shadow:none; }.readiness.not-ready { border-color:var(--color-warning); background:var(--color-warning-bg); align-items:start; box-shadow:none; }.readiness ul { margin:var(--space-3) 0 0; padding-left:var(--space-6); }.table-heading { display:flex; align-items:baseline; gap:var(--space-3); }.table-wrap { min-width:0; overflow-x:auto; border:1px solid var(--color-border); border-radius:var(--radius-lg); background:var(--color-surface); box-shadow:var(--shadow-sm); }.table-wrap table { width:100%; border-collapse:collapse; font-size:var(--text-sm); }.table-wrap th,.table-wrap td { padding:var(--space-3); border-bottom:1px solid var(--color-border); text-align:start; }.table-wrap thead th { background:var(--color-surface-muted); }.table-wrap tbody th { font-weight:600; }.state { padding:var(--space-8) var(--space-4); text-align:center; color:var(--color-text-muted); background:var(--color-surface); border:1px dashed var(--color-border-strong); border-radius:var(--radius-lg); }
.revise-form { display:grid; gap:var(--space-4); }
@media (max-width:42rem) { .period-select, .period-select select { width:100%; min-width:0; }.actions, .readiness { align-items:stretch; flex-direction:column; }.actions button, .readiness button { width:100%; } }
</style>
