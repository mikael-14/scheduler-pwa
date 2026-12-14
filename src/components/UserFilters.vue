<template>
  <!-- the filter button (as the calendar's): a number for each filter that is on -->
  <button type="button" @click="openSheet" :aria-label="buttonLabel" :title="buttonLabel"
    :class="['relative inline-flex h-9 w-9 items-center justify-center rounded-lg border sm:h-10 sm:w-10',
      count ? 'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-500/40 dark:bg-primary-500/10 dark:text-primary-300'
        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300']">
    <FunnelIcon class="h-5 w-5" />
    <span v-if="count" class="absolute -right-1.5 -top-1.5 min-w-[1.125rem] rounded-full bg-primary-600 px-1 text-center text-[10px] font-semibold leading-[1.125rem] text-white">
      {{ count }}
    </span>
  </button>

  <Teleport to="body">
    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" @keydown.esc="open = false">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" @click="open = false"></div>

        <!-- a bottom sheet on phones, a centred card from sm up -->
        <section role="dialog" aria-modal="true" aria-labelledby="user-filters-title"
          class="relative flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10 sm:rounded-2xl">
          <header class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-700">
            <h3 id="user-filters-title" class="text-base font-semibold text-slate-900 dark:text-white">{{ t('calendarFilters.title') }}</h3>
            <button ref="closeButton" type="button" @click="open = false" :aria-label="t('common.close')"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700">
              <XMarkIcon class="h-5 w-5" />
            </button>
          </header>

          <div class="flex-1 space-y-6 overflow-y-auto px-5 py-4">
            <div class="relative">
              <MagnifyingGlassIcon class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input v-model="draft.search" type="search" maxlength="100" :aria-label="t('users.search')" :placeholder="t('users.search')"
                @keydown.enter.prevent="apply"
                class="w-full rounded-lg border-slate-300 bg-white py-2 pl-10 pr-3 text-sm shadow-sm focus:border-primary-500 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
            </div>

            <fieldset>
              <legend :class="legendClass">{{ t('users.status') }}</legend>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="choice in USER_STATUSES" :key="choice" type="button" @click="draft.status = choice"
                  :aria-pressed="draft.status === choice" :class="chipClass(draft.status === choice)">
                  {{ t(`users.filter_${choice || 'all'}`) }}
                  <span v-if="choice === 'pending' && pending" class="rounded-full bg-danger-500 px-1.5 text-xs font-semibold leading-5 text-white">{{ pending }}</span>
                </button>
              </div>
            </fieldset>

            <fieldset>
              <legend :class="legendClass">{{ t('users.type') }}</legend>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="choice in roles" :key="choice.value" type="button" @click="draft.role = choice.value"
                  :aria-pressed="draft.role === choice.value" :class="chipClass(draft.role === choice.value)">
                  {{ choice.label }}
                </button>
              </div>
            </fieldset>
          </div>

          <footer class="flex gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-700">
            <button type="button" @click="draft = defaultUserFilters()" :disabled="!draftCount"
              class="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700">
              {{ t('calendarFilters.clear') }}
            </button>
            <button type="button" @click="apply"
              class="flex-1 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500">
              {{ draftCount ? t('calendarFilters.applyCount', { count: draftCount }) : t('calendarFilters.apply') }}
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script lang="ts">
import type { AccountStatus } from '../api/users'

/** Which accounts the list shows ('' = all of them). */
export interface UserFilters {
  /** part of the name or email */
  search: string;
  status: AccountStatus | '';
  /** a volunteer type's id, or 'none' for people without one */
  role: string;
}

export const USER_STATUSES = ['', 'pending', 'approved', 'rejected', 'inactive'] as const

export const defaultUserFilters = (): UserFilters => ({ search: '', status: '', role: '' })

/** Filters changed from the default. */
export const userFilterCount = (filters: UserFilters) =>
  Number(filters.search.trim() !== '') + Number(filters.status !== '') + Number(filters.role !== '')
</script>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { FunnelIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { t } from '../i18n'
import type { VolunteerType } from '../api/users'

/** The users list's filter button and its sheet. Changes count only once applied. */
const props = defineProps<{ modelValue: UserFilters; types: VolunteerType[]; pending: number }>()
const emit = defineEmits<{ 'update:modelValue': [value: UserFilters] }>()

const roles = computed(() => [
  { value: '', label: t('users.allTypes') },
  ...props.types.map((type) => ({ value: String(type.id), label: type.name })),
  { value: 'none', label: t('users.noType') },
])

const open = ref(false)
const draft = ref<UserFilters>(defaultUserFilters())
const closeButton = ref<HTMLButtonElement | null>(null)

const count = computed(() => userFilterCount(props.modelValue))
const draftCount = computed(() => userFilterCount(draft.value))
const buttonLabel = computed(() => (count.value ? t('calendarFilters.buttonCount', { count: count.value }) : t('calendarFilters.title')))

const legendClass = 'text-sm font-medium text-slate-900 dark:text-white'
const chipClass = (on: boolean) => ['inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition',
  on ? 'border-primary-500 bg-primary-50 font-medium text-primary-700 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-300'
    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700']

async function openSheet() {
  draft.value = { ...props.modelValue }
  open.value = true
  await nextTick()
  closeButton.value?.focus()
}

function apply() {
  emit('update:modelValue', { ...draft.value, search: draft.value.search.trim() })
  open.value = false
}
</script>
