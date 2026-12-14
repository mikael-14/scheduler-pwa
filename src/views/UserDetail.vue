<template>
  <div class="mx-auto max-w-2xl space-y-4 sm:p-6">
    <button type="button" @click="goBack"
      class="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
      <ChevronLeftIcon class="h-4 w-4" /> {{ t('schedule.back') }}
    </button>

    <OfflineNotice />

    <p v-if="loading && !user" class="text-sm text-slate-500">{{ t('approvals.loading') }}</p>
    <p v-else-if="error" class="page-card border-danger-200 bg-danger-50 p-4 text-sm text-danger-700 dark:border-danger-500/30 dark:bg-danger-500/10 dark:text-danger-300">
      {{ error }}
    </p>

    <article v-else-if="user" class="page-card space-y-6 border-slate-200 bg-white px-4 py-6 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <header class="flex items-center gap-4">
        <UserAvatar :name="user.name" :src="user.avatar_url" size="h-16 w-16" />
        <div class="min-w-0 flex-1 space-y-1">
          <h1 class="break-words text-xl font-bold text-slate-900 dark:text-white">{{ user.name }}</h1>
          <p class="break-all text-sm text-slate-600 dark:text-slate-300">{{ user.email }}</p>
          <AccountStatusBadge :status="user.status" />
        </div>
      </header>

      <!-- an unconfirmed email may not belong to whoever registered it -->
      <p v-if="!user.email_verified" class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {{ t('users.emailUnverifiedHelp') }}
      </p>

      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <template v-for="row in rows" :key="row.label">
          <dt class="text-slate-500 dark:text-slate-400">{{ row.label }}</dt>
          <dd class="break-words text-slate-900 dark:text-slate-100">{{ row.value }}</dd>
        </template>
      </dl>

      <fieldset v-if="user.can.approve || user.can.change_type" :disabled="busy || offline" class="min-w-0 disabled:opacity-60">
        <legend class="text-sm font-semibold text-slate-900 dark:text-white">{{ t('users.type') }}</legend>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {{ user.can.approve ? t('users.chooseTypeHelp') : t('users.changeTypeHelp') }}
        </p>
        <div class="mt-3 space-y-2">
          <label v-for="type in user.type_options" :key="type.id"
            :class="['flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition',
              chosen === type.id ? 'border-primary-500 bg-primary-50 font-medium text-primary-700 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-300'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800']">
            <input v-model="chosen" type="radio" name="volunteer-type" :value="type.id" class="border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-500 dark:[&:not(:checked)]:bg-slate-900" />
            {{ type.name }}
          </label>
        </div>
      </fieldset>
      <p v-else-if="user.can.reject" class="text-sm text-slate-500 dark:text-slate-400">{{ t('users.noTypesToGive') }}</p>

      <div v-if="user.can.reject" class="flex gap-3">
        <button type="button" @click="reject" :disabled="busy || offline"
          :class="[BUTTON, ACTION_BUTTON.reject]">
          <XCircleIcon class="h-5 w-5" aria-hidden="true" /> {{ t('approvals.reject') }}
        </button>
        <button v-if="user.can.approve" type="button" @click="approve" :disabled="busy || offline || !chosen"
          :class="[BUTTON, ACTION_BUTTON.approve]">
          <CheckCircleIcon class="h-5 w-5" aria-hidden="true" /> {{ t('approvals.approve') }}
        </button>
      </div>
      <button v-else-if="user.can.change_type" type="button" @click="changeType" :disabled="busy || offline || !chosen || unchanged"
        :class="[BUTTON, 'w-full bg-primary-600 text-white shadow-sm hover:bg-primary-500']">
        {{ t('users.saveType') }}
      </button>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CheckCircleIcon, ChevronLeftIcon, ExclamationTriangleIcon, XCircleIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import AccountStatusBadge from '../components/common/AccountStatusBadge.vue'
import OfflineNotice from '../components/common/OfflineNotice.vue'
import UserAvatar from '../components/common/UserAvatar.vue'
import { usersApi, type UserAccountDetail } from '../api/users'
import { useBadgesStore } from '../stores/badges'
import { useConnectionStore } from '../stores/connection'
import { useDialogStore } from '../stores/dialog'
import { useToastStore } from '../stores/toast'
import { apiErrorMessage, isNetworkError } from '../utils/apiError'
import { formatServerDateTime } from '../utils/datetime'
import { ACTION_BUTTON } from '../utils/statusStyle'

