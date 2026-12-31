<template>
  <!-- the pins on top of this day: a pin stays, a message scrolls away -->
  <section v-if="pins.length" :aria-label="t('pins.title', { type: typeName, date: dateLabel })"
    class="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
    <h3 class="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
      <MegaphoneIcon class="h-4 w-4" aria-hidden="true" />
      {{ t('pins.title', { type: typeName, date: dateLabel }) }}
    </h3>

    <ul class="mt-2 space-y-2">
      <li v-for="pin in pins" :key="pin.id"
        class="rounded-lg bg-white/70 px-3 py-2 text-sm text-slate-900 dark:bg-slate-900/40 dark:text-slate-100">
        <!-- read ("Got it"): one line, tap to see it whole -->
        <button v-if="pin.seen && !expanded.has(pin.id)" type="button" @click="expanded.add(pin.id)"
          class="flex w-full items-center gap-2 text-left">
          <CheckCircleIcon class="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" :aria-label="t('pins.seen')" />
          <span class="min-w-0 flex-1 truncate">{{ plainMentions(pin.body ?? '') }}</span>
        </button>
        <template v-else>
          <MessageText :body="pin.body" />
          <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>{{ pin.user?.name ?? t('messages.unknownAuthor') }} · {{ daysLabel(pin) }}<template v-if="pin.edited"> · {{ t('messages.edited') }}</template></span>
            <span v-if="pin.seen_by?.length" class="inline-flex items-center gap-1">
              <CheckIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('pins.seenBy', { names: pin.seen_by.map(p => p.name).join(', ') }) }}
            </span>
          </p>
          <div v-if="online" class="mt-2 flex flex-wrap items-center gap-1.5">
            <button v-if="!pin.seen" type="button" @click="gotIt(pin)" :disabled="busy === pin.id"
              class="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-60">
              <CheckIcon class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t('pins.gotIt') }}
            </button>
            <!-- its author or staff: for more days, or no longer on top -->
            <template v-if="pin.can.pin">
              <button type="button" @click="untilFor = pin" :disabled="busy === pin.id"
                class="inline-flex items-center gap-1 rounded-full border border-amber-300 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10">
                <CalendarDaysIcon class="h-3.5 w-3.5" aria-hidden="true" />
                {{ t('pins.pinUntil') }}
              </button>
              <button type="button" @click="unpin(pin)" :disabled="busy === pin.id"
                class="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">
                <XMarkIcon class="h-3.5 w-3.5" aria-hidden="true" />
                {{ t('pins.unpin') }}
              </button>
            </template>
            <button v-if="pin.seen" type="button" @click="expanded.delete(pin.id)"
              class="ml-auto text-xs font-medium text-amber-800 underline dark:text-amber-300">{{ t('pins.collapse') }}</button>
          </div>
        </template>
      </li>
    </ul>

    <PinUntilDialog :pin="untilFor" :type-id="typeId" :today="today" :max-days="maxDays"
      @close="untilFor = null" @saved="saved" />
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { CalendarDaysIcon, CheckCircleIcon, CheckIcon, MegaphoneIcon, XMarkIcon } from '@heroicons/vue/20/solid'
import { t } from '../i18n'
import { boardApi } from '../api/board'
import type { ScheduleMessage } from '../api/schedules'
import { apiErrorMessage } from '../utils/apiError'
import { plainMentions } from '../utils/mentions'
import { boardDayLabel } from '../utils/boardDays'
import { useToastStore } from '../stores/toast'
import MessageText from './common/MessageText.vue'
import PinUntilDialog from './PinUntilDialog.vue'

const props = defineProps<{
  pins: ScheduleMessage[]
  typeId: number
  typeName: string
  /** the board's day */
  date: string
  /** today on the server */
  today: string
  maxDays: number
  online: boolean
}>()

/** changed: pinned for other days, or read; it stays only if it still covers this day */
const emit = defineEmits<{ changed: [pin: ScheduleMessage] }>()

const toast = useToastStore()
const busy = ref<number | null>(null)
// read ones the user opened again
const expanded = reactive(new Set<number>())
const untilFor = ref<ScheduleMessage | null>(null)

const dateLabel = computed(() => boardDayLabel(props.date))
/** "qua 31/12", or "qua 31/12 – dom 4/01" when it covers more days */
const daysLabel = (pin: ScheduleMessage) => (!pin.pinned_until || pin.pinned_until === pin.date
  ? boardDayLabel(pin.date!)
  : t('pins.range', { from: boardDayLabel(pin.date!), until: boardDayLabel(pin.pinned_until) }))

const gotIt = async (pin: ScheduleMessage) => {
  busy.value = pin.id
  try {
    emit('changed', await boardApi.seen(props.typeId, props.date, pin.id))
    expanded.delete(pin.id)
  } catch (e) {
    toast.error(apiErrorMessage(e, t('pins.saveFailed')))
  } finally {
    busy.value = null
  }
}

const unpin = async (pin: ScheduleMessage) => {
  busy.value = pin.id
  try {
    emit('changed', await boardApi.pin(props.typeId, pin.date!, pin.id, null))
    toast.success(t('pins.unpinned'))
  } catch (e) {
    toast.error(apiErrorMessage(e, t('pins.saveFailed')))
  } finally {
    busy.value = null
  }
}

const saved = (pin: ScheduleMessage) => {
  untilFor.value = null
  emit('changed', pin)
}
</script>
