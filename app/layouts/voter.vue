<template>
  <div :class="$style.shell">
    <a class="skip-link" href="#main-content">Lewati navigasi</a>
    <header :class="$style.header">
      <div class="public-container" :class="$style.inner">
        <NuxtLink to="/voter" :class="$style.brand">
          <img src="/logo-mark.webp" alt="" width="36" height="36">
          <span>PEMIRA<small>Portal pemilih</small></span>
        </NuxtLink>
        <nav :class="$style.nav" aria-label="Navigasi pemilih">
          <NuxtLink to="/voter">Hak pilih</NuxtLink>
        </nav>
        <SessionActions />
      </div>
    </header>
    <main id="main-content" class="public-container" :class="$style.main" tabindex="-1">
      <slot />
    </main>
  </div>
</template>

<style module>
.shell { min-height: 100vh; display: flex; flex-direction: column; background: var(--color-bg); }
.header {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.inner {
  min-height: 76px;
  display: flex;
  align-items: center;
  gap: var(--space-6);
  flex-wrap: wrap;
}
.brand { display: inline-flex; align-items: center; gap: .85rem; font-size: 1.25rem; font-weight: 800; color: var(--color-primary); text-decoration: none; line-height: 1.2; }
.brand img { object-fit: contain; flex-shrink: 0; }
.brand small { display: block; color: var(--color-text-muted); font-size: .75rem; font-weight: 600; }
.nav a { color: var(--color-text); text-decoration: none; font-weight: 700; font-size: var(--text-sm); }
.nav a:hover, .nav a.router-link-exact-active { color: var(--color-link); text-decoration: underline; }
.inner :global(.session-actions) { margin-inline-start: auto; font-size: var(--text-sm); }
.main { flex: 1; min-width: 0; padding-block: clamp(1.5rem, 5vw, 3.5rem); scroll-margin-block-start: 8rem; }
@media (max-width: 34rem) {
  .inner { gap: var(--space-2) var(--space-4); padding-block: var(--space-3); }
  .brand { font-size: 1.125rem; gap: .55rem; }
  .brand img { width: 28px; height: 28px; }
  .inner :global(.session-actions) { width: 100%; margin-inline-start: 0; justify-content: space-between; }
}
</style>
