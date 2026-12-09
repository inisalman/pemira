<template>
  <div class="public-shell">
    <a class="skip-link" href="#main-content">Lewati navigasi</a>
    <PortalHeader />
    <main id="main-content" class="public-container public-main" tabindex="-1">
      <slot />
    </main>
    <PortalFooter />
  </div>
</template>

<style scoped>
.public-shell { display: flex; flex-direction: column; min-height: 100vh; }
.public-main {
  flex: 1;
  min-width: 0;
  padding-block: clamp(1.5rem, 5vw, 3.5rem);
  scroll-margin-block-start: 6rem;
}
</style>
