<script setup lang="ts">
const { request } = useApi()
const session = useSession()
const currentPassword = ref('')
const newPassword = ref('')
const confirmation = ref('')
const busy = ref(false)
const error = ref('')
async function save() {
  error.value = ''
  if (newPassword.value.length < 8) { error.value = 'Password baru minimal 8 karakter.'; return }
  if (newPassword.value !== confirmation.value) { error.value = 'Konfirmasi password belum sama.'; return }
  busy.value = true
  try {
    const isAdmin = session.user.value?.loginKind === 'ADMIN'
    await request('/api/v1/auth/change-password', { currentPassword: currentPassword.value, newPassword: newPassword.value })
    session.user.value = null
    currentPassword.value = newPassword.value = confirmation.value = ''
    await navigateTo(isAdmin ? '/admin/login?reason=password' : '/login?reason=password')
  } catch (cause) { error.value = apiErrorMessage(cause) }
  finally { busy.value = false }
}
</script>

<template>
  <AccountFormPanel
    context="Keamanan akun"
    title="Ganti password"
    description="Setelah password diganti, semua sesi akan berakhir. Hak pilih dan suara yang sudah masuk tetap tersimpan."
  >
    <AppAlert v-if="error" kind="error" :message="error" />
    <form @submit.prevent="save">
      <fieldset class="form-fields" :disabled="busy">
        <AppInput v-model="currentPassword" label="Password saat ini" type="password" autocomplete="current-password" required />
        <AppInput v-model="newPassword" label="Password baru" type="password" autocomplete="new-password" hint="Minimal 8 karakter." required />
        <AppInput v-model="confirmation" label="Ulangi password baru" type="password" autocomplete="new-password" required />
        <AppButton type="submit" block :loading="busy">Simpan password</AppButton>
      </fieldset>
    </form>
  </AccountFormPanel>
</template>
