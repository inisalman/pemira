<script setup lang="ts">
import type { PublicElection } from '~/utils/elections'

definePageMeta({ layout: false })
useHead({ title: 'PEMIRA | Poltekkes Kemenkes Jakarta I' })

type Agenda = { title: string; start: string; end?: string }
type Organization = { name: string; logo: string; description?: string }

const voting: Agenda = { title: 'Pemilihan', start: '2027-01-14', end: '2027-01-16' }
const agenda: Agenda[] = [
  { title: 'Sosialisasi', start: '2026-11-25' },
  { title: 'Pendaftaran Panwasra', start: '2026-11-25', end: '2026-11-27' },
  { title: 'Pendaftaran dan seleksi berkas', start: '2026-11-27', end: '2026-12-04' },
  { title: 'Pengolahan data oleh panitia', start: '2026-12-04' },
  { title: 'Pengumuman bakal calon', start: '2026-12-05' },
  { title: 'Pengundian nomor urut', start: '2026-12-05' },
  { title: 'Masa kampanye', start: '2026-12-05', end: '2026-12-12' },
  { title: 'Orasi/debat HIMA Jurusan', start: '2026-12-13' },
  { title: 'Orasi/debat BEM dan MPM', start: '2027-01-09' },
  { title: 'Masa tenang', start: '2027-01-10', end: '2027-01-13' },
  voting,
  { title: 'Pengumuman calon terpilih', start: '2027-01-18' },
]

const organizationGroups: { label: string; organizations: Organization[] }[] = [
  {
    label: 'Tingkat institusi',
    organizations: [
      { name: 'Badan Eksekutif Mahasiswa', logo: 'bem', description: 'Pimpinan eksekutif tingkat kampus' },
      { name: 'Majelis Permusyawaratan Mahasiswa', logo: 'mpm', description: 'Perwakilan mahasiswa tingkat kampus' },
    ],
  },
  {
    label: 'Himpunan Mahasiswa Jurusan',
    organizations: [
      { name: 'HIMA Keperawatan', logo: 'hima-keperawatan' },
      { name: 'HIMA Kebidanan', logo: 'hima-kebidanan' },
      { name: 'HIMA Kesehatan Gigi', logo: 'hima-kesehatan-gigi' },
      { name: 'HIMA Ortotik Prostetik', logo: 'hima-ortotik-prostetik' },
    ],
  },
]

const steps = [
  { title: 'Siapkan akun', description: 'Gunakan NIM atau NIP lokal dan kata sandi dari panitia.' },
  { title: 'Buka surat suara', description: 'Buka kontes yang tersedia, lalu baca profil dan program calon.' },
  { title: 'Tinjau dan kirim suara', description: 'Periksa pilihan, konfirmasi, lalu simpan kode tanda terima.' },
]

const rules = [
  { title: 'Terdaftar sebagai pemilih', description: 'Gunakan NIM atau NIP lokal yang terdaftar di daftar pemilih panitia.' },
  { title: 'Asas Luber Jurdil', description: 'Gunakan hak pilih sendiri secara langsung, umum, bebas, rahasia, jujur, dan adil.' },
  { title: 'Gunakan portal resmi', description: 'Masuk untuk melihat kontes sesuai hak pilih Anda.' },
  { title: 'Jaga akses akun', description: 'Simpan kata sandi dari panitia untuk Anda sendiri.' },
  { title: 'Periksa pilihan sebelum dikirim', description: 'Suara yang sudah tercatat tidak dapat diubah.' },
  { title: 'Jaga kebebasan pemilih', description: 'Intimidasi, politik uang, dan penyalahgunaan akun dilarang.' },
]

const jakartaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
})
const agendaDate = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
})
const shortAgendaDate = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
})

function agendaLabel({ start, end }: Agenda) {
  if (!end) return agendaDate.format(new Date(start))
  const format = start.slice(0, 7) === end.slice(0, 7) ? agendaDate : shortAgendaDate
  return format.formatRange(new Date(start), new Date(end))
}

function todayInJakarta() {
  const parts = jakartaDay.formatToParts(new Date())
  const year = parts.find(part => part.type === 'year')?.value
  const month = parts.find(part => part.type === 'month')?.value
  const day = parts.find(part => part.type === 'day')?.value
  return `${year}-${month}-${day}`
}

const today = ref(todayInJakarta())
const isOngoing = (item: Agenda) => item.start <= today.value && today.value <= (item.end ?? item.start)
const upcoming = computed(() => agenda.filter(item => (item.end ?? item.start) >= today.value))
const previous = computed(() => agenda.filter(item => (item.end ?? item.start) < today.value))
const ongoing = computed(() => upcoming.value.find(isOngoing))
const next = computed(() => upcoming.value.find(item => item.start > today.value))
const agendaGroups = computed(() => [
  { title: 'Sedang berjalan dan mendatang', items: upcoming.value, empty: 'Seluruh agenda telah selesai.' },
  { title: 'Tahapan sebelumnya', items: previous.value, empty: 'Belum ada tahapan yang selesai.' },
])

