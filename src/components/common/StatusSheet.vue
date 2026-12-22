<template>
  <!-- the statuses this person may put on a schedule (can.statuses): a bottom sheet on phones, a
       centred card from sm up, as AppDialog. Choosing one opens its own confirm (with a message). -->
  <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
    leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
    <div v-if="open" class="fixed inset-0 z-[105] flex items-end justify-center p-4 sm:items-center"
      @keydown.esc="emit('close')">
      <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" @click="emit('close')"></div>

      <div role="dialog" aria-modal="true" :aria-labelledby="titleId"
        class="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10">
        <div class="flex items-center justify-between gap-3">
          <h3 :id="titleId" class="text-base font-semibold text-slate-900 dark:text-white">{{ t('statusSheet.title') }}</h3>
          <span class="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            {{ t('statusSheet.now') }} <StatusBadge :status="current" />
          </span>
        </div>

        <ul class="mt-4 space-y-2">
          <li v-for="(status, index) in choices" :key="status">
            <button :ref="(el) => { if (index === 0) first = el as HTMLButtonElement | null }" type="button"
              @click="emit('choose', status)"
              :class="['flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left ring-1 ring-inset ring-black/5 transition hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:ring-white/10 dark:hover:brightness-125',
                STATUS_STYLE[status]?.badge ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300']">
              <component :is="STATUS_STYLE[status]?.icon" v-if="STATUS_STYLE[status]" class="h-6 w-6 shrink-0" aria-hidden="true" />
              <span class="min-w-0">
                <span class="block text-sm font-semibold">{{ t(`status.${status}`) }}</span>
                <span class="block text-xs opacity-80">{{ describe(status) }}</span>
              </span>
            </button>
          </li>
        </ul>

        <button type="button" @click="emit('close')"
          class="mt-4 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700">
          {{ t('common.cancel') }}
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { t } from '../../i18n'
import { STATUS_STYLE } from '../../utils/statusStyle'
import StatusBadge from './StatusBadge.vue'

/**
 * `reopening`: the owner's own cancelled schedule, so "pending" means putting it back on
 * (ScheduleReopen) rather than undoing a decision.
 */
const props = defineProps<{ open: boolean; current: string; choices: string[]; reopening?: boolean }>()
const emit = defineEmits<{ choose: [status: string]; close: [] }>()

const titleId = 'status-sheet-title'
const first = ref<HTMLButtonElement | null>(null)

/** One line on what choosing it does. */
const describe = (status: string) => (status === 'pending' && props.reopening
  ? t('statusSheet.reopen')
  : t(`statusSheet.to.${status}`))

// the first choice gets the focus, so the keyboard (and Esc) work at once
watch(() => props.open, async (open) => {
  if (open) {
    await nextTick()
    first.value?.focus()
  }
})
</script>
