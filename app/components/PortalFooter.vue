<template>
  <footer class="portal-footer">
    <div class="public-container footer-main">
      <div class="footer-brand">
        <NuxtLink to="/" class="brand-lockup" aria-label="Beranda PEMIRA 2026 Poltekkes Kemenkes Jakarta I">
          <img
            src="/logo-pemira.webp"
            alt="Logo PEMIRA 2026"
            class="brand-emblem"
            width="361"
            height="512"
            loading="lazy"
            decoding="async"
          >
          <div class="brand-copy">
            <p class="brand-title">PEMIRA 2026</p>
            <p class="brand-org">Poltekkes Kemenkes Jakarta I</p>
            <p class="brand-desc">
              Portal resmi pemilihan raya mahasiswa untuk BEM, MPM, dan Himpunan Mahasiswa Jurusan secara langsung, umum, bebas, rahasia, jujur, dan adil.
            </p>
          </div>
        </NuxtLink>
      </div>

      <nav class="footer-column" aria-labelledby="footer-nav-title">
        <h2 id="footer-nav-title">Navigasi portal</h2>
        <ul class="footer-links" role="list">
          <li><NuxtLink to="/">Beranda</NuxtLink></li>
          <li><NuxtLink to="/#jadwal-voting">Jadwal pemilihan</NuxtLink></li>
          <li><NuxtLink to="/#tata-tertib">Tata tertib</NuxtLink></li>
          <li><NuxtLink to="/quick-count">Quick count</NuxtLink></li>
          <li><NuxtLink to="/results">Hasil resmi</NuxtLink></li>
          <li><NuxtLink to="/riwayat">Riwayat periode</NuxtLink></li>
        </ul>
      </nav>

      <div class="footer-column footer-support" aria-labelledby="footer-help-title">
        <h2 id="footer-help-title">Akses dan bantuan</h2>
        <ul class="footer-links" role="list">
          <li><NuxtLink to="/login">Masuk sebagai pemilih</NuxtLink></li>
          <li><NuxtLink to="/admin">Panel panitia</NuxtLink></li>
        </ul>
        <div class="help-box">
          <p>Kendala akun atau belum terdaftar di DPT? Hubungi panitia melalui kanal resmi MPM.</p>
          <a
            class="help-link"
            href="https://instagram.com/MPMPOLTEKKESJAKARTA1"
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram @MPMPOLTEKKESJAKARTA1
          </a>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <div class="public-container footer-bottom">
        <p>© 2026 PEMIRA Poltekkes Kemenkes Jakarta I</p>
        <p class="footer-note">Hasil quick count bersifat sementara hingga ditetapkan resmi oleh panitia.</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.portal-footer {
  margin-top: auto;
  border-top: 3px solid var(--color-accent);
  background: var(--color-primary-strong);
  color: #f4f8f9;
}

.portal-footer :is(h2, p, ul) {
  margin: 0;
}

.portal-footer ul {
  padding: 0;
  list-style: none;
}

.footer-main {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 0.85fr) minmax(0, 1.1fr);
  gap: clamp(2rem, 4vw, 3.5rem);
  padding-block: clamp(2.5rem, 5vw, 3.75rem) clamp(2rem, 4vw, 3rem);
  align-items: start;
}

.brand-lockup {
  display: flex;
  align-items: flex-start;
  gap: 1.25rem;
  color: inherit;
  text-decoration: none;
  border-radius: var(--radius);
}

.brand-lockup:hover {
  color: inherit;
}

.brand-emblem {
  width: 5.25rem;
  height: auto;
  flex-shrink: 0;
  display: block;
}

.brand-copy {
  display: grid;
  gap: 0.35rem;
  min-width: 0;
}

.brand-title {
  color: #fff;
  font-size: 1.35rem;
  font-weight: 800;
  letter-spacing: var(--tracking-heading);
  line-height: 1.2;
}

.brand-org {
  color: #f5d27a;
  font-size: 0.875rem;
  font-weight: 700;
}

.brand-desc {
  margin-top: 0.35rem;
  max-width: 24rem;
  color: #c5d9e1;
  font-size: 0.875rem;
  line-height: 1.6;
}

.footer-column {
  display: grid;
  gap: 0.85rem;
  min-width: 0;
}

.footer-column h2 {
  color: #fff;
  font-size: 0.9375rem;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.footer-links {
  display: grid;
  gap: 0.1rem;
}

.footer-links a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  width: fit-content;
  color: #d6e6ec;
  font-size: 0.9rem;
  font-weight: 550;
  text-decoration: none;
  transition: color 140ms ease;
}

.footer-links a:hover {
  color: #fff;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.help-box {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.35rem;
  padding-top: 1rem;
  border-top: 1px solid rgb(255 255 255 / 0.14);
}

.help-box p {
  color: #c5d9e1;
  font-size: 0.875rem;
  line-height: 1.55;
}

.help-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border: 1px solid rgb(245 210 122 / 0.55);
  border-radius: var(--radius);
  color: #f5d27a;
  font-size: 0.875rem;
  font-weight: 700;
  text-decoration: none;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

.help-link:hover {
  background: rgb(229 152 10 / 0.16);
  border-color: #f5d27a;
  color: #fff;
}

.portal-footer a:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 3px;
}

.footer-bar {
  border-top: 1px solid rgb(255 255 255 / 0.14);
  background: #002837;
}

.footer-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  padding-block: 1.15rem;
  color: #bdd3dc;
  font-size: 0.8125rem;
}

.footer-note {
  color: #a9c3ce;
}

@media (max-width: 58rem) {
  .footer-main {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 2rem;
  }

  .footer-brand {
    grid-column: 1 / -1;
    padding-bottom: 1.5rem;
    border-bottom: 1px solid rgb(255 255 255 / 0.14);
  }
}

@media (max-width: 38rem) {
  .footer-main {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.75rem;
    padding-block: 2rem 1.75rem;
  }

  .brand-lockup {
    flex-direction: column;
    gap: 0.9rem;
  }

  .brand-emblem {
    width: 4.5rem;
  }

  .footer-bottom {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
