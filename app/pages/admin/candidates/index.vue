<script setup lang="ts">
type Election = { id: string; name: string; status: string }
type Member = { name: string; position: 'CHAIR' | 'VICE_CHAIR' }
type Option = { id: string; contestId: string; number: number; photoKey: string | null; motto: string | null; vision: string | null; mission: string | null; programs: string | null; members: Member[] }
type Contest = { id: string; code: string; title: string; office: 'PAIR' | 'CHAIR' | 'VICE_CHAIR'; optionType: 'PAIR' | 'SINGLE'; departmentCode: string | null; departmentName: string | null; options: Option[] }

const { request, upload } = useApi()
const elections = ref<Election[]>([])
const electionId = ref('')
const contests = ref<Contest[]>([])
const selectedContestId = ref('')
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const dialogOpen = ref(false)
const editingId = ref<string | null>(null)
const deleteOpen = ref(false)
const deleteTarget = ref<{ option: Option; contest: Contest } | null>(null)
const deleting = ref(false)
const form = reactive({ number: '1', chair: '', viceChair: '', motto: '', vision: '', mission: '', programs: '' })
const selectedFile = ref<File | null>(null)
const photoPreview = ref('')

const selectedElection = computed(() => elections.value.find(election => election.id === electionId.value) ?? null)
const isDraft = computed(() => selectedElection.value?.status === 'DRAFT')
const selectedContest = computed(() => contests.value.find(contest => contest.id === selectedContestId.value) ?? null)
const isPair = computed(() => selectedContest.value?.optionType === 'PAIR')

function setPhotoPreview(next: string) {
  if (photoPreview.value.startsWith('blob:')) URL.revokeObjectURL(photoPreview.value)
  photoPreview.value = next
}

function closeDialog() {
  dialogOpen.value = false
  selectedFile.value = null
  setPhotoPreview('')
}

async function loadElections() {
  try {
    const result = await request<{ elections: Election[] }>('/api/v1/admin/elections')
    elections.value = result.elections
    electionId.value = elections.value.find(election => election.status === 'DRAFT')?.id ?? elections.value[0]?.id ?? ''
    if (electionId.value) await loadCandidates()
  } catch (cause) { error.value = apiErrorMessage(cause) }
}

