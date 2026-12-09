<script setup lang="ts">
import type { IconName } from '~/components/ui/AppIcon.vue'

const config = useRuntimeConfig()
const route = useRoute()
const menuOpen = ref(false)
const menuToggle = ref<HTMLButtonElement>()
const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/admin', label: 'Ringkasan', icon: 'chart' },
  { to: '/admin/elections', label: 'Periode', icon: 'calendar' },
  { to: '/admin/voters', label: 'Pemilih', icon: 'id-card' },
  { to: '/admin/candidates', label: 'Kandidat', icon: 'users' },
  { to: '/admin/rights', label: 'Hak pilih', icon: 'list' },
  { to: '/admin/operations', label: 'Operasional', icon: 'settings' },
  { to: '/admin/reports', label: 'Laporan', icon: 'file-text' },
]

function isActive(to: string) {
  return route.path === to || (to !== '/admin' && route.path.startsWith(`${to}/`))
}

function closeMenu() {
  if (!menuOpen.value) return
  menuOpen.value = false
  menuToggle.value?.focus()
}

function toggleMenu() {
  menuOpen.value = !menuOpen.value
  menuToggle.value?.focus()
}

watch(() => route.path, closeMenu)
</script>

<template>
  <div :class="$style.shell" @keydown.esc="closeMenu">
    <a class="skip-link" href="#main-content">Lewati navigasi</a>
    <header :class="$style.mobileHeader">
      <NuxtLink to="/admin" :class="$style.brand"><span :class="$style.brandMark" aria-hidden="true"><img src="/logo-mark.webp" alt="" width="24" height="24"></span><span>{{ config.public.appName }}<small>Ruang panitia</small></span></NuxtLink>
      <button ref="menuToggle" class="action-link" type="button" tabindex="0" :aria-expanded="menuOpen" aria-controls="admin-sidebar" @click="toggleMenu">Menu</button>
    </header>
    <aside id="admin-sidebar" :class="[$style.sidebar, { [$style.open]: menuOpen }]">
      <div :class="$style.sidebarBrand"><NuxtLink to="/admin" :class="$style.brand"><span :class="$style.brandMark" aria-hidden="true"><img src="/logo-mark.webp" alt="" width="24" height="24"></span><span>{{ config.public.appName }}<small>Ruang panitia</small></span></NuxtLink></div>
      <nav :class="$style.nav" aria-label="Navigasi panitia">
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          :class="{ [$style.active]: isActive(link.to) }"
          @click="closeMenu"
        ><AppIcon :name="link.icon" :size="18" />{{ link.label }}</NuxtLink>
      </nav>
      <div :class="$style.sidebarFooter"><SessionActions /></div>
    </aside>
    <main
      id="main-content"
      :class="[$style.main, { [$style.fullWidth]: route.path === '/admin/rights/matrix' }]"
      tabindex="-1"
    ><slot /></main>
  </div>
</template>

<style module>
.shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
  background: var(--color-bg);
}

.sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  overflow-y: auto;
  padding: 1.5rem 1rem;
  border-right: 1px solid var(--color-border);
  background: var(--color-surface);
}

.sidebarBrand {
  padding: .25rem .5rem 1.5rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: .65rem;
  color: var(--color-primary);
  font-weight: 800;
  line-height: 1.1;
  text-decoration: none;
}

.brand small {
  display: block;
  margin-top: .22rem;
  color: var(--color-text-muted);
  font-size: .75rem;
  font-weight: 600;
}

.brandMark {
  display: grid;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: .6rem;
  padding: .2rem;
  flex-shrink: 0;
}

.brandMark img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.nav {
  display: grid;
  gap: .3rem;
}

.nav a {
  display: flex;
  align-items: center;
  gap: .7rem;
  min-height: 2.75rem;
  padding: .55rem .65rem;
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: .86rem;
  font-weight: 700;
  text-decoration: none;
}

.nav a:hover, .nav a.active {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.nav a.active {
  box-shadow: inset 3px 0 var(--color-voting-border);
}

.sidebarFooter {
  margin-top: auto;
  padding: 1rem .5rem 0;
  border-top: 1px solid var(--color-border);
}

.sidebarFooter :global(.session-actions) {
  display: grid;
  gap: .5rem;
}

.sidebarFooter :global(.session-actions a) {
  min-height: var(--control-height);
  font-size: .8rem;
}

.sidebarFooter :global(.session-actions button) {
  width: 100%;
}

.main {
  min-width: 0;
  padding: clamp(1.5rem, 4vw, 3rem) clamp(var(--page-gutter), 3vw, 3rem);
  scroll-margin-block-start: 5rem;
}

.main > * {
  width: min(100%, 76rem);
  margin-inline: auto;
}

.main.fullWidth {
  padding-inline: clamp(var(--page-gutter), 2.5vw, 2rem);
}

.main.fullWidth > * {
  width: 100%;
  max-width: none;
}

.mobileHeader {
  display: none;
}

@media (max-width: 58rem) {
  .shell {
    display: block;
  }

  .mobileHeader {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 4rem;
    padding: .625rem var(--page-gutter);
    border-bottom: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  .sidebar {
    position: static;
    display: none;
    height: auto;
    padding: var(--space-3) var(--page-gutter);
    border-right: 0;
    border-bottom: 1px solid var(--color-border);
  }

  .sidebar.open {
    display: flex;
  }

  .sidebarFooter {
    margin-top: var(--space-3);
  }

  .sidebarFooter :global(.session-actions) {
    display: flex;
  }

  .sidebarFooter :global(.session-actions button) {
    width: auto;
  }

  .main {
    padding: var(--page-gutter) var(--page-gutter) var(--space-8);
  }

  .sidebarBrand {
    display: none;
  }
}
</style>
