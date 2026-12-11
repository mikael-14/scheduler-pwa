<template>
  <!-- a sign-in not started on this device: name the account and ask before using it -->
  <AuthLayout v-if="account">
    <template #heading>{{ t('auth.confirmAccountTitle') }}</template>
    <div class="space-y-4 rounded-2xl bg-white p-6 shadow-sm dark:bg-slate-900">
      <p class="text-sm text-slate-700 dark:text-slate-200">
        {{ t('auth.confirmAccountBody', { name: account.name, email: account.email }) }}
      </p>
      <p class="text-sm text-amber-700 dark:text-amber-300">{{ t('auth.confirmAccountHint') }}</p>
      <button type="button" :class="primaryButton" :disabled="busy" @click="useAccount">{{ t('auth.confirmAccountContinue') }}</button>
      <button type="button" :class="secondaryButton" :disabled="busy" @click="refuseAccount">{{ t('auth.confirmAccountCancel') }}</button>
    </div>
  </AuthLayout>

  <div v-else class="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
    <div class="text-center">
      <div class="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-600 text-3xl text-white shadow-lg shadow-primary-500/20">
        <div class="h-8 w-8 animate-spin rounded-full border-4 border-white border-t-transparent"></div>
      </div>
      <p class="mt-4 font-semibold text-slate-700 dark:text-slate-300">{{ t('auth.finalizing') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '../i18n'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import axiosInstance from '../config/axios'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { takePendingSocialToken } from '../utils/socialLogin'
import AuthLayout from '../components/AuthLayout.vue'

/**
 * Where Google / Facebook sign-ins land. A sign-in started on this device is handled before the app
 * mounts (main.ts) and never shows this screen for long. One that was not (see utils/socialLogin)
 * waits here: the account it would open is named, and only "Continue" uses it.
 */
const router = useRouter()
const authStore = useAuthStore()
const toast = useToastStore()

const primaryButton = 'flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-500 disabled:opacity-50'
const secondaryButton = 'flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'

const account = ref<{ name: string; email: string } | null>(null)
const busy = ref(false)
let token: string | null = null

/**
 * The waiting token's own calls, with plain fetch: through the app's axios they would carry this
 * device's session, and a refusal (401) would end that session.
 */
function callWithToken(path: string, init: RequestInit = {}) {
  return fetch(`${String(axiosInstance.defaults.baseURL).replace(/\/$/, '')}${path}`, {
    ...init,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
}

function leave() {
  router.replace(authStore.isAuthenticated() ? { name: 'Home' } : { name: 'Login' })
}

async function useAccount() {
  if (!token) return
  busy.value = true
  // it replaces whatever session this device had; a full load starts the app on it
  authStore.clear()
  authStore.setToken(token)
  window.location.replace('/')
}

async function refuseAccount() {
  busy.value = true
  // the token is not wanted here: revoked, so it cannot be used from this device later
  await callWithToken('/auth/logout', { method: 'POST' }).catch(() => undefined)
  token = null
  account.value = null
  leave()
}

onMounted(async () => {
  token = takePendingSocialToken()

  if (!token) {
    // landed here directly (or reloaded): carry on
    setTimeout(leave, 1000)
    return
  }

  try {
    const response = await callWithToken('/user')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    const user = data.user ?? data
    account.value = { name: String(user.name ?? ''), email: String(user.email ?? '') }
  } catch (error) {
    console.warn('Could not read the account of this sign-in.', error)
    token = null
    toast.addToast(t('auth.authFailed'), 'error')
    leave()
  }
})
</script>
