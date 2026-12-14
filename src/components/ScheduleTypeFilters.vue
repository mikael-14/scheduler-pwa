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
        <section role="dialog" aria-modal="true" aria-labelledby="type-filters-title"
          class="relative flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10 sm:rounded-2xl">
          <header class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-700">
            <h3 id="type-filters-title" class="text-base font-semibold text-slate-900 dark:text-white">{{ t('calendarFilters.title') }}</h3>
            <button ref="closeButton" type="button" @click="open = false" :aria-label="t('common.close')"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700">
              <XMarkIcon class="h-5 w-5" />
            </button>
          </header>

          <div class="flex-1 space-y-6 overflow-y-auto px-5 py-4">
            <div class="relative">
              <MagnifyingGlassIcon class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input v-model="draft.search" type="search" maxlength="100" :aria-label="t('scheduleTypes.search')" :placeholder="t('scheduleTypes.search')"
                @keydown.enter.prevent="apply"
                class="w-full rounded-lg border-slate-300 bg-white py-2 pl-10 pr-3 text-sm shadow-sm focus:border-primary-500 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
            </div>

            <!-- only the types the signed-in user manages -->
            <label v-if="canFilterMine" class="flex cursor-pointer items-center justify-between gap-4">
              <span class="block text-sm font-medium text-slate-900 dark:text-white">{{ t('scheduleTypes.onlyManagedByMe') }}</span>
              <input v-model="draft.mine" type="checkbox" class="peer sr-only" />
              <span class="relative h-6 w-11 shrink-0 rounded-full bg-slate-200 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-primary-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500 dark:bg-slate-600"></span>
            </label>

            <fieldset>
              <legend :class="legendClass">{{ t('scheduleTypes.filterPeriod') }}</legend>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ t('scheduleTypes.filterPeriodHelp') }}</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="choice in periods" :key="choice" type="button" @click="draft.period = choice"
                  :aria-pressed="draft.period === choice" :class="chipClass(draft.period === choice)">
                  {{ t(`scheduleTypes.period_${choice}`) }}
                </button>
              </div>
            </fieldset>

            <fieldset>
              <legend :class="legendClass">{{ t('scheduleTypes.status') }}</legend>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="choice in statuses" :key="choice" type="button" @click="draft.status = choice"
                  :aria-pressed="draft.status === choice" :class="chipClass(draft.status === choice)">
                  {{ t(`scheduleTypes.status_${choice}`) }}
                </button>
              </div>
            </fieldset>
          </div>

          <footer class="flex gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-700">
            <button type="button" @click="draft = defaultTypeFilters()" :disabled="!draftCount"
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
/** Which types the list shows. By default: the ones still going (not ended), active or not. */
export interface TypeFilters {
  /** part of the name or description */
  search: string;
  /** current: not ended · ended: end date or last slot passed · all */
  period: 'current' | 'ended' | 'all';
  status: 'all' | 'active' | 'inactive';
  mine: boolean;
}

export const defaultTypeFilters = (): TypeFilters => ({ search: '', period: 'current', status: 'all', mine: false })

/** Filters changed from the default. */
export const typeFilterCount = (filters: TypeFilters) =>
  Number(filters.search.trim() !== '') + Number(filters.period !== 'current') + Number(filters.status !== 'all') + Number(filters.mine)
</script>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { FunnelIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { t } from '../i18n'

/** The schedule types list's filter button and its sheet. Changes count only once applied. */
const props = defineProps<{ modelValue: TypeFilters; canFilterMine: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: TypeFilters] }>()

const periods = ['current', 'ended', 'all'] as const
const statuses = ['all', 'active', 'inactive'] as const

const open = ref(false)
const draft = ref<TypeFilters>(defaultTypeFilters())
const closeButton = ref<HTMLButtonElement | null>(null)

const count = computed(() => typeFilterCount(props.modelValue))
const draftCount = computed(() => typeFilterCount(draft.value))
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
