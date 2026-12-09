<script setup lang="ts">
type Election = { id: string; name: string; status: string }
type Contest = { id: string; code: string; title: string }
type Voter = { id: string; name: string; identifierValue: string; voterType: string; departmentCode: string | null; rights: string[] }
type Matrix = { configVersion: number; contests: Contest[]; voters: Voter[]; total: number; page: number; pageSize: number }
const route = useRoute()
const { request } = useApi(); const elections = ref<Election[]>([]); const electionId = ref(''); const matrix = ref<Matrix | null>(null); const search = ref(''); const voterType = ref(''); const departmentCode = ref(''); const page = ref(1); const pageSize = 30; const loading = ref(false); const saving = ref(false); const error = ref(''); const notice = ref(''); const reason = ref('')
const changes = reactive<Record<string, boolean>>({})
const departments = ['KEP', 'KEB', 'KG', 'OP', 'OTHER']
const changeList = computed(() => Object.entries(changes).map(([key, grant]) => { const [voterId, contestId] = key.split(':'); return { voterId, contestId, grant } }))
function contestLabel(code: string) {
  const match = code.match(/^HIMA_([^_]+)_(CHAIR|VICE)$/)
  if (!match) return { group: code, role: 'Umum' }
  return { group: match[1], role: match[2] === 'CHAIR' ? 'Ketua' : 'Wakil' }
}
function path() { const q = new URLSearchParams({ page: String(page.value), pageSize: String(pageSize) }); if (search.value) q.set('search', search.value); if (voterType.value) q.set('voterType', voterType.value); if (departmentCode.value) q.set('departmentCode', departmentCode.value); return `/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/rights-matrix?${q}` }
async function loadElections() { try { const result = await request<{ elections: Election[] }>('/api/v1/admin/elections'); elections.value = result.elections.filter(e => ['DRAFT', 'READY'].includes(e.status)); const requested = typeof route.query.election === 'string' ? route.query.election : ''; electionId.value = elections.value.find(e => e.id === requested)?.id ?? elections.value[0]?.id ?? ''; if (electionId.value) await loadMatrix() } catch (e) { error.value = apiErrorMessage(e) } }
async function loadMatrix() { if (!electionId.value) return; loading.value = true; error.value = ''; try { matrix.value = await $fetch<Matrix>(path(), { retry: 0, timeout: 15_000 }); Object.keys(changes).forEach(key => delete changes[key]) } catch (e) { error.value = apiErrorMessage(e) } finally { loading.value = false } }
function toggle(voter: Voter, contest: Contest) { const key = `${voter.id}:${contest.id}`; const original = voter.rights.includes(contest.id); const current = changes[key] ?? original; const next = !current; if (next === original) delete changes[key]; else changes[key] = next }
async function saveChanges() { if (!matrix.value || !changeList.value.length || reason.value.trim().length < 3) { error.value = 'Pilih perubahan dan isi alasan minimal 3 karakter.'; return } saving.value = true; error.value = ''; notice.value = ''; try { const result = await request<{ applied: number; reverted: number }>(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/rights`, { electionId: electionId.value, expectConfigVersion: matrix.value.configVersion, changes: changeList.value, reason: reason.value.trim() }); notice.value = `${result.applied} perubahan hak diterapkan.`; reason.value = ''; await loadMatrix() } catch (e) { error.value = apiErrorMessage(e) } finally { saving.value = false } }
watch([electionId, search, voterType, departmentCode], () => { page.value = 1; if (electionId.value) void loadMatrix() }); watch(page, () => { if (electionId.value) void loadMatrix() }); onMounted(loadElections)
</script>
<template>
  <section class="matrix-page page-stack">
    <PageHeader title="Hak per pemilih" lead="Centang kontes yang boleh dipilih. Perubahan dicatat bersama alasan." icon="list">
      <template #actions>
        <NuxtLink class="action-link" to="/admin/rights">Kembali ke kesiapan</NuxtLink>
      </template>
    </PageHeader>
    <AppAlert v-if="error" kind="error" :message="error" />
    <AppAlert v-if="notice" kind="success" :message="notice" />
    <div class="filters">
      <label>Periode<select v-model="electionId"><option v-for="election in elections" :key="election.id" :value="election.id">{{ election.name }}</option></select></label>
      <AppInput v-model="search" label="Cari pemilih" type="search" />
      <label>Jenis<select v-model="voterType"><option value="">Semua</option><option value="STUDENT">Mahasiswa</option><option value="LECTURER">Dosen</option></select></label>
      <label>Jurusan<select v-model="departmentCode"><option value="">Semua</option><option v-for="department in departments" :key="department" :value="department">{{ department }}</option></select></label>
    </div>
    <p v-if="loading" role="status">Memuat matriks…</p>
    <template v-else-if="matrix?.voters.length && matrix.contests.length">
      <div class="matrix-wrap" role="region" aria-label="Matriks hak pilih" tabindex="0">
        <table>
          <colgroup><col class="voter-column"><col v-for="contest in matrix.contests" :key="contest.id"></colgroup>
          <thead>
            <tr>
              <th scope="col">Pemilih</th>
              <th v-for="contest in matrix.contests" :key="contest.id" scope="col" :title="contest.title">
                <span>{{ contestLabel(contest.code).group }}</span><small>{{ contestLabel(contest.code).role }}</small>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="voter in matrix.voters" :key="voter.id">
              <th scope="row"><span>{{ voter.name }}</span><small>{{ voter.identifierValue }} · {{ voter.departmentCode ?? 'Tidak terikat' }}</small></th>
              <td v-for="contest in matrix.contests" :key="contest.id">
                <input
                  type="checkbox"
                  :checked="changes[`${voter.id}:${contest.id}`] ?? voter.rights.includes(contest.id)"
                  :aria-label="`${contest.title} untuk ${voter.name}`"
                  @change="toggle(voter, contest)"
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="matrix-cards">
        <article v-for="voter in matrix.voters" :key="voter.id" class="voter-card">
          <header><strong>{{ voter.name }}</strong><small>{{ voter.identifierValue }} · {{ voter.departmentCode ?? 'Tidak terikat' }}</small></header>
          <div class="contest-list">
            <label v-for="contest in matrix.contests" :key="contest.id">
              <input
                type="checkbox"
                :checked="changes[`${voter.id}:${contest.id}`] ?? voter.rights.includes(contest.id)"
                :aria-label="`${contest.title} untuk ${voter.name}`"
                @change="toggle(voter, contest)"
              >
              <span><strong>{{ contestLabel(contest.code).group }} · {{ contestLabel(contest.code).role }}</strong><small>{{ contest.title }}</small></span>
            </label>
          </div>
        </article>
      </div>
      <form class="save-bar" @submit.prevent="saveChanges">
        <p aria-live="polite"><strong>{{ changeList.length }} perubahan belum disimpan</strong></p>
        <div class="save-controls">
          <label>Alasan perubahan<input v-model="reason" required minlength="3" maxlength="500"></label>
          <AppButton type="submit" :loading="saving" :disabled="!changeList.length">Simpan perubahan</AppButton>
        </div>
      </form>
    </template>
    <AppEmptyState
      v-else-if="!error"
      icon="list"
      :title="matrix ? (matrix.contests.length ? 'Tidak ada pemilih yang cocok' : 'Belum ada kontes') : 'Belum ada periode DRAFT atau READY'"
    />
    <AppPagination v-if="matrix && !loading" v-model:page="page" :page-size="pageSize" :total="matrix.total" />
  </section>
</template>

<style scoped>
.matrix-page { width: 100%; min-width: 0; }
.filters, .save-bar {
  display: grid;
  gap: var(--space-4);
  padding: var(--card-padding);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}
.filters { grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); align-items: end; }
.filters label, .save-controls label { display: grid; min-width: 0; gap: var(--space-1); font-size: var(--text-sm); font-weight: 650; }
.filters select, .save-controls input {
  min-width: 0;
  width: 100%;
  min-height: var(--control-height);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius);
  background: var(--color-surface);
  color: var(--color-text);
}
.matrix-wrap { min-width: 0; overflow-x: auto; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }
table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: var(--text-sm); }
.voter-column { width: clamp(11rem, 18vw, 16rem); }
th, td { padding: .75rem .35rem; border-bottom: 1px solid var(--color-border); text-align: center; }
thead th { background: var(--color-surface-muted); color: var(--color-primary); }
tbody th { text-align: start; padding-inline: var(--space-3); }
tbody tr:last-child > * { border-bottom: 0; }
th span, th small { display: block; overflow-wrap: anywhere; }
th small { color: var(--color-text-muted); font-weight: 600; }
td input, .contest-list input { width: 1.25rem; height: 1.25rem; flex: none; }
td:has(input:checked), .contest-list label:has(input:checked) { background: var(--color-primary-soft); }
.matrix-cards { display: none; }
.save-bar {
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  align-items: end;
  background: var(--color-surface-muted);
}
.save-bar p { margin: 0; }
.save-controls { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-3); align-items: end; }
@media (max-width: 72rem) {
  .matrix-wrap { display: none; }
  .matrix-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--space-4); }
  .voter-card { min-width: 0; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); overflow-wrap: anywhere; }
  .voter-card > header { display: grid; gap: .2rem; padding: var(--space-4); border-bottom: 1px solid var(--color-border); border-radius: var(--radius-lg) var(--radius-lg) 0 0; background: var(--color-surface-muted); }
  .voter-card > header small, .contest-list small { color: var(--color-text-muted); }
  .contest-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); padding: var(--space-2); }
  .contest-list label { display: flex; align-items: center; gap: var(--space-2); min-width: 0; min-height: var(--control-height); padding: var(--space-2); border-radius: var(--radius); cursor: pointer; }
  .contest-list :is(strong, small) { display: block; }
  .contest-list strong { font-size: var(--text-sm); }
}
@media (max-width: 46rem) {
  .save-bar, .save-controls { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 30rem) {
  .contest-list { grid-template-columns: minmax(0, 1fr); }
}
</style>
