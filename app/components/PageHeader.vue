<script setup lang="ts">
import type { IconName } from './ui/AppIcon.vue'

withDefaults(defineProps<{
  titleId?: string
  kicker?: string
  title: string
  lead?: string
  icon?: IconName | ''
}>(), {
  kicker: '',
  lead: '',
  icon: '',
})
</script>

<template>
  <header :class="$style.hero">
    <div :class="$style.copy">
      <span v-if="icon" :class="$style.badge" aria-hidden="true">
        <AppIcon :name="icon" :size="22" />
      </span>
      <div :class="$style.text">
        <p v-if="kicker" :class="$style.kicker">{{ kicker }}</p>
        <h1 :id="titleId" :class="$style.title">{{ title }}</h1>
        <p v-if="lead" :class="$style.lead">{{ lead }}</p>
        <slot name="meta" />
      </div>
    </div>
    <div v-if="$slots.actions" :class="$style.actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style module>
.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-6);
  flex-wrap: wrap;
  padding: clamp(1.1rem, 3vw, 2rem);
  border: 1px solid var(--color-border);
  border-top: 3px solid var(--color-voting-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface-muted);
}
.copy { display: flex; align-items: flex-start; gap: var(--space-4); min-width: 0; flex: 1 1 20rem; }
.badge {
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  flex-shrink: 0;
  border-radius: 0.85rem;
  color: var(--color-primary);
  background: var(--color-primary-tint);
}
.text { min-width: 0; }
.kicker {
  margin: 0 0 var(--space-2);
  color: var(--color-primary);
  font-size: var(--text-sm);
  font-weight: 750;
}
.title {
  margin: 0;
  font-size: clamp(1.65rem, 3.4vw, 2.6rem);
  line-height: 1.13;
  letter-spacing: var(--tracking-heading);
  overflow-wrap: anywhere;
}
.lead { margin: var(--space-3) 0 0; max-width: 44rem; color: var(--color-text-muted); }
.actions { display: flex; align-items: end; gap: var(--space-3); flex-wrap: wrap; min-width: 0; max-width: 100%; }
.actions :global(.period-select) { min-width: 0; max-width: 100%; }
.actions :global(.period-select) select { max-width: 100%; }
@media (max-width: 48rem) {
  .hero { align-items: stretch; gap: var(--space-4); }
  .actions { width: 100%; }
  .actions > * { min-width: 0; }
  .actions :global(.period-select) select { width: 100%; }
}
@media (max-width: 34rem) {
  .copy { gap: var(--space-3); }
  .badge { width: 2.25rem; height: 2.25rem; border-radius: var(--radius); }
  .badge svg { width: 1.125rem; height: 1.125rem; }
  .actions > * { flex: 1 1 100%; }
}
</style>
