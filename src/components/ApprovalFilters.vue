<template>
  <!-- the filter button, as the calendar's: a number when types are chosen -->
  <button type="button" @click="openSheet" :aria-label="buttonLabel" :title="buttonLabel"
    :class="['relative inline-flex h-9 w-9 items-center justify-center rounded-lg border sm:h-10 sm:w-10',
      modelValue.length ? 'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-500/40 dark:bg-primary-500/10 dark:text-primary-300'
        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300']">
    <FunnelIcon class="h-5 w-5" />
    <span v-if="modelValue.length" class="absolute -right-1.5 -top-1.5 min-w-[1.125rem] rounded-full bg-primary-600 px-1 text-center text-[10px] font-semibold leading-[1.125rem] text-white">
      {{ modelValue.length }}
    </span>
  </button>

  <Teleport to="body">
    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" @keydown.esc="open = false">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" @click="open = false"></div>

        <!-- a bottom sheet on phones, a centred card from sm up -->
        <section role="dialog" aria-modal="true" aria-labelledby="approval-filters-title"
          class="relative flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10 sm:rounded-2xl">
          <header class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-700">
            <h3 id="approval-filters-title" class="text-base font-semibold text-slate-900 dark:text-white">{{ t('calendarFilters.title') }}</h3>
            <button ref="closeButton" type="button" @click="open = false" :aria-label="t('common.close')"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700">
              <XMarkIcon class="h-5 w-5" />
            </button>
          </header>

          <div class="flex-1 overflow-y-auto px-5 py-4">
            <fieldset v-if="types.length">
              <legend class="text-sm font-medium text-slate-900 dark:text-white">{{ t('calendarFilters.types') }}</legend>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="type in types" :key="type.id" type="button" @click="toggle(type.id)"
                  :aria-pressed="draft.includes(type.id)" :class="chipClass(draft.includes(type.id))">
                  <span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ backgroundColor: type.color || '#94a3b8' }"></span>
                  {{ type.name }}
                </button>
              </div>
            </fieldset>
            <p v-else class="text-sm text-slate-500 dark:text-slate-400">{{ t('approvals.noTypes') }}</p>
          </div>

          <footer class="flex gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-700">
            <button type="button" @click="draft = []" :disabled="!draft.length"
              class="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700">
              {{ t('calendarFilters.clear') }}
            </button>
            <button type="button" @click="apply"
              class="flex-1 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-500">
              {{ draft.length ? t('calendarFilters.applyCount', { count: draft.length }) : t('calendarFilters.apply') }}
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { FunnelIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { t } from '../i18n'

/** The approvals screen's filter: which schedule types (none chosen = every type they manage). */
const props = defineProps<{ modelValue: number[]; types: { id: number; name: string; color: string | null }[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: number[]] }>()

const open = ref(false)
const draft = ref<number[]>([])
const closeButton = ref<HTMLButtonElement | null>(null)

const buttonLabel = computed(() => (props.modelValue.length
  ? t('calendarFilters.buttonCount', { count: props.modelValue.length })
  : t('calendarFilters.title')))

const chipClass = (on: boolean) => ['inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition',
  on ? 'border-primary-500 bg-primary-50 font-medium text-primary-700 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-300'
    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700']

function toggle(id: number) {
  draft.value = draft.value.includes(id) ? draft.value.filter((value) => value !== id) : [...draft.value, id]
}

async function openSheet() {
  draft.value = [...props.modelValue]
  open.value = true
  await nextTick()
  closeButton.value?.focus()
}

function apply() {
  emit('update:modelValue', draft.value)
  open.value = false
}
</script>