async function loadCandidates() {
  if (!electionId.value) return
  loading.value = true; error.value = ''
  try {
    const result = await request<{ contests: Contest[] }>(`/api/v1/admin/elections/${encodeURIComponent(electionId.value)}/candidates`)
    contests.value = result.contests
    selectedContestId.value = contests.value.some(contest => contest.id === selectedContestId.value) ? selectedContestId.value : contests.value[0]?.id ?? ''
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { loading.value = false }
}

function newCandidate(contest: Contest) {
  if (!isDraft.value) return
  selectedContestId.value = contest.id; editingId.value = null; selectedFile.value = null; setPhotoPreview(''); Object.assign(form, { number: String(contest.options.length + 1), chair: '', viceChair: '', motto: '', vision: '', mission: '', programs: '' }); dialogOpen.value = true
}

function editCandidate(option: Option, contest: Contest) {
  if (!isDraft.value) return
  selectedContestId.value = contest.id; editingId.value = option.id
  selectedFile.value = null; setPhotoPreview(option.photoKey ? `/api/v1/public/candidate-photos/${encodeURIComponent(option.photoKey)}` : '')
  const chair = contest.optionType === 'PAIR'
    ? (option.members.find(member => member.position === 'CHAIR')?.name ?? '')
    : (option.members[0]?.name ?? '')
  const viceChair = contest.optionType === 'PAIR'
    ? (option.members.find(member => member.position === 'VICE_CHAIR')?.name ?? '')
    : ''
  Object.assign(form, { number: String(option.number), chair, viceChair, motto: option.motto ?? '', vision: option.vision ?? '', mission: option.mission ?? '', programs: option.programs ?? '' }); dialogOpen.value = true
}

async function saveCandidate() {
  const contest = selectedContest.value
  if (!contest || !isDraft.value) return
  error.value = ''; notice.value = ''
  if (!form.chair.trim() || (isPair.value && !form.viceChair.trim())) { error.value = isPair.value ? 'Nama ketua dan wakil wajib diisi.' : 'Nama calon wajib diisi.'; return }
  if (selectedFile.value && selectedFile.value.size > 5 * 1024 * 1024) { error.value = 'Ukuran foto maksimal 5 MB.'; return }
  saving.value = true
  try {
    const members: Member[] = isPair.value ? [{ name: form.chair.trim(), position: 'CHAIR' }, { name: form.viceChair.trim(), position: 'VICE_CHAIR' }] : [{ name: form.chair.trim(), position: contest.office === 'VICE_CHAIR' ? 'VICE_CHAIR' : 'CHAIR' }]
    const body = { number: Number(form.number), members, motto: form.motto.trim() || undefined, vision: form.vision.trim() || undefined, mission: form.mission.trim() || undefined, programs: form.programs.trim() || undefined }
    const result = editingId.value
      ? await request<{ id?: string }>(`/api/v1/admin/options/${encodeURIComponent(editingId.value)}`, body, { method: 'PATCH' })
      : await request<{ id: string }>(`/api/v1/admin/contests/${encodeURIComponent(contest.id)}/options`, body)
    const optionId = editingId.value ?? result.id
    if (selectedFile.value && optionId) await uploadPhoto(optionId)
    closeDialog(); notice.value = editingId.value ? 'Data calon diperbarui.' : 'Calon ditambahkan.'; await loadCandidates()
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { saving.value = false }
}

function onPhotoChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  selectedFile.value = file
  setPhotoPreview(file ? URL.createObjectURL(file) : '')
}

function askDelete(option: Option, contest: Contest) {
  if (!isDraft.value) return
  deleteTarget.value = { option, contest }
  deleteOpen.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value || !isDraft.value) return
  deleting.value = true
  error.value = ''
  notice.value = ''
  try {
    await request(`/api/v1/admin/options/${encodeURIComponent(deleteTarget.value.option.id)}`, {}, { method: 'DELETE' })
    deleteOpen.value = false
    deleteTarget.value = null
    notice.value = 'Calon dihapus dari kontes.'
    await loadCandidates()
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { deleting.value = false }
}

async function uploadPhoto(optionId: string) {
  const body = new FormData()
  body.append('file', selectedFile.value!)
  await upload(`/api/v1/admin/options/${encodeURIComponent(optionId)}/photo`, body)
}

watch(electionId, () => { if (electionId.value) void loadCandidates() })
onMounted(loadElections)
onBeforeUnmount(() => setPhotoPreview(''))
</script>

<template>
  <section class="admin-page page-stack admin-candidates">
    <PageHeader kicker="Data calon" title="Kandidat pemilihan" lead="Masukkan pasangan dan calon individu sebelum periode dikunci." icon="users">
      <template #actions>
        <label class="period-select">Periode<select v-model="electionId"><option value="" disabled>Pilih periode</option><option v-for="election in elections" :key="election.id" :value="election.id">{{ election.name }} · {{ election.status }}</option></select></label>
      </template>
    </PageHeader>
    <AppAlert v-if="error" kind="error" :message="error" /><AppAlert v-if="notice" kind="success" :message="notice" />
    <AppAlert v-if="selectedElection && !isDraft" kind="info" :message="`Periode berstatus ${electionStatus(selectedElection.status)}. Perubahan kandidat hanya diizinkan saat DRAFT.`" />
    <div v-if="loading" role="status" class="state">Memuat kontes…</div>
    <AppEmptyState v-else-if="!electionId" icon="calendar" title="Belum ada periode" description="Buat periode terlebih dahulu sebelum menambahkan kandidat." />
    <AppEmptyState v-else-if="!contests.length" icon="users" title="Belum ada kontes" description="Periode ini belum memiliki kontes. Tambahkan kontes pada menu Periode." />
    <div v-else class="contest-list">
      <article v-for="contest in contests" :key="contest.id" class="contest" :class="{ selected: contest.id === selectedContestId }">
        <header class="contest-header"><div><p class="contest-code">{{ contest.code }}<span v-if="contest.departmentCode"> · {{ contest.departmentCode }}</span></p><h2>{{ contest.title }}</h2><p class="meta">{{ contest.optionType === 'PAIR' ? 'Setiap opsi berisi ketua dan wakil.' : `Calon ${contest.office === 'CHAIR' ? 'ketua' : 'wakil'} berdiri sendiri.` }}</p></div><AppButton v-if="isDraft" variant="secondary" @click="newCandidate(contest)">Tambah calon</AppButton></header>
        <div v-if="!contest.options.length" class="empty-options">Belum ada calon untuk kontes ini.</div>
        <div v-else class="options"><article v-for="option in contest.options" :key="option.id" class="option"><div class="option-number" aria-label="Nomor urut">{{ option.number }}</div><img v-if="option.photoKey" class="option-photo" :src="`/api/v1/public/candidate-photos/${encodeURIComponent(option.photoKey)}`" alt=""><div class="option-copy"><h3>{{ option.members.map(member => member.name).join(' & ') }}</h3><p v-if="option.motto">{{ option.motto }}</p><span class="option-detail">{{ option.vision ? 'Visi terisi' : 'Visi belum diisi' }} · {{ option.photoKey ? 'Foto tersedia' : 'Foto belum diunggah' }}</span></div><div v-if="isDraft" class="option-actions"><AppButton variant="ghost" @click="editCandidate(option, contest)">Edit</AppButton><AppButton variant="ghost" @click="askDelete(option, contest)">Hapus</AppButton></div></article></div>
      </article>
    </div>
    <AppDialog :open="dialogOpen" :title="editingId ? 'Edit kandidat' : 'Tambah kandidat'" confirm-label="Simpan" :loading="saving" @cancel="closeDialog" @confirm="saveCandidate">
      <form class="candidate-form" @submit.prevent="saveCandidate"><p class="form-note">{{ selectedContest?.title }} · perubahan hanya boleh dilakukan saat DRAFT.</p><AppInput v-model="form.number" label="Nomor urut" type="number" required inputmode="numeric" /><AppInput v-model="form.chair" :label="isPair ? 'Nama ketua' : `Nama calon ${selectedContest?.office === 'VICE_CHAIR' ? 'wakil' : 'ketua'}`" required autocomplete="name" /><AppInput v-if="isPair" v-model="form.viceChair" label="Nama wakil" required autocomplete="name" /><label class="textarea-field">Moto<textarea v-model="form.motto" maxlength="500" rows="2" /></label><label class="textarea-field">Visi<textarea v-model="form.vision" maxlength="2000" rows="3" /></label><label class="textarea-field">Misi<textarea v-model="form.mission" maxlength="2000" rows="3" /></label><label class="textarea-field">Program (opsional)<textarea v-model="form.programs" maxlength="2000" rows="3" /></label><label class="file-field">Foto kandidat<input type="file" accept="image/jpeg,image/png,image/webp" @change="onPhotoChange"><img v-if="photoPreview" class="photo-preview" :src="photoPreview" alt="Pratinjau foto kandidat"></label><p class="photo-note">Foto diproses ulang ke WebP, dibatasi maksimal 1.400px, dan metadata EXIF dihapus.</p></form>
    </AppDialog>
    <AppDialog :open="deleteOpen" title="Hapus kandidat?" confirm-label="Ya, hapus" :loading="deleting" danger @cancel="deleteOpen = false" @confirm="confirmDelete">
      <p v-if="deleteTarget" class="form-note">Hapus nomor urut {{ deleteTarget.option.number }} (<strong>{{ deleteTarget.option.members.map(member => member.name).join(' & ') }}</strong>) dari {{ deleteTarget.contest.title }}? Tindakan ini tidak dapat dibatalkan.</p>
    </AppDialog>
  </section>
</template>

<style scoped>
.admin-candidates { display: grid; gap: var(--space-6); }.page-header { display: flex; justify-content: space-between; align-items: end; gap: var(--space-6); flex-wrap: wrap; }.eyebrow, .contest-code { color: var(--color-primary); font-size: .75rem; font-weight: 700; letter-spacing: .08em; margin: 0 0 var(--space-2); }.page-header h1 { margin-bottom: var(--space-2); }.intro, .meta, .form-note, .photo-note { color: var(--color-text-muted); margin: 0; }.period-select, .textarea-field, .file-field { display: grid; gap: var(--space-1); font-size: var(--text-sm); font-weight: 600; }.period-select select, textarea { min-height: 2.75rem; border: 1px solid var(--color-border-strong); border-radius: var(--radius); background: var(--color-surface); color: var(--color-text); padding: var(--space-2) var(--space-3); font: inherit; }.period-select select { min-width: 16rem; }.state { padding: var(--space-8) var(--space-4); text-align: center; background: var(--color-surface); border: 1px dashed var(--color-border-strong); border-radius: var(--radius-lg); color: var(--color-text-muted); }.contest-list { display: grid; gap: var(--space-4); }.contest { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-xl); padding: var(--card-padding); box-shadow: var(--shadow-sm); }.contest.selected { border-color: var(--color-primary); }.contest-header { display: flex; justify-content: space-between; align-items: start; gap: var(--space-4); padding-bottom: var(--space-4); border-bottom: 1px solid var(--color-border); }.contest-header h2 { font-size: var(--text-lg); margin: 0 0 var(--space-1); }.contest-code { margin: 0; }.meta { font-size: var(--text-sm); }.empty-options { padding: var(--space-4) 0 0; color: var(--color-text-muted); }.options { display: grid; gap: var(--space-2); padding-top: var(--space-4); }.option { display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto; align-items: center; gap: var(--space-3); padding: var(--space-3); border-radius: var(--radius); background: var(--color-surface-muted); }.option-number { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: var(--radius); background: var(--color-primary-soft); color: var(--color-primary-strong); font-weight: 700; }.option-photo { width: 3rem; height: 3rem; object-fit: cover; border-radius: var(--radius); background: var(--color-primary-soft); }.option-copy { min-width: 0; }.option-copy h3 { margin: 0 0 var(--space-1); font-size: var(--text-base); overflow-wrap: anywhere; }.option-copy p { margin: 0 0 var(--space-1); }.option-detail { font-size: var(--text-sm); color: var(--color-text-muted); }.option-actions { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }.candidate-form { display: grid; gap: var(--space-4); }.file-field input { padding: var(--space-2) 0; font: inherit; }.photo-preview { display: block; width: 9rem; height: 9rem; margin-top: var(--space-2); object-fit: cover; border-radius: var(--radius); border: 1px solid var(--color-border); }.photo-note { padding: var(--space-3); background: var(--color-warning-bg); color: var(--color-warning); border-radius: var(--radius); font-size: var(--text-sm); }.textarea-field textarea { resize: vertical; min-height: 5rem; }.period-select select:focus-visible, textarea:focus-visible, .file-field input:focus-visible { border-color: var(--color-primary); }
@media (max-width: 42rem) { .contest-header, .option { grid-template-columns: 1fr; align-items: stretch; }.contest-header { flex-direction: column; }.contest-header button, .option button { width: 100%; }.option-photo { width: 4rem; height: 4rem; } }
@media (max-width: 42rem) { .period-select, .period-select select { width: 100%; min-width: 0; }.contest-header { flex-direction: column; }.contest-header > * { width: 100%; }.contest-header button { width: 100%; }.option { grid-template-columns: auto minmax(0, 1fr); }.option > :last-child { grid-column: 2; justify-self: start; } }
</style>
