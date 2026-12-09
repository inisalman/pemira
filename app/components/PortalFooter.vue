<template>
  <footer class="portal-footer">
    <div class="public-container footer-grid">
      <section aria-labelledby="help-title">
        <h2 id="help-title">Bantuan pemilih</h2>
        <p>Kendala masuk atau belum terdaftar? Hubungi panitia melalui Instagram MPM.</p>
        <a href="https://instagram.com/MPMPOLTEKKESJAKARTA1" target="_blank" rel="noopener noreferrer">Instagram MPM</a>
      </section>
      <section aria-labelledby="access-title">
        <h2 id="access-title">Akses portal</h2>
        <nav aria-label="Akses portal">
          <NuxtLink to="/login">Masuk sebagai pemilih</NuxtLink>
          <NuxtLink to="/quick-count">Quick count</NuxtLink>
          <NuxtLink to="/results">Hasil resmi</NuxtLink>
          <NuxtLink to="/riwayat">Riwayat</NuxtLink>
          <NuxtLink to="/#tata-tertib">Tata tertib</NuxtLink>
          <NuxtLink to="/admin">Panel panitia</NuxtLink>
        </nav>
        <p>Hasil sementara belum menetapkan pemenang.</p>
      </section>
    </div>
    <div class="public-container footer-bottom">© PEMIRA · Poltekkes Kemenkes Jakarta I</div>
  </footer>
</template>

<style scoped>
.portal-footer :is(h2, p) { margin: 0; }
.portal-footer {
  padding-top: 3rem;
  background: var(--color-surface-footer);
}
.footer-grid { display: grid; grid-template-columns: 1fr 1.1fr; gap: 2rem; padding-bottom: 1.65rem; }
.footer-grid h2 { color: var(--color-primary); font-size: 1.25rem; font-weight: 800; }
.footer-grid section:first-child h2 { font-size: 1.75rem; }
.footer-grid p { margin-top: .5rem; max-width: 25rem; color: var(--color-text-muted); font-size: .875rem; }
.footer-grid a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--color-link);
  font-size: .875rem;
  font-weight: 750;
  text-underline-offset: 2px;
}
.footer-grid a:hover { color: var(--color-primary); }
.footer-grid nav { display: flex; flex-wrap: wrap; column-gap: 1.15rem; }
.footer-bottom { padding-block: 1.25rem 1.75rem; border-top: 1px solid var(--color-border); color: var(--color-text-muted); font-size: .75rem; }

@media (max-width: 44rem) {
  .portal-footer { padding-top: 2rem; }
  .footer-grid { grid-template-columns: minmax(0, 1fr); gap: 1.5rem; padding-bottom: 1.25rem; }
  .footer-grid p, .footer-grid a { font-size: .9375rem; }
  .footer-grid section:first-child h2 { font-size: 1.5rem; }
}
</style>
