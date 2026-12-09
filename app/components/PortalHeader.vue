<script setup lang="ts">
const route = useRoute()
const menuOpen = ref(false)
const menuToggle = ref<HTMLButtonElement>()
const links = [
  { label: 'Jadwal', to: '/#jadwal-voting' },
  { label: 'Organisasi', to: '/#tentang-pemira' },
  { label: 'Panduan', to: '/#panduan-voting' },
  { label: 'Quick count', to: '/quick-count' },
  { label: 'Hasil resmi', to: '/results' },
  { label: 'Riwayat', to: '/riwayat' },
]

const activeLink = computed(() => {
  if (route.path === '/') return route.hash ? `/${route.hash}` : links[0]?.to
  if (route.path.startsWith('/quick-count/')) return '/quick-count'
  return route.path
})

function closeMenu() {
  menuOpen.value = false
}

function toggleMenu() {
  menuOpen.value = !menuOpen.value
  menuToggle.value?.focus()
}

function escapeMenu() {
  if (!menuOpen.value) return
  closeMenu()
  menuToggle.value?.focus()
}

function followMenuLink(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  escapeMenu()
}

watch(() => route.fullPath, closeMenu)
</script>

<template>
  <header class="masthead" @keydown.esc="escapeMenu">
    <div class="public-container masthead-inner">
      <NuxtLink to="/" class="brand" @click="closeMenu">
        <img src="/logo-mark.webp" alt="" width="36" height="36">
        <span>PEMIRA<small>Poltekkes Kemenkes Jakarta I</small></span>
      </NuxtLink>
      <nav class="primary-nav" aria-label="Navigasi portal">
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          :class="{ active: activeLink === link.to }"
          :aria-current="activeLink === link.to && route.path === link.to ? 'page' : undefined"
        >{{ link.label }}</NuxtLink>
      </nav>
      <NuxtLink to="/login" class="action-link action-link--primary header-login">Masuk</NuxtLink>
      <button
        ref="menuToggle"
        class="action-link menu-toggle"
        type="button"
        tabindex="0"
        :aria-expanded="menuOpen"
        aria-controls="portal-menu"
        @click="toggleMenu"
      >Menu</button>
    </div>
    <nav v-show="menuOpen" id="portal-menu" class="public-container mobile-nav" aria-label="Navigasi portal">
      <NuxtLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        :class="{ active: activeLink === link.to }"
        :aria-current="activeLink === link.to && route.path === link.to ? 'page' : undefined"
        @click="followMenuLink"
      >{{ link.label }}</NuxtLink>
      <NuxtLink to="/login" class="action-link action-link--primary" @click="followMenuLink">Masuk</NuxtLink>
    </nav>
  </header>
</template>

<style scoped>
.masthead {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border-soft);
}
.masthead-inner { display: flex; align-items: center; gap: 1.5rem; min-height: 76px; }
.brand {
  display: inline-flex;
  align-items: center;
  gap: .85rem;
  color: var(--color-primary);
  text-decoration: none;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.2;
}
.brand img { object-fit: contain; flex-shrink: 0; }
.brand small { display: block; color: var(--color-text-muted); font-size: .75rem; font-weight: 600; }
.primary-nav { display: flex; align-items: center; gap: clamp(.85rem, 2vw, 1.75rem); margin-left: auto; }
.primary-nav a, .mobile-nav a:not(.action-link) {
  color: var(--color-text);
  font-size: .875rem;
  font-weight: 650;
  text-decoration: none;
}
:is(.primary-nav, .mobile-nav) a.active { color: var(--color-primary); }
:is(.primary-nav, .mobile-nav) a:not(.action-link):hover { color: var(--color-link); text-decoration: underline; }
.header-login, .mobile-nav .action-link { min-height: 3rem; padding-inline: 1.25rem; }
.menu-toggle, .mobile-nav { display: none; }

@media (max-width: 58rem) {
  .primary-nav, .header-login { display: none; }
  .menu-toggle { display: inline-flex; margin-left: auto; min-height: 3rem; }
  .mobile-nav { display: grid; gap: .25rem; padding-block: .5rem 1rem; max-height: calc(100dvh - 76px); overflow-y: auto; }
  .mobile-nav a { padding-inline: .75rem; }
  .mobile-nav .action-link { justify-self: start; margin-left: .25rem; }
  .mobile-nav a:focus-visible { outline-offset: -2px; }
}

@media (max-width: 44rem) {
  .masthead-inner { min-height: 72px; gap: .65rem; }
  .brand { font-size: 1.125rem; gap: .55rem; }
  .brand small { font-size: .67rem; }
  .brand img { width: 28px; height: 28px; }
  .menu-toggle { min-height: var(--control-height); padding-inline: .9rem; }
}
</style>
