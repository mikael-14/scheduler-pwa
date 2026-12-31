<template>
  <Teleport to="body">
    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
      <div v-if="pin" class="fixed inset-0 z-[105] flex items-end justify-center p-4 sm:items-center" @keydown.esc="close">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" @click="close"></div>

        <!-- a bottom sheet on phones, a centred card from sm up -->
        <form role="dialog" aria-modal="true" :aria-labelledby="titleId" @submit.prevent="save(until)"
          class="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10">
          <div class="flex items-start gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-500/15">
              <CalendarDaysIcon class="h-5 w-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            </div>
            <div class="min-w-0 flex-1">
              <h3 :id="titleId" class="text-base font-semibold text-slate-900 dark:text-white">{{ t('pins.untilTitle') }}</h3>
              <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ t('pins.untilHelp') }}</p>
            </div>
          </div>

          <!-- the usual answers in one tap -->
          <div class="mt-5 flex flex-wrap gap-2">
            <button v-for="choice in choices" :key="choice.day" type="button" @click="save(choice.day)" :disabled="busy"
              :class="['rounded-full border px-3 py-1.5 text-sm font-medium disabled:opacity-60',
                until === choice.day
                  ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700']">
              {{ choice.label }}
            </button>
          </div>

          <label class="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {{ t('pins.untilDate') }}
            <input v-model="until" type="date" required :min="minDay" :max="maxDay" :disabled="busy"
              class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white" />
            <span class="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">{{ t('pins.untilMax', { days: maxDays }) }}</span>
          </label>

          <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" @click="close" :disabled="busy"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700">
              {{ t('common.cancel') }}
            </button>
            <button type="submit" :disabled="busy || !until"
              class="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-500 disabled:opacity-60">
              <ArrowPathIcon v-if="busy" class="h-4 w-4 animate-spin" aria-hidden="true" />
              {{ t('pins.save') }}
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowPathIcon, CalendarDaysIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import { boardApi } from '../api/board'
import type { ScheduleMessage } from '../api/schedules'
import { apiErrorMessage } from '../utils/apiError'
import { addDays, boardDayLabel, nextSunday } from '../utils/boardDays'
import { useToastStore } from '../stores/toast'

/**
 * "Pin until…": how long a pin stays on top, from its day (at least until today, at most
 * `maxDays` days in all). People confirmed for the days it now covers are told, once (the API).
 */
const props = defineProps<{ pin: ScheduleMessage | null; typeId: number; today: string; maxDays: number }>()
const emit = defineEmits<{ close: []; saved: [pin: ScheduleMessage] }>()

const toast = useToastStore()
const titleId = `pin-until-${Math.random().toString(36).slice(2, 8)}`
const until = ref('')
const busy = ref(false)

const day = computed(() => props.pin?.date ?? props.today)
const minDay = computed(() => (day.value > props.today ? day.value : props.today))
const maxDay = computed(() => addDays(day.value, props.maxDays - 1))

/** Its day only (while it is still to come), the day after, the coming Sunday. */
const choices = computed(() => {
  const list: { day: string; label: string }[] = []
  const add = (value: string, label: string) => {
    if (value >= minDay.value && value <= maxDay.value && !list.some(c => c.day === value)) list.push({ day: value, label })
  }
  add(day.value, t('pins.onlyThatDay'))
  add(addDays(day.value, 1), t('pins.dayAfter', { date: boardDayLabel(addDays(day.value, 1)) }))
  add(nextSunday(addDays(day.value, 1)), t('pins.untilSunday', { date: boardDayLabel(nextSunday(addDays(day.value, 1))) }))
  return list
})

watch(() => props.pin, (pin) => {
  until.value = pin?.pinned_until && pin.pinned_until >= minDay.value ? pin.pinned_until : minDay.value
})

const close = () => {
  if (!busy.value) emit('close')
}

const save = async (value: string) => {
  if (!props.pin || !value || busy.value) return
  busy.value = true
  try {
    const saved = await boardApi.pin(props.typeId, props.pin.date!, props.pin.id, value)
    toast.success(t('pins.pinned'))
    emit('saved', saved)
  } catch (e) {
    toast.error(apiErrorMessage(e, t('pins.saveFailed')))
  } finally {
    busy.value = false
  }
}
</script>
