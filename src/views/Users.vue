<template>
  <div class="mx-auto max-w-3xl space-y-4 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold">{{ t('users.title') }}</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400">{{ t('users.subtitle') }}</p>
      </div>
      <button type="button" @click="load" :disabled="loading"
        class="shrink-0 text-sm font-medium text-primary-600 hover:text-primary-500 disabled:opacity-50 dark:text-primary-400">
        {{ t('approvals.refresh') }}
      </button>
    </div>

    <div class="flex flex-col gap-3 sm:flex-row">
      <div class="relative min-w-0 flex-1">
        <MagnifyingGlassIcon class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input v-model="search" type="search" maxlength="100" :aria-label="t('users.search')" :placeholder="t('users.search')"
          class="w-full rounded-lg border-slate-300 bg-white py-2 pl-10 pr-3 text-sm shadow-sm focus:border-primary-500 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
      </div>
      <select v-model="role" :aria-label="t('users.type')"
        class="rounded-lg border-slate-300 bg-white py-2 pl-3 pr-9 text-sm shadow-sm focus:border-primary-500 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
        <option value="">{{ t('users.allTypes') }}</option>
        <option v-for="type in types" :key="type.id" :value="String(type.id)">{{ type.name }}</option>
        <option value="none">{{ t('users.noType') }}</option>
      </select>
    </div>

    <div class="flex flex-wrap gap-2" role="group" :aria-label="t('users.status')">
      <button v-for="choice in STATUSES" :key="choice" type="button" @click="status = choice" :aria-pressed="status === choice"
        :class="['inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition',
          status === choice ? 'border-primary-500 bg-primary-50 font-medium text-primary-700 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-300'
            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700']">
        {{ t(`users.filter_${choice || 'all'}`) }}
        <span v-if="choice === 'pending' && pending" class="rounded-full bg-danger-500 px-1.5 text-xs font-semibold leading-5 text-white">{{ pending }}</span>
      </button>
    </div>

    <p v-if="loading && !users.length" class="text-sm text-slate-500">{{ t('approvals.loading') }}</p>
    <p v-else-if="error" class="text-sm text-danger-600">{{ error }}</p>
    <p v-else-if="!users.length"
      class="page-card border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 sm:p-8 dark:border-slate-700">
      {{ status === 'pending' && !search && !role ? t('users.nonePending') : t('users.noneMatch') }}
      <button v-if="filtered" type="button" @click="clear"
        class="mt-2 block w-full font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400">
        {{ t('calendarFilters.clear') }}
      </button>
    </p>

    <template v-if="users.length">
      <ul :class="['page-card divide-y divide-slate-100 overflow-hidden border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900', loading ? 'opacity-60' : '']">
        <li v-for="user in users" :key="user.id">
          <router-link :to="{ name: 'UserDetail', params: { id: user.id } }"
            class="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800">
            <UserAvatar :name="user.name" :src="user.avatar_url" size="h-10 w-10" />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-semibold text-slate-900 dark:text-white">{{ user.name }}</span>
              <span class="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
                <span class="truncate">{{ user.email }}</span>
                <ExclamationTriangleIcon v-if="!user.email_verified" class="h-4 w-4 shrink-0 text-amber-500" role="img"
                  :aria-label="t('users.emailUnverified')" :title="t('users.emailUnverified')" />
              </span>
              <span class="mt-1 flex flex-wrap items-center gap-1.5">
                <AccountStatusBadge :status="user.status" />
                <span v-for="type in user.volunteer_types" :key="type.id"
                  class="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">{{ type.name }}</span>
              </span>
            </span>
            <ChevronRightIcon class="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          </router-link>
        </li>
      </ul>

      <div class="flex flex-col items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <span>{{ t('users.shown', { shown: users.length, total }) }}</span>
        <button v-if="nextPage" type="button" @click="loadMore" :disabled="loadingMore || loading"
          class="w-full rounded-xl border border-slate-200 px-4 py-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:w-auto sm:py-2 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
          {{ loadingMore ? t('approvals.loading') : t('users.loadMore') }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDebounceFn } from '@vueuse/core'
import { ChevronRightIcon, ExclamationTriangleIcon, MagnifyingGlassIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import AccountStatusBadge from '../components/common/AccountStatusBadge.vue'
import UserAvatar from '../components/common/UserAvatar.vue'
import { usersApi, type AccountStatus, type UserAccount, type VolunteerType } from '../api/users'
import { useToastStore } from '../stores/toast'
import { apiErrorMessage } from '../utils/apiError'

/** Everyone's accounts (view_any_user): search, filter, and open one to approve or reject it. */
const STATUSES = ['', 'pending', 'approved', 'rejected', 'inactive'] as const

const route = useRoute()
const router = useRouter()
const toast = useToastStore()

// the filters live in the address, so coming back from a person finds the same list
const fromQuery = (name: string) => (typeof route.query[name] === 'string' ? (route.query[name] as string) : '')
const search = ref(fromQuery('search'))
const role = ref(fromQuery('role'))
const status = ref<AccountStatus | ''>(STATUSES.find((choice) => choice === fromQuery('status')) ?? '')
const filtered = computed(() => !!(search.value || role.value || status.value))

const users = ref<UserAccount[]>([])
const types = ref<VolunteerType[]>([])
const total = ref(0)
const pending = ref(0)
const nextPage = ref<number | null>(null)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref<string | null>(null)
// a newer search makes the answers of older ones stale
let generation = 0

const options = () => ({ search: search.value.trim(), status: status.value, role: role.value })

const load = async () => {
  const current = ++generation
  loading.value = true
  error.value = null
  try {
    const page = await usersApi.list(options())
    if (current !== generation) return
    users.value = page.data
    types.value = page.volunteer_types
    total.value = page.total
    pending.value = page.pending
    nextPage.value = page.next_page
  } catch (e) {
    if (current !== generation) return
    users.value = []
    error.value = apiErrorMessage(e, t('users.loadFailed'))
  } finally {
    if (current === generation) loading.value = false
  }
}

const loadMore = async () => {
  if (!nextPage.value || loadingMore.value) return
  const current = generation
  loadingMore.value = true
  try {
    const page = await usersApi.list({ ...options(), page: nextPage.value })
    if (current !== generation) return
    // someone decided meanwhile moves the pages: no doubles
    const known = new Set(users.value.map((user) => user.id))
    users.value.push(...page.data.filter((user) => !known.has(user.id)))
    total.value = page.total
    nextPage.value = page.next_page
  } catch (e) {
    if (current === generation) toast.error(apiErrorMessage(e, t('users.loadFailed')))
  } finally {
    loadingMore.value = false
  }
}

const clear = () => {
  search.value = ''
  role.value = ''
  status.value = ''
}

const apply = () => {
  // left for another page while the search was waiting
  if (route.name !== 'Users') return
  const { search: text, status: state, role: type } = options()
  router.replace({ query: { ...(text && { search: text }), ...(state && { status: state }), ...(type && { role: type }) } })
  load()
}
watch(search, useDebounceFn(apply, 300))
watch([status, role], apply)

onMounted(load)
</script>