const elections = ref<PublicElection[]>([])
const requestState = ref<'loading' | 'ready' | 'error'>('loading')
const currentElection = computed(() => elections.value.find(election => election.status === 'OPEN') ?? elections.value[0])
const heroAction = computed(() => {
  if (currentElection.value?.status === 'OPEN') return { label: 'Masuk untuk memilih', to: '/login' }
  if (currentElection.value?.status === 'PUBLISHED') return { label: 'Lihat hasil resmi', to: '/results' }
  return { label: 'Lihat jadwal lengkap', to: '#jadwal-voting' }
})

async function load() {
  today.value = todayInJakarta()
  requestState.value = 'loading'
  try {
    elections.value = (await $fetch<{ elections: PublicElection[] }>('/api/v1/public/elections')).elections
    requestState.value = 'ready'
  } catch {
    elections.value = []
    requestState.value = 'error'
  }
}

onMounted(load)
</script>

<template>
  <div class="portal">
    <a class="skip-link" href="#portal-content">Lewati navigasi</a>
    <PortalHeader />

    <main id="portal-content" tabindex="-1">
      <section class="hero" aria-labelledby="portal-title">
        <div class="public-container">
          <div class="hero-copy">
            <p class="edition">PEMIRA 2026/2027</p>
            <h1 id="portal-title">Pemilihan Raya <br>Mahasiswa</h1>
            <p class="institution">Poltekkes Kemenkes Jakarta I</p>
            <NuxtLink :to="heroAction.to" class="action-link action-link--primary hero-action">{{ heroAction.label }}</NuxtLink>
          </div>

          <div class="agenda-summary">
            <article class="agenda-card voting-card">
              <p class="tag tag-voting">Jadwal pemungutan suara</p>
              <h2>{{ agendaLabel(voting) }}</h2>
              <p class="card-detail">Pemilihan MPM, BEM, dan HIMA</p>
            </article>
            <article v-if="ongoing && ongoing !== voting" class="agenda-card ongoing-card">
              <p class="tag tag-ongoing">Sedang berlangsung</p>
              <h2>{{ ongoing.title }}</h2>
              <p class="card-detail">{{ agendaLabel(ongoing) }}</p>
            </article>
            <article v-if="next" class="agenda-card">
              <p class="tag tag-next">Agenda berikutnya</p>
              <h2>{{ next.title }}</h2>
              <p class="card-detail">{{ agendaLabel(next) }}</p>
            </article>
          </div>
        </div>
      </section>

      <section id="jadwal-voting" class="portal-section" aria-labelledby="schedule-title">
        <div class="public-container">
          <div class="schedule-heading">
            <h2 id="schedule-title">Jadwal PEMIRA</h2>
            <p>November 2026 – Januari 2027</p>
          </div>
          <div class="schedule-grid">
            <section v-for="group in agendaGroups" :key="group.title" class="schedule-panel">
              <h3>{{ group.title }}</h3>
              <ul v-if="group.items.length" role="list">
                <li v-for="item in group.items" :key="item.title" :class="{ 'schedule-ongoing': isOngoing(item) }">
                  <span class="schedule-date">{{ agendaLabel(item) }}</span>
                  <span class="schedule-event">
                    {{ item.title }}
                    <span v-if="isOngoing(item)" class="tag tag-ongoing">Sedang berlangsung</span>
                    <span v-else-if="item === next" class="tag tag-voting">Berikutnya</span>
                  </span>
                </li>
              </ul>
              <p v-else class="schedule-empty">{{ group.empty }}</p>
            </section>
          </div>
          <div class="election-status" aria-live="polite">
            <p v-if="requestState === 'loading'">Memeriksa status pemungutan suara…</p>
            <template v-else-if="requestState === 'error'">
              <p>Status pemungutan suara belum dapat dimuat.</p>
              <button type="button" class="action-link retry-button" @click="load">Coba lagi</button>
            </template>
            <template v-else-if="currentElection">
              <p><strong>{{ currentElection.name }}</strong> · {{ electionStatus(currentElection.status) }}</p>
              <p v-if="currentElection.startsAt || currentElection.endsAt">
                {{ electionDate(currentElection.startsAt) }} – {{ electionDate(currentElection.endsAt) }}
              </p>
            </template>
          </div>
        </div>
      </section>

      <section id="tentang-pemira" class="portal-section organizations-section" aria-labelledby="organizations-title">
        <div class="public-container">
          <h2 id="organizations-title">Organisasi mahasiswa</h2>
          <div class="organization-groups">
            <section v-for="group in organizationGroups" :key="group.label" class="organization-group">
              <h3>{{ group.label }}</h3>
              <ul class="organization-list" role="list">
                <li v-for="org in group.organizations" :key="org.logo">
                  <img :src="`/organisasi/${org.logo}.webp`" alt="" width="52" height="52" loading="lazy" decoding="async">
                  <div>
                    <p class="organization-name">{{ org.name }}</p>
                    <p v-if="org.description" class="organization-description">{{ org.description }}</p>
                  </div>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </section>

      <div class="portal-section guide-section">
        <div class="public-container guide-grid">
          <section id="panduan-voting" aria-labelledby="guide-title">
            <h2 id="guide-title">Cara memberikan suara</h2>
            <ol class="guide-list" role="list">
              <li v-for="(step, index) in steps" :key="step.title">
                <span class="step-number" aria-hidden="true">{{ index + 1 }}</span>
                <div>
                  <h3>{{ step.title }}</h3>
                  <p>{{ step.description }}</p>
                </div>
              </li>
            </ol>
          </section>
          <section id="tata-tertib" aria-labelledby="rules-title">
            <h2 id="rules-title">Tata tertib pemilihan</h2>
            <ul class="rules-list" role="list">
              <li v-for="rule in rules" :key="rule.title">
                <h3>{{ rule.title }}</h3>
                <p>{{ rule.description }}</p>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </main>

    <PortalFooter />
  </div>