/** Someone's account: approve it with a volunteer type, reject it, or change the type later. */
const BUTTON = 'inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50'
const PROVIDERS: Record<string, string> = { google: 'Google', facebook: 'Facebook' }

const route = useRoute()
const router = useRouter()
const badges = useBadgesStore()
const connection = useConnectionStore()
const dialog = useDialogStore()
const toast = useToastStore()

const user = ref<UserAccountDetail | null>(null)
const chosen = ref<number | null>(null)
const loading = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

// changes need the server
const offline = computed(() => connection.status === 'offline')
// someone with two types (from before they were exclusive) saves one to sort it out
const unchanged = computed(() => user.value?.volunteer_types.length === 1 && user.value.volunteer_types[0].id === chosen.value)

const when = (value: string) => formatServerDateTime(value, { dateStyle: 'medium', timeStyle: 'short' })
const rows = computed(() => {
  if (!user.value) return []
  const { volunteer_types, other_roles, providers, created_at, approved_at, can } = user.value
  // one type and the choice below: it is ticked there already
  const shownBelow = (can.approve || can.change_type) && volunteer_types.length < 2
  return [
    ...(shownBelow ? [] : [{ label: t('users.type'), value: volunteer_types.map((type) => type.name).join(', ') || t('users.noType') }]),
    ...(other_roles.length ? [{ label: t('users.otherRoles'), value: other_roles.join(', ') }] : []),
    { label: t('users.signIn'), value: providers.map((provider) => PROVIDERS[provider] ?? provider).join(', ') || t('users.signInPassword') },
    { label: t('users.createdAt'), value: when(created_at) },
    ...(approved_at ? [{ label: t('users.approvedAt'), value: when(approved_at) }] : []),
  ]
})

const show = (account: UserAccountDetail) => {
  user.value = account
  const current = account.volunteer_types.find((type) => account.type_options.some((option) => option.id === type.id))
  chosen.value = account.volunteer_types.length === 1 ? current?.id ?? null : null
}

const load = async () => {
  const id = String(route.params.id)
  loading.value = true
  error.value = null
  try {
    const account = await usersApi.get(id)
    if (id === route.params.id) show(account)
  } catch (e: any) {
    if (id !== route.params.id) return
    user.value = null
    error.value = e?.response?.status === 404 ? t('users.notFound') : apiErrorMessage(e, t('users.loadFailed'))
  } finally {
    loading.value = false
  }
}
// a notification can open another person while one is on screen
watch(() => route.params.id, (id) => {
  if (route.name !== 'UserDetail' || !id) return
  user.value = null
  load()
}, { immediate: true })

/** Sends a decision and shows the account as it is now; refused (e.g. decided by someone else): reloads it. */
const save = async (request: () => Promise<UserAccountDetail>, done: string): Promise<void> => {
  busy.value = true
  try {
    show(await request())
    toast.success(done)
    badges.refresh()
  } catch (e) {
    toast.error(apiErrorMessage(e, t('users.saveFailed')))
    if (isNetworkError(e)) throw e
    await load()
    badges.refresh()
  } finally {
    busy.value = false
  }
}

const approve = () => save(() => usersApi.approve(user.value!.id, chosen.value!), t('users.approved')).catch(() => { /* told already */ })
const changeType = () => save(() => usersApi.changeType(user.value!.id, chosen.value!), t('users.typeChanged')).catch(() => { /* told already */ })
const reject = () => {
  const { id, name } = user.value!
  return dialog.confirm({
    title: t('users.rejectTitle', { name }),
    message: t('users.rejectBody'),
    tone: 'danger',
    confirmLabel: t('approvals.reject'),
    // no connection: the dialog stays open to retry
    onConfirm: () => save(() => usersApi.reject(id), t('users.rejected')),
  })
}

// opened from a push there is no page of the app to go back to
const goBack = () => (window.history.state?.back ? router.back() : router.push({ name: 'Users' }))
</script>
