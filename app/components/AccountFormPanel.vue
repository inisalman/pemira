<script setup lang="ts">
defineProps<{
  context: string
  title: string
  description: string
}>()

const titleId = useId()
</script>

<template>
  <section class="account-panel" :aria-labelledby="titleId">
    <header class="account-heading">
      <p class="context">{{ context }}</p>
      <h1 :id="titleId">{{ title }}</h1>
      <p class="description">{{ description }}</p>
    </header>
    <div class="account-body">
      <slot />
    </div>
    <div v-if="$slots.footer" class="account-footer">
      <slot name="footer" />
    </div>
  </section>
</template>

<style scoped>
.account-panel {
  max-width: 32rem;
  margin-inline: auto;
  border: 1px solid var(--color-border);
  border-top: 3px solid var(--color-voting-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}
.account-heading, .account-body, .account-footer {
  padding-inline: clamp(1rem, 5vw, 2rem);
}
.account-heading {
  padding-block: clamp(1rem, 4vw, 1.75rem);
  border-bottom: 1px solid var(--color-border);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: var(--color-surface-muted);
}
.context { margin: 0 0 var(--space-2); color: var(--color-primary); font-size: var(--text-sm); font-weight: 750; }
.account-heading h1 { margin: 0; font-size: clamp(1.65rem, 5vw, 2.3rem); }
.description { margin: var(--space-2) 0 0; color: var(--color-text-muted); }
.account-body { display: grid; gap: var(--space-3); padding-block: clamp(1rem, 4vw, 1.75rem); }
.account-body :deep(.form-fields) { margin: 0; }
.account-footer { border-top: 1px solid var(--color-border); padding-block: var(--space-3); font-size: var(--text-sm); }
.account-footer :deep(a) { display: inline-flex; align-items: center; min-height: var(--control-height); font-weight: 700; }
</style>