</template>

<style scoped>
.portal { background: var(--color-surface); }

.portal :is(h1, h2, h3, p, ul, ol) { margin: 0; }
.portal :is(ul, ol) { padding: 0; list-style: none; }
.portal section[id], #portal-content { scroll-margin-block-start: 6rem; }
.hero {
  padding: 4rem 0 2.5rem;
  background: linear-gradient(55deg, var(--color-primary-tint), #f6f7f5 44% 65%, #fad2ad);
}
.hero-copy { text-align: center; }
.edition {
  display: inline-block;
  padding: .38rem .75rem;
  border: 1px solid #cbd4d1;
  border-radius: var(--radius-pill);
  background: #fff;
  color: var(--color-primary);
  font-size: .75rem;
  font-weight: 800;
  letter-spacing: .05em;
}
.hero h1 {
  margin-top: 1.45rem;
  font-size: clamp(2.75rem, 6vw, 5.25rem);
  font-weight: 800;
  letter-spacing: -.08em;
  line-height: .99;
}
.hero .institution { margin-top: 1.15rem; color: var(--color-text-muted); font-size: 1.125rem; font-weight: 650; }
.hero-action { min-height: 3rem; margin-top: 1.75rem; padding-inline: 1.5rem; }

.agenda-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 3rem;
}
.agenda-card {
  min-width: 0;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 2px 3px #14201b12;
}
.voting-card { border: 2px solid var(--color-voting-border); padding: calc(1.25rem - 1px); }
.ongoing-card { order: -1; }
.tag {
  display: inline-block;
  padding: .2rem .7rem;
  border-radius: var(--radius-pill);
  color: var(--color-primary);
  font-size: .75rem;
  font-weight: 800;
  line-height: 1.4;
}
.tag-voting { background: var(--color-primary-tint); }
.tag-ongoing { color: #026443; background: #e8f3ed; }
.tag-next { background: var(--color-accent-soft); }
.agenda-card h2 {
  margin-top: .7rem;
  font-size: clamp(1.375rem, 2vw, 1.625rem);
  font-weight: 800;
  letter-spacing: -.06em;
  line-height: 1.15;
}
.agenda-card .card-detail { margin-top: .32rem; color: var(--color-text-muted); font-size: .875rem; font-weight: 650; }

.portal-section { padding-block: 3.5rem; }
.portal-section h2 {
  font-size: clamp(1.875rem, 3.5vw, 2.625rem);
  font-weight: 800;
  letter-spacing: -.06em;
  line-height: 1.15;
}
.schedule-heading { display: flex; justify-content: space-between; align-items: baseline; gap: .5rem 1rem; margin-bottom: 1.35rem; }
.schedule-heading p { color: var(--color-text-muted); font-size: .95rem; font-weight: 600; }
.schedule-grid { display: grid; grid-template-columns: 1fr 1fr; align-items: start; gap: 1.25rem; }
.schedule-panel { border: 1px solid var(--color-border); border-radius: 1.125rem; overflow: hidden; }
.schedule-panel h3 {
  padding: .95rem 1rem;
  color: var(--color-primary);
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: -.025em;
}
.schedule-panel li {
  display: grid;
  grid-template-columns: minmax(8rem, 10.25rem) minmax(0, 1fr);
  align-items: baseline;
  gap: .15rem .5rem;
  padding: .78rem 1rem;
  border-top: 1px solid var(--color-border-soft);
}
.schedule-date, .schedule-event { font-size: .86rem; }
.schedule-date { color: var(--color-text-muted); font-weight: 650; }
.schedule-panel:first-child .schedule-date { color: var(--color-primary); }
.schedule-event { font-weight: 750; }
.schedule-event .tag { margin-left: .1rem; padding: .12rem .4rem; font-size: .66rem; }
.schedule-panel .schedule-ongoing { background: var(--color-accent-soft); box-shadow: inset 3px 0 var(--color-agenda-border); }
.schedule-panel .schedule-empty { padding: .8rem 1rem; border-top: 1px solid var(--color-border-soft); color: var(--color-text-muted); }
.election-status {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .35rem 1rem;
  color: var(--color-text-muted);
  font-size: .875rem;
}
.election-status:not(:empty) { margin-top: 1rem; }
.retry-button { min-height: 44px; padding-inline: .9rem; }

.organizations-section { border-top: 1px solid var(--color-border-soft); padding-block: 3.75rem 4rem; }
.organization-groups { display: grid; grid-template-columns: 2fr 3fr; gap: 3rem; margin-top: 1.6rem; }
.organization-group h3 {
  padding-bottom: .65rem;
  color: var(--color-primary);
  font-size: .75rem;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
}
.organization-group:last-child .organization-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 1rem; }
.organization-list li { display: flex; align-items: center; gap: 1rem; min-height: 80px; padding-block: .65rem; border-top: 1px solid var(--color-border); }
.organization-list img { object-fit: contain; flex-shrink: 0; }
.organization-name { font-size: .95rem; font-weight: 800; }
.organization-description { color: var(--color-text-muted); font-size: .82rem; }

