<script setup lang="ts">
import type { DptCorrectionCandidate } from '~~/shared/types/voter'

const props = defineProps<{ electionId: string }>()
const { request } = useApi()
const open = ref(false)
const saving = ref(false)
const form = ref<HTMLFormElement>()
const query = ref('')
const candidates = ref<DptCorrectionCandidate[]>([])
const voterId = ref('')
const searching = ref(false)
const searched = ref(false)
const searchError = ref('')
const dptReference = ref('')
const reason = ref('')
const verifiedOriginalDpt = ref(false)
const error = ref('')
const result = ref<{ message: string; kind: 'info' | 'success' }>()
let searchVersion = 0

const endpoint = computed(() => `/api/v1/admin/elections/${encodeURIComponent(props.electionId)}`)
const selectedCandidate = computed(() => candidates.value.find(candidate => candidate.voterId === voterId.value))
const options = computed(() => candidates.value.map(candidate => ({
  value: candidate.voterId,
  label: candidate.name,
  description: `NIM ${candidate.maskedNim} · ${candidate.departmentName}`,
})))

function clearSearch() {
  searchVersion++
  searching.value = false
  searched.value = false
  searchError.value = ''
  candidates.value = []
  voterId.value = ''
}

function openCorrection() {
  query.value = ''
  clearSearch()
  result.value = undefined
  open.value = true
}

watch(query, clearSearch)
watch(voterId, () => {
  dptReference.value = ''
  reason.value = ''
  verifiedOriginalDpt.value = false
  error.value = ''
})

async function searchVoters() {
  const term = query.value.trim()
  if (!term || searching.value) return
  clearSearch()
  const version = searchVersion
  searching.value = true
  try {
    const matches = await request<{ candidates: DptCorrectionCandidate[] }>(`${endpoint.value}/dpt-candidates`, { query: term })
    if (version === searchVersion && open.value) {
      candidates.value = matches.candidates
      searched.value = true
    }
  } catch (cause) {
    if (version === searchVersion && open.value) searchError.value = apiErrorMessage(cause)
  } finally {
    if (version === searchVersion) searching.value = false
  }
}

async function saveCorrection() {
  const candidate = selectedCandidate.value
  if (!candidate || saving.value) return
  error.value = ''
  if (!verifiedOriginalDpt.value) {
    error.value = 'Konfirmasi bahwa NIM tercantum di DPT yang disahkan sebelum voting dibuka.'
    return
  }
  saving.value = true
  try {
    const correction = await request<{ status: 'ADDED' | 'ALREADY_REGISTERED'; rights: number }>(
      `${endpoint.value}/dpt-correction`,
      {
        voterId: candidate.voterId,
        departmentCode: candidate.departmentCode,
        dptReference: dptReference.value.trim(),
        reason: reason.value.trim(),
        verifiedOriginalDpt: true,
      },
    )
    result.value = correction.status === 'ADDED'
      ? { kind: 'success', message: `Mahasiswa ditambahkan ke DPT periode ini dengan ${correction.rights} hak pilih.` }
      : { kind: 'info', message: 'Mahasiswa sudah tercatat dalam DPT periode ini. Periksa akses akunnya di menu Pemilih.' }
    open.value = false
    clearSearch()
  } catch (cause) {
    error.value = apiErrorMessage(cause)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="correction" aria-labelledby="dpt-correction-title">
    <div class="correction-header">
      <div>
        <h2 id="dpt-correction-title">Koreksi DPT</h2>
        <p>Tambahkan satu mahasiswa dari DPT awal yang sudah disahkan beserta hak pilih dasar jurusannya. Siapkan akun aktifnya di menu Pemilih.</p>
      </div>
      <AppButton variant="secondary" @click="openCorrection">Tambahkan mahasiswa</AppButton>
    </div>
    <AppAlert v-if="result" :kind="result.kind" :message="result.message" />

    <AppDialog
      :open="open"
      title="Tambahkan mahasiswa yang terlewat"
      confirm-label="Tambahkan ke DPT"
      :loading="saving"
      :confirm-disabled="!selectedCandidate"
      @cancel="open = false"
      @confirm="form?.requestSubmit()"
    >
      <form class="candidate-search" @submit.prevent="searchVoters">
        <AppInput
          v-model="query"
          label="Cari NIM atau nama mahasiswa"
          type="search"
          inputmode="search"
          autocomplete="off"
          hint="Gunakan NIM lengkap untuk pencarian yang paling tepat."
          :disabled="saving"
          required
        />
        <AppButton type="submit" variant="secondary" :loading="searching" :disabled="!query.trim() || saving">Cari</AppButton>
      </form>
      <AppAlert v-if="searchError" class="search-message" kind="error" :message="searchError" />
      <p v-else-if="searched" class="search-message" role="status">
        {{ candidates.length
          ? `${candidates.length} mahasiswa ditemukan.`
          : 'Tidak ada mahasiswa aktif yang cocok dan belum masuk DPT periode ini.' }}
      </p>

      <form ref="form" @submit.prevent="saveCorrection">
        <fieldset v-if="options.length" class="form-fields" :disabled="saving">
          <AppRadioGroup v-model="voterId" name="dpt-correction-voter" legend="Pilih mahasiswa" :options="options" required />
        </fieldset>
        <fieldset v-if="selectedCandidate" class="form-fields" :disabled="saving">
          <AppInput
            v-model="dptReference"
            label="Rujukan DPT yang disahkan"
            hint="Contoh nomor berita acara. Hindari mencantumkan nama atau NIM."
            required
          />
          <AppInput v-model="reason" label="Alasan koreksi" hint="Jelaskan penyebab mahasiswa terlewat. Hindari mencantumkan nama atau NIM." required />
          <AppCheckbox
            v-model="verifiedOriginalDpt"
            label="Saya sudah memastikan NIM, jurusan, dan hak pilih dasar sesuai dengan DPT yang disahkan sebelum voting dibuka."
          />
          <AppAlert v-if="error" kind="error" :message="error" />
        </fieldset>
      </form>
    </AppDialog>
  </section>
</template>

<style scoped>
.correction {
  display: grid;
  gap: var(--space-4);
  padding: var(--card-padding);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.correction-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-4);
}
.correction-header > div { flex: 1 1 18rem; min-width: 0; }
h2 { margin-bottom: var(--space-1); font-size: var(--text-lg); }
p { margin: 0; color: var(--color-text-muted); font-size: var(--text-sm); }
.candidate-search { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-3); align-items: start; }
.candidate-search button { margin-top: calc(1.5 * var(--text-sm) + var(--space-1)); }
.search-message { margin-top: var(--space-3); }
@media (max-width: 42rem) {
  .correction-header > div { flex-basis: 100%; }
}
@media (max-width: 30rem) {
  .candidate-search { grid-template-columns: minmax(0, 1fr); }
  .candidate-search button { margin-top: 0; justify-self: start; }
}
</style>
