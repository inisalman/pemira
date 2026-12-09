<script setup lang="ts">
definePageMeta({ layout: 'default' })
const route = useRoute()
const session = useSession()
const { request } = useApi()
const identifier = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const notice = computed(() => ({
  expired: 'Sesi panitia berakhir. Masuk kembali untuk melanjutkan.',
  password: 'Password berhasil diganti. Masuk dengan password baru.',
}[String(route.query.reason)] ?? ''))
async function login() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try {
    await request('/api/v1/auth/login', { loginKind: 'ADMIN', identifier: identifier.value.trim(), password: password.value })
    const user = await session.refresh()
    if (user?.loginKind === 'ADMIN') await navigateTo('/admin')
    else error.value = 'Akun tidak memiliki akses panitia.'
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { busy.value = false }
}
</script>

<template>
  <AccountFormPanel
    context="Akses panitia"
    title="Masuk ke panel panitia"
    description="Gunakan akun admin yang diberikan untuk mengelola periode pemilihan."
  >
    <AppAlert v-if="notice" kind="info" :message="notice" />
    <AppAlert v-if="error" kind="error" :message="error" />
    <form @submit.prevent="login">
      <fieldset class="form-fields" :disabled="busy">
        <AppInput v-model="identifier" label="ID akun panitia" required autocomplete="username" />
        <AppInput v-model="password" label="Password" type="password" required autocomplete="current-password" />
        <AppButton type="submit" block :loading="busy">{{ busy ? 'Memeriksa akun…' : 'Masuk ke panel panitia' }}</AppButton>
      </fieldset>
    </form>
    <template #footer>
      <NuxtLink to="/login">Masuk sebagai pemilih</NuxtLink>
    </template>
  </AccountFormPanel>
</template>