.guide-section {
  padding-block: 3.75rem 4.25rem;
  border-block: 1px solid var(--color-border-soft);
  background: var(--color-surface-muted);
}
.guide-grid { display: grid; grid-template-columns: 1fr 1fr; align-items: start; gap: 4rem; }
.guide-grid h2 { margin-bottom: 1.2rem; }
.guide-list li, .rules-list li { padding: .95rem 0; border-top: 1px solid #d5e0dd; }
.guide-list li { display: grid; grid-template-columns: 1.65rem minmax(0, 1fr); gap: 1rem; }
.step-number { color: var(--color-link); font-size: .9rem; font-weight: 800; }
.guide-grid h3 { font-size: .95rem; font-weight: 800; letter-spacing: -.01em; }
.guide-grid p { margin-top: .2rem; color: var(--color-text-muted); font-size: .875rem; }

@media (max-width: 58rem) {
  .schedule-panel li { grid-template-columns: 1fr; }
  .organization-groups, .guide-grid { gap: 2rem; }
}

@media (max-width: 44rem) {
  .hero { padding: 2rem 0 1.5rem; }
  .edition { font-size: .75rem; }
  .hero h1 { margin-top: 1.25rem; font-size: clamp(2.3rem, 11.28vw, 2.75rem); }
  .hero .institution { margin-top: .7rem; font-size: .95rem; }
  .hero-action { margin-top: 1.25rem; }
  .agenda-summary { grid-template-columns: 1fr; gap: .625rem; margin-top: 1.5rem; }
  .agenda-card { padding: 1rem; border-radius: 16px; }
  .voting-card { padding: calc(1rem - 1px); }
  .ongoing-card { order: 0; }
  .agenda-card h2 { margin-top: .65rem; }
  .agenda-card .card-detail { margin-top: .25rem; }

  .portal-section { padding-block: 2.25rem; }
  .schedule-heading { display: grid; margin-bottom: 1.25rem; }
  .schedule-grid, .organization-groups, .guide-grid { grid-template-columns: minmax(0, 1fr); }
  .schedule-panel h3 { padding: .85rem; }
  .schedule-panel li { padding: .75rem .85rem; }
  .organization-groups { gap: 1.7rem; }
  .organization-group:last-child .organization-list { display: block; }
  .organization-list li { min-height: 72px; padding-block: .5rem; }
  .organization-list img { width: 42px; height: 42px; }
  .organization-name { max-width: 15rem; font-size: 1rem; }
  .guide-grid { gap: 3rem; }
  .guide-grid h2 { margin-bottom: .95rem; }
  .guide-grid p { font-size: .9375rem; }
  .guide-list li { grid-template-columns: 1.5rem minmax(0, 1fr); gap: 1rem; }
}
</style>
