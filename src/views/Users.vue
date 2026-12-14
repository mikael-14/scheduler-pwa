<template>
  <div class="mx-auto max-w-3xl space-y-4 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold">{{ t('users.title') }}</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400">{{ t('users.subtitle') }}</p>
      </div>
      <div class="flex shrink-0 items-center gap-3">
        <button type="button" @click="load" :disabled="loading"
          class="text-sm font-medium text-primary-600 hover:text-primary-500 disabled:opacity-50 dark:text-primary-400">
          {{ t('approvals.refresh') }}
        </button>
        <UserFilters v-model="filters" :types="types" :pending="pending" />
      </div>
    </div>

    <p v-if="loading && !users.length" class="text-sm text-slate-500">{{ t('approvals.loading') }}</p>
    <p v-else-if="error" class="text-sm text-danger-600">{{ error }}</p>
    <p v-else-if="!users.length"
      class="page-card border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 sm:p-8 dark:border-slate-700">
      {{ filters.status === 'pending' && !filters.search && !filters.role ? t('users.nonePending') : t('users.noneMatch') }}
      <button v-if="filtered" type="button" @click="filters = defaultUserFilters()"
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
import { ChevronRightIcon, ExclamationTriangleIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import AccountStatusBadge from '../components/common/AccountStatusBadge.vue'
import UserFilters, { defaultUserFilters, USER_STATUSES, userFilterCount, type UserFilters as Filters } from '../components/UserFilters.vue'
import UserAvatar from '../components/common/UserAvatar.vue'
import { usersApi, type UserAccount, type VolunteerType } from '../api/users'
import { useToastStore } from '../stores/toast'
import { apiErrorMessage } from '../utils/apiError'

/** Everyone's accounts (view_any_user): search, filter, and open one to approve or reject it. */
const route = useRoute()
const router = useRouter()
const toast = useToastStore()

// the filters live in the address, so coming back from a person finds the same list
const fromQuery = (name: string) => (typeof route.query[name] === 'string' ? (route.query[name] as string) : '')
const filters = ref<Filters>({
  search: fromQuery('search'),
  status: USER_STATUSES.find((choice) => choice === fromQuery('status')) ?? '',
  role: fromQuery('role'),
})
const filtered = computed(() => userFilterCount(filters.value) > 0)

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

const load = async () => {
  const current = ++generation
  loading.value = true
  error.value = null
  try {
    const page = await usersApi.list(filters.value)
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
    const page = await usersApi.list({ ...filters.value, page: nextPage.value })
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

const apply = () => {
  const { search: text, status: state, role: type } = filters.value
  router.replace({ query: { ...(text && { search: text }), ...(state && { status: state }), ...(type && { role: type }) } })
  load()
}
watch(filters, apply)

onMounted(load)
</script>
